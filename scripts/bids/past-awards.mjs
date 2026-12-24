#!/usr/bin/env node
// "Past awards like this one" for federal bid pages: what the bid's agency has
// awarded under the bid's NAICS code since the start of the fiscal year three
// years back, from USAspending (no key needed). Writes
// src/data/bids/past-awards.json, which the bid pages read at build time
// (src/components/bids/PastAwards.astro).
//
// One entry per agency and NAICS code nationwide, plus one per agency, NAICS
// code and state when the bid names a state (the page uses the state's awards
// when there are at least 3, and the national ones otherwise). Which entries
// are needed comes from the open federal bids in public_bid_listings(), the
// same rows the site builds from, less the ones that get no indexed page
// (DLA parts buys, NAICS 31-33 goods; see markIndexable in src/lib/bids/load.ts).
//
// Incremental: an entry is refetched once it is REFRESH_DAYS old, plus up to
// a week more by a hash of its key, so refreshes spread over the days instead
// of all landing a week after the first run. A daily run asks about new
// combinations and about a seventh of the rest. Entries no open bid has needed
// for DROP_DAYS are dropped.
//
// Usage: node scripts/bids/past-awards.mjs [--max-queries N] [--dry-run]
// Env:   PAST_AWARDS_CONCURRENCY (default 4)

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UsaSpendingClient, CONTRACT_AWARD_TYPE_CODES } from '../insights/lib/usaspending.mjs';
import { awardsKey } from './awards-key.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${ROOT}src/data/bids/past-awards.json`;
const REFRESH_DAYS = 7;
const DROP_DAYS = 30;
/** The page uses the state's awards from this many up; fewer reads as noise. */
export const MIN_STATE_AWARDS = 3;
const RECENT_SHOWN = 5;
// Entries written before 2026-12-24 have no quartiles (p25, p75) or contract
// end dates. They are fetched again this many a run, oldest data first, on top
// of the normal refresh, so the first runs stay well inside the workflow's
// timeout; the rest keep their data and show without the new parts until then.
const UPGRADE_PER_RUN = Number(process.env.PAST_AWARDS_UPGRADE_PER_RUN ?? 400);

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const MAX_QUERIES = Number(flag('--max-queries') ?? Infinity);
const DRY_RUN = args.includes('--dry-run');

const config = readFileSync(`${ROOT}src/config.ts`, 'utf8');
const SUPABASE_URL = config.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)/)[1];
const SUPABASE_KEY = config.match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*\n?\s*['"]([^'"]+)/)[1];

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
// Federal fiscal years start October 1. Three full years back plus this one.
const fyStartYear = today.getUTCMonth() >= 9 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
const SINCE = `${fyStartYear - 3}-10-01`;

// ── Open federal bids ────────────────────────────────────────────────────
async function openFederalBids() {
  const rows = [];
  let after = null;
  for (let page = 0; page < 200; page++) {
    let res;
    for (let attempt = 1; attempt <= 3; attempt++) {
      res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_bid_listings`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_after: after, p_limit: 500 }),
      }).catch((e) => ({ ok: false, status: e.message }));
      if (res.ok) break;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
    if (!res.ok) throw new Error(`public_bid_listings: ${res.status}`);
    const batch = await res.json();
    rows.push(...batch.filter((r) => r.source_tier === 'federal' && r.status === 'open'));
    if (batch.length < 500) break;
    after = batch[batch.length - 1].id;
  }
  return rows.filter((r) => !/defense logistics agency/i.test(r.agency ?? '') && /^\d{6}$/.test(r.naics?.[0] ?? '') && !/^3[1-3]/.test(r.naics[0]));
}

// ── SAM.gov agency names to USAspending's ────────────────────────────────
// SAM writes "DEPT OF THE NAVY" and "VETERANS AFFAIRS, DEPARTMENT OF";
// USAspending's filters want "Department of the Navy" and "Department of
// Veterans Affairs". Its agency autocomplete finds the record; the department
// has to match too ("Departmental Offices" exists under Interior and Treasury).
const STOP = new Set(['of', 'the', 'and', 'for', 'us', 'u', 's', 'department', 'dept', 'office', 'offices']);
function tokens(name) {
  const n = String(name ?? '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(.*),\s*(department|dept) of( the)?$/, '$2 of$3 $1')
    .replace(/\bdept\b/g, 'department')
    .replace(/[^a-z0-9]+/g, ' ');
  return new Set(n.split(' ').filter((w) => w && !STOP.has(w)));
}
function similar(a, b) {
  const x = tokens(a);
  const y = tokens(b);
  if (!x.size || !y.size) return x.size === y.size && String(a).toLowerCase().includes('department') && String(b).toLowerCase().includes('department') ? 1 : 0;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / Math.max(x.size, y.size);
}
const searchText = (name) =>
  String(name)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(.*),\s*(DEPARTMENT|DEPT) OF( THE)?$/i, 'Department of$3 $1')
    .replace(/\bDEPT\b/gi, 'Department')
    .replace(/^US\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

async function resolveAgency(client, samAgency) {
  const [top, sub] = samAgency.split(/\s*\/\s*/);
  const ask = async (text) => (await client._request('/api/v2/autocomplete/awarding_agency/', { body: { search_text: text, limit: 10 } })).results ?? [];
  if (sub && similar(sub, top) < 1) {
    for (const r of await ask(searchText(sub))) {
      const t = r.toptier_agency?.name;
      const s = r.subtier_agency?.name;
      if (s && similar(t, top) >= 0.5 && similar(s, sub) >= 0.6) {
        return s === t ? { tier: 'toptier', name: t, label: t } : { tier: 'subtier', name: s, toptier_name: t, label: s };
      }
    }
  }
  for (const r of await ask(searchText(top))) {
    const t = r.toptier_agency?.name;
    if (t && similar(t, top) >= 0.6) return { tier: 'toptier', name: t, label: t };
  }
  return null;
}

// ── One entry ────────────────────────────────────────────────────────────
const FIELDS = ['Award ID', 'Recipient Name', 'Award Amount', 'Start Date', 'End Date', 'Place of Performance State Code', 'Description', 'generated_internal_id'];
function filtersFor(agency, naics, state) {
  return {
    time_period: [{ start_date: SINCE, end_date: iso(today), date_type: 'new_awards_only' }],
    award_type_codes: CONTRACT_AWARD_TYPE_CODES,
    agencies: [{ type: 'awarding', tier: agency.tier, name: agency.name, ...(agency.toptier_name ? { toptier_name: agency.toptier_name } : {}) }],
    naics_codes: { require: [naics] },
    ...(state ? { place_of_performance_locations: [{ country: 'USA', state }] } : {}),
  };
}
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
// The q-quantile of the sorted values, by linear interpolation (q 0.25: the 25th percentile).
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
const tidy = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};

async function fetchEntry(client, agency, naics, state) {
  const filters = filtersFor(agency, naics, state);
  const [count, list] = await Promise.all([
    client.spendingByAwardCount(filters),
    client.spendingByAward({ filters, fields: FIELDS, sort: 'Start Date', order: 'desc', limit: 100 }),
  ]);
  const awards = (list.results ?? []).filter((a) => Number.isFinite(a['Award Amount']));
  const byRecipient = new Map();
  for (const a of awards) {
    const name = tidy(a['Recipient Name'], 80);
    if (!name) continue;
    const r = byRecipient.get(name) ?? { name, n: 0, amount: 0 };
    r.n += 1;
    r.amount += Math.max(0, a['Award Amount']);
    byRecipient.set(name, r);
  }
  const positive = awards.map((a) => a['Award Amount']).filter((x) => x > 0);
  const round = (x) => (x === null ? null : Math.round(x));
  return {
    at: iso(today),
    n: count.results?.contracts ?? awards.length,
    sampled: awards.length,
    median: median(positive),
    // The middle half of the sampled award values: the bid page's estimated
    // value when the agency publishes none (src/lib/bids/awards.ts).
    p25: round(quantile(positive, 0.25)),
    p75: round(quantile(positive, 0.75)),
    top: [...byRecipient.values()].sort((a, b) => b.n - a.n || b.amount - a.amount).slice(0, 3).map((r) => ({ ...r, amount: Math.round(r.amount) })),
    recent: awards.slice(0, RECENT_SHOWN).map((a) => ({
      id: a['Award ID'],
      recipient: tidy(a['Recipient Name'], 80),
      amount: Math.round(a['Award Amount']),
      date: a['Start Date'],
      // The contract's current end date (period of performance).
      end: a['End Date'] ?? null,
      state: a['Place of Performance State Code'] ?? null,
      what: tidy(a['Description'], 110),
      ref: a.generated_internal_id,
    })),
  };
}

// ── Run ──────────────────────────────────────────────────────────────────
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { agencies: {}, entries: {} };
const out = { v: 1, since: SINCE, agencies: { ...prev.agencies }, entries: {} };
const client = new UsaSpendingClient({ concurrency: Number(process.env.PAST_AWARDS_CONCURRENCY ?? 4), spacingMs: 120 });

const bids = await openFederalBids();
console.log(`[past-awards] ${bids.length} open federal bids with a page and a NAICS code`);
const wanted = new Map(); // entry key -> { sam, naics, state }
for (const b of bids) {
  const base = awardsKey(b.agency, b.naics[0]);
  if (!base) continue;
  const sam = b.agency.split(/\s*\/\s*/).slice(0, 2).join(' / ');
  wanted.set(base, { sam, naics: b.naics[0], state: null, agencyKey: base.split('|')[0] });
  if (b.state && /^[A-Z]{2}$/i.test(b.state)) wanted.set(`${base}|${b.state.toUpperCase()}`, { sam, naics: b.naics[0], state: b.state.toUpperCase(), agencyKey: base.split('|')[0] });
}

for (const w of wanted.values()) {
  if (w.agencyKey in out.agencies) continue;
  out.agencies[w.agencyKey] = await resolveAgency(client, w.sam).catch(() => null);
  console.log(`[past-awards] agency ${w.sam} -> ${out.agencies[w.agencyKey]?.label ?? 'no match'}`);
}

const spread = (key) => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 7;
const fresh = (key, e) => e && Date.now() - Date.parse(e.at) < (REFRESH_DAYS + spread(key)) * 864e5;
// "used" moves at most weekly, so an unchanged entry is an unchanged line.
const usedNow = (e) => (e?.used && Date.now() - Date.parse(e.used) < 7 * 864e5 ? e.used : iso(today));
const keys = [...wanted.keys()].sort((a, b) => a.split('|').length - b.split('|').length); // national first
// Old-format entries to fetch again this run (UPGRADE_PER_RUN), oldest first.
const upgrade = new Set(
  keys
    .filter((k) => prev.entries[k] && !('p25' in prev.entries[k]))
    .sort((a, b) => Date.parse(prev.entries[a].at) - Date.parse(prev.entries[b].at))
    .slice(0, UPGRADE_PER_RUN),
);
let queries = 0;
let failed = 0;
await Promise.all(
  keys.map(async (key) => {
    const w = wanted.get(key);
    const agency = out.agencies[w.agencyKey];
    if (!agency) return;
    if (fresh(key, prev.entries[key]) && !upgrade.has(key)) {
      out.entries[key] = { ...prev.entries[key], used: usedNow(prev.entries[key]) };
      return;
    }
    // A state entry is only worth asking for when the nation has some.
    if (w.state) {
      const national = key.split('|').slice(0, 2).join('|');
      const nat = out.entries[national] ?? prev.entries[national];
      if (nat && nat.n === 0) return;
    }
    if (queries >= MAX_QUERIES) {
      if (prev.entries[key]) out.entries[key] = { ...prev.entries[key], used: usedNow(prev.entries[key]) };
      return;
    }
    queries += 1;
    if (queries % 200 === 0) console.log(`[past-awards] ${queries} entries fetched so far`);
    try {
      out.entries[key] = { ...(await fetchEntry(client, agency, w.naics, w.state)), used: iso(today) };
    } catch (e) {
      failed += 1;
      console.warn(`[past-awards] ${key}: ${String(e.message).slice(0, 200)}`);
      if (prev.entries[key]) out.entries[key] = prev.entries[key];
    }
  }),
);
// Keep recently used entries a bid may come back to.
for (const [key, e] of Object.entries(prev.entries)) {
  if (!(key in out.entries) && e.used && Date.now() - Date.parse(e.used) < DROP_DAYS * 864e5) out.entries[key] = e;
}

const sorted = Object.fromEntries(Object.entries(out.entries).sort(([a], [b]) => a.localeCompare(b)));
out.entries = sorted;
out.agencies = Object.fromEntries(Object.entries(out.agencies).sort(([a], [b]) => a.localeCompare(b)));
console.log(`[past-awards] ${Object.keys(sorted).length} entries, ${queries} fetched, ${failed} failed, ${client.requestCount} requests`);
if (failed > Math.max(20, queries / 4)) {
  console.error('[past-awards] too many failures; not writing');
  process.exit(1);
}
// One entry per line, so a day's refresh reads as a small diff.
const lines = (obj) => Object.entries(obj).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n');
const text = `{"v":2,"since":${JSON.stringify(out.since)},\n"agencies":{\n${lines(out.agencies)}\n},\n"entries":{\n${lines(out.entries)}\n}}\n`;
JSON.parse(text);
if (!DRY_RUN) writeFileSync(OUT, text);
