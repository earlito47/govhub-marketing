// Public bid listings, read once per build from the app's database.
//
// The rows come from public_bid_listings() in the app's Supabase project
// (strata-parse supabase/migrations/20261031120000_public_bid_listings.sql),
// which returns only what a public page may show: federal bids and state or
// local portal bids that have GovHub's own summary, open or closed within the
// last 90 days, never CivicPlus city sites. The agency's own description comes
// from public_bid_descriptions() (same rows; since 2026-12-18, owner's call:
// it is public notice text, and hiding it behind the trial sent searchers back
// to Google). The documents and their links stay in the app. This module turns
// them into pages, hubs and "similar bids" lists.
//
// FAILS THE BUILD rather than shipping a thin /bids/: a fetch error, or far
// fewer rows than the site normally carries, throws. Cloudflare Pages then
// keeps the previous deploy live, which is the right outcome for a database
// hiccup at build time.
//
// BIDS_SNAPSHOT=<path to a JSON array in the function's row shape> builds from
// a file instead, for offline work and for tests.

import { readFileSync } from 'node:fs';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../../config';
import { STATES } from '../../../scripts/insights/lib/slugs.mjs';
import NAICS_TITLES from '../../data/bids/naics-2022.json';
import { CATEGORIES, CATEGORY_BY_SLUG, categorize } from './categories';
import { cleanTitle, descriptionParagraphs, nearDuplicate, noEmDash, slugify, textPrint, type TextPrint } from './text';
import { bidDocuments, type BidDocument } from './documents';
import { awardsKey } from '../../../scripts/bids/awards-key.mjs';
import { pastAwardsFor } from './awards';

/** One row of public_bid_listings(). */
export interface BidRow {
  id: string;
  title: string;
  agency: string | null;
  state: string | null;
  jurisdiction_type: string | null;
  notice_type: string | null;
  external_id: string | null;
  set_aside: string | null;
  estimated_value: number | null;
  posted_at: string | null;
  due_at: string | null;
  time_zone: string | null;
  summary: string;
  url: string | null;
  source_name: string;
  source_tier: string;
  naics: string[] | null;
  status: string;
  closed_at: string | null;
  /** Whether a description exists (its text comes from public_bid_descriptions()). */
  has_description: boolean;
  /** The agency's description, from public_bid_descriptions(); snapshots may carry it inline. */
  description?: string | null;
  attachment_count: number;
  /** The posted files' names, percent-encoded as stored; never their links. Older snapshots lack it. */
  attachment_names?: string[] | null;
  /** When GovHub first listed the bid. Older snapshots lack it. */
  first_seen_at?: string | null;
}

export interface Bid {
  id: string;
  title: string;
  rawTitle: string;
  agency: string | null;
  /** USPS code, or null for federal bids with no place of performance. */
  stateCode: string | null;
  stateSlug: string | null;
  stateName: string | null;
  /** The bid's place: the state slug, or "federal" when there is no state. Hubs group by it. */
  segment: string;
  /**
   * The first segment of the bid's URL. Usually `segment`, but a URL never
   * changes once published (see "Frozen bid paths"), so a bid whose state was
   * filled in or corrected later keeps the place it was first published under.
   */
  pathSegment: string;
  slug: string;
  path: string;
  level: string;
  /** The source's jurisdiction_type as given (federal, state, county, municipal, school_district, special_district, tribal), or null. lib/bids/buyers.ts reads it. */
  jurisdiction: string | null;
  federal: boolean;
  noticeType: string | null;
  externalId: string | null;
  setAside: string | null;
  estimatedValue: number | null;
  postedAt: string | null;
  /** When GovHub first listed it: the bid's date when the agency gives no posted date (appearedAt). */
  firstSeenAt: string | null;
  dueAt: string | null;
  /** When the source archived it (public_bid_listings closed_at), for closed bids. */
  closedAt: string | null;
  timeZone: string;
  summary: string;
  url: string | null;
  sourceName: string;
  naics: { code: string; title: string | null }[];
  categories: string[];
  closed: boolean;
  hasDescription: boolean;
  /** The agency's own description, in paragraphs, when it says more than a line (descriptionParagraphs). */
  description: string[] | null;
  /** The description was cut off at the source's limit; the rest is on the official notice. */
  descriptionCut: boolean;
  /** The contracting office: the last part of a federal agency path of three or more ("US Army Engineer District Walla Wal"). */
  office: string | null;
  /** Key into src/data/bids/past-awards.json (federal bids with a NAICS code). */
  awardsKey: string | null;
  attachmentCount: number;
  /** The posted files by name, tagged when the name says what they are (lib/bids/documents.ts). */
  documents: BidDocument[];
  /**
   * Whether search engines should index this page. Every bid keeps its page
   * (visitors, hubs and the trial button all use it); a weak one carries
   * noindex,follow and stays out of the sitemap. See `noindexReason`.
   */
  indexable: boolean;
  noindexReason: NoindexReason | null;
  /**
   * The page's <title>, unique across all bid pages (markIndexable). Carries
   * what people search a bid by: its name, solicitation number, agency and due
   * date (Search Console, 2026-11: queries like "darpa-ps-26-115" and names with
   * a due date). See titleTagFor().
   */
  titleTag: string;
}

/**
 * Why a bid page is kept out of the index (Google's scaled-content policy,
 * reviewed 2026-11-01). One summary of a few words on a templated page, many
 * times over, is the pattern that policy describes; the hubs carry these
 * searches instead.
 *  - 'dla-parts': Defense Logistics Agency parts buys (gaskets, valves, cards):
 *    thousands of near-identical small purchases, quoted by price in DIBBS.
 *    Since 2026-11-09 they get no page of their own: all of them are listed on
 *    /bids/dla-parts/, which is indexed.
 *  - 'repeat-notice': the same notice listed again (same title, and the same
 *    summary or solicitation number). The first listing, by id, stays indexed.
 *    Until 2026-11-09 this was 'shared-title', any two bids with one title;
 *    857 of the 891 open ones then were different bids with a generic name
 *    ("Custodial Services"), and titles are unique since titleTagFor() added
 *    the solicitation number, agency and date.
 *  - 'short-summary': GovHub's summary is under MIN_SUMMARY_WORDS words.
 *  - 'same-summary': a different notice from the same agency with the same
 *    summary, word for word (long numbers aside): a GSA lease notice per
 *    city, one Army Corps dredging solicitation per reach, one rural health
 *    care request per clinic. Google indexed one of each set and reported the
 *    others as "Duplicate, Google chose different canonical than user"
 *    (Search Console, 2026-12-14); the build that day had 621 indexable bid
 *    pages in 257 such sets. One per set stays indexed: an open bid before a
 *    closed one, then the first listed (by id). The rest keep their pages,
 *    noindex,follow, and are still listed on the hubs.
 *  - 'similar-summary': an open bid from the same agency whose page reads
 *    like one already indexed, in other words (since 2026-12-17): the same
 *    notice summarized again, or one notice per site, reach or district.
 *    'same-summary' needs the summary word for word, so these got through:
 *    266 open bid pages on 2026-12-17, most of them Rural Health Care and
 *    E-Rate requests reposted per form, Army Corps dredging reaches and
 *    Chicago lead-line districts. The rule is nearDuplicate() in text.ts.
 *    The first open one (by id) stays indexed; closed bids are left to
 *    'closed'.
 *  - 'closed': the deadline has passed (since 2026-12-17). On 2026-12-16 Google
 *    stopped showing the site almost entirely, within one hour and with no
 *    manual action, while its pages stayed indexed; 22 of 40 sampled bid URLs
 *    in the sitemap were closed bids, about 18,000 pages for opportunities
 *    nobody can bid on any more. They keep their pages for visitors and links
 *    (the closed note points to open bids like it); search sees open bids and
 *    the hubs. Applied after the page slots are given out (getBidIndex), so a
 *    closed bid that passes the other rules still gets its page before one
 *    that does not.
 *  - 'unknown-level': no jurisdiction type and not a federal or state source
 *    (level "Local" in toBid). In Search Console's 30 days to 2026-12-06 these
 *    pages drew 1.9 clicks per 100 pages, against 13.6 for all bid pages, and
 *    2 of 218 bid-page trials since 2026-11-01.
 *  - 'federal-goods': a federal buy of manufactured goods, GovHub's first NAICS
 *    match in sectors 31-33 (parts, equipment, supplies; the DLA's are already
 *    'dla-parts'). 5.6 clicks per 100 pages and 4 of 218 trials over the same
 *    windows. Since 2026-12-17, with 'unknown-level': about 3,000 open pages
 *    out of search, 15% of bid-page clicks before, after Google's drop.
 *  - 'usac-listing': an E-Rate Form 470 or a Rural Health Care request (USAC's
 *    two programs), one page per school, library or clinic form (since
 *    2026-12-30). About 2,500 open pages, 29% of the indexed bid pages, with
 *    fixed-format descriptions ("Line Item 1: ..."); before Google's drop they
 *    drew 5 to 6 clicks per 100 pages, the fewest of any group. The Telecom,
 *    internet and E-Rate hubs (/bids/telecom/{state}/) list them for search.
 *  - 'no-added-value': an open bid whose page adds nothing to the notice beyond
 *    GovHub's AI-written summary and the facts: no past awards (federal bids
 *    with USAspending data), and not both the posted files and an agency
 *    description of 100 words or more (since 2026-12-30). Google's spam policy
 *    counts many pages generated from feeds or with AI "without adding value"
 *    as scaled content abuse, and the site lost its Google traffic, its own
 *    name included, on 2026-12-16. Recovery advice is the same everywhere:
 *    keep the indexed set small and strong ("quality indexing"). With
 *    'usac-listing' this took the indexed bid pages from about 8,550 to about
 *    2,000. The pages stay for visitors, the hubs and the app's links.
 *  - 'daily-cap': past MAX_NEW_INDEXABLE_PER_DAY open bids posted on the same
 *    day that pass every other rule; the strongest are kept (past awards
 *    first, then the longest agency description). Publishing speed is one of
 *    the patterns Google's spam systems look at, and on 2026-12-15 one day's
 *    notices put 472 bid pages in the sitemap at once. A normal weekday under
 *    the rules above adds 50 to 130, so the cap only catches a spike.
 */
export type NoindexReason =
  | 'dla-parts'
  | 'repeat-notice'
  | 'short-summary'
  | 'same-summary'
  | 'similar-summary'
  | 'closed'
  | 'unknown-level'
  | 'federal-goods'
  | 'usac-listing'
  | 'no-added-value'
  | 'daily-cap';
export const MIN_SUMMARY_WORDS = 15;

export interface Hub {
  path: string;
  /** Open bids, soonest due first; no-due-date bids last. */
  open: Bid[];
  /** Up to RECENT_CLOSED most recently closed, for internal links to closed pages. */
  recentlyClosed: Bid[];
  /**
   * Every bid in the hub: open soonest first, then closed most recent first.
   * A place hub lists the first HUB_PAGE_SIZE open and RECENT_CLOSED closed on
   * its own page and the rest on /bids/{place}/page/{n}/ (hubOverflowPages), so
   * every bid page has a link from a hub. Before that, 2,099 indexable bid
   * pages had none (Ahrefs site audit and our own link graph, 2026-11-03).
   */
  all: Bid[];
}

export interface BidIndex {
  builtAt: Date;
  /** Bids with a page: at most MAX_BID_PAGES, in slot order (see build()). */
  bids: Bid[];
  /** Open Defense Logistics Agency parts buys, soonest due first: no page each, all on /bids/dla-parts/. */
  dlaParts: Bid[];
  /** Every open listing, with or without a page: what GovHub tracks. */
  openTotals: { all: number; federal: number };
  byPath: Map<string, Bid>;
  stateHubs: Map<string, Hub>;
  categoryHubs: Map<string, Hub>;
  /** Key: `${category}/${stateSlug}`. */
  categoryStateHubs: Map<string, Hub>;
  /**
   * Hubs under HUB_MIN_OPEN open bids, same keys as the maps above. They still
   * get a page, noindex,follow and linked from nowhere, so a hub that dips
   * under the line for a day answers 200 instead of 404. Before this, hubs
   * near the line came and went between the twice-daily builds:
   * /bids/engineering/georgia/ and /bids/telecom/alaska/ were 404 in the
   * Ahrefs crawl of 2026-12-06 and 200 the same evening.
   */
  thinHubs: { state: Map<string, Hub>; category: Map<string, Hub>; categoryState: Map<string, Hub> };
  /** Every place's bids in hub order (Hub.all), including places too small for a hub. */
  segmentAll: Map<string, Bid[]>;
  /** The bid paths this build used, for the next build: /data/bid-paths.json. */
  publishedPaths: PublishedBidPaths;
  sourceCount: number;
}

/** A hub page is generated only with at least this many open bids. */
export const HUB_MIN_OPEN = 5;
/** Open bids listed on a hub's first page, and bids per overflow page. */
export const HUB_PAGE_SIZE = 200;
/** Closed bids listed on a hub's first page. */
export const RECENT_CLOSED = 10;
/**
 * Cloudflare Pages takes 100,000 files per deploy on a paid plan (20,000 on the
 * free one), and a deploy over the limit fails outright, blog posts and all.
 * govhub.online moved to Pro on 2026-12-02. The higher limit also needs
 * PAGES_WRANGLER_MAJOR_VERSION=4, which is set in wrangler.jsonc: set only in
 * the dashboard, it was dropped after one deploy.
 * The rest of the site is about 2,400 files, and bids grow by the thousand when
 * sources are added, so bid pages are still capped: every open bid first
 * (soonest deadline first, no date last), then closed ones, most recently closed
 * first. A bid over the cap gets no page and is left out of the hubs.
 *
 * On 2026-12-02 every listing fit: 26,205 bid pages, 28,615 files in all (open
 * bids plus the 90 days of closed ones public_bid_listings keeps). The 14,000
 * cap before that gave every open bid a page but only 2,661 of the 12,506
 * indexable bids that closed in the last 90 days.
 */
export const MAX_BID_PAGES = 40000;
/** Below this many rows the live fetch is treated as broken, not as data. */
const MIN_LIVE_ROWS = 1000;
export const FEDERAL_SEGMENT = 'federal';
/** /bids/dla-parts/: every open Defense Logistics Agency parts buy on one page (src/pages/bids/dla-parts.astro). */
export const DLA_SEGMENT = 'dla-parts';

// Territories the database carries that the Insights state list does not.
// AA/AE (military mail) stay unmapped: those bids file under federal.
const PLACES: Record<string, { slug: string; name: string }> = {
  ...Object.fromEntries(Object.entries(STATES as Record<string, { name: string; code: string }>).map(([slug, s]) => [s.code, { slug, name: s.name }])),
  PR: { slug: 'puerto-rico', name: 'Puerto Rico' },
  GU: { slug: 'guam', name: 'Guam' },
  VI: { slug: 'us-virgin-islands', name: 'U.S. Virgin Islands' },
  AS: { slug: 'american-samoa', name: 'American Samoa' },
  MP: { slug: 'northern-mariana-islands', name: 'Northern Mariana Islands' },
};
export const PLACE_BY_SLUG = new Map(Object.entries(PLACES).map(([code, p]) => [p.slug, { code, ...p }]));
/** States with an /insights/state/ page (territories have none). */
export const INSIGHTS_STATE_SLUGS = new Set(Object.keys(STATES as Record<string, unknown>));
/** NAICS codes with an indexable /insights/naics/{code}/ page, for links from bid pages. */
const NAICS_INSIGHTS = import.meta.glob<{ slug: string; noindex?: boolean }>('../../data/insights/naics/*.json', { eager: true, import: 'default' });
export const INSIGHTS_NAICS_CODES = new Set(Object.values(NAICS_INSIGHTS).filter((p) => !p.noindex).map((p) => p.slug));

const LEVELS: Record<string, string> = {
  federal: 'Federal',
  state: 'State',
  county: 'County',
  municipal: 'City',
  school_district: 'School district',
  special_district: 'Special district',
  tribal: 'Tribal',
};

function baseSlug(row: BidRow, title: string): string {
  const words = slugify(title).slice(0, 60).replace(/-[^-]*$/, '') || slugify(title).slice(0, 60) || 'bid';
  const ref = slugify(row.external_id ?? '').slice(0, 30);
  return `${words}-${ref || row.id.slice(0, 8)}`;
}

// slug/path need the whole set (collisions); the index fields are set by markIndexable().
function toBid(row: BidRow, now: number): Omit<Bid, 'slug' | 'pathSegment' | 'path' | 'indexable' | 'noindexReason' | 'titleTag'> {
  const place = row.state ? PLACES[row.state.toUpperCase()] : undefined;
  const federal = row.source_tier === 'federal';
  const title = noEmDash(cleanTitle(row.title));
  const naics = (row.naics ?? []).map((code) => ({ code, title: (NAICS_TITLES as Record<string, string>)[code] ?? null }));
  const due = row.due_at ? Date.parse(row.due_at) : NaN;
  const agencyParts = row.agency ? noEmDash(cleanTitle(row.agency)).split(/\s*\/\s*/).filter(Boolean) : [];
  return {
    id: row.id,
    title,
    rawTitle: noEmDash(row.title.trim()),
    agency: row.agency ? noEmDash(cleanTitle(row.agency)) : null,
    stateCode: place ? row.state!.toUpperCase() : null,
    stateSlug: place?.slug ?? null,
    stateName: place?.name ?? null,
    segment: place?.slug ?? FEDERAL_SEGMENT,
    level: LEVELS[row.jurisdiction_type ?? ''] ?? (federal ? 'Federal' : row.source_tier === 'state' ? 'State' : 'Local'),
    jurisdiction: row.jurisdiction_type ?? null,
    federal,
    noticeType: noEmDash(row.notice_type),
    externalId: row.external_id,
    setAside: noEmDash(row.set_aside),
    estimatedValue: row.estimated_value,
    postedAt: row.posted_at,
    firstSeenAt: row.first_seen_at ?? null,
    dueAt: row.due_at,
    closedAt: row.closed_at,
    timeZone: row.time_zone || 'America/New_York',
    summary: noEmDash(row.summary.trim()),
    url: row.url,
    sourceName: noEmDash(row.source_name),
    naics,
    categories: categorize(title, row.naics ?? []),
    hasDescription: !!row.has_description,
    ...descriptionParagraphs(row.description),
    office: federal && agencyParts.length >= 3 ? agencyParts[agencyParts.length - 1] : null,
    awardsKey: federal ? awardsKey(row.agency, row.naics?.[0]) : null,
    attachmentCount: row.attachment_count ?? 0,
    documents: bidDocuments(row.attachment_names),
    closed: row.status !== 'open' || (Number.isFinite(due) && due < now),
  };
}

// Rows per public_bid_listings call. Was 1,000 (the function's own maximum):
// on the Micro instance a 1,000-row page averaged 0.2-0.4 s but its slowest
// calls took 2.96 s against anon's 3 s statement_timeout, and 10 calls timed
// out in the 24 hours to 2026-12-03 when builds ran alongside heavy app
// queries. Half the rows per call halves that worst case; the retries below
// cover the rest. About 80 calls for today's 39,000 listings.
const FETCH_PAGE = 500;
/** Calls before giving up: 100,000 listings, well past today's 39,000. */
const FETCH_MAX_PAGES = 200;

// ── Frozen bid paths ─────────────────────────────────────────────────────
// A bid's URL is made from its title, its place and its notice number, and it
// used to be worked out afresh on every build. When an agency renamed a notice
// ("Bid Extension: ...", "Correction: ...", "Addendum No. 2 ..."), or its state
// was filled in later, the URL changed and the old one went to 404: 178 of the
// 185 bid URLs Google had shown in the 30 days to 2026-12-06 that no longer
// existed were the same bids at new addresses (2,059 impressions, 50 clicks).
//
// Now every build publishes the path it gave each bid (/data/bid-paths.json,
// src/pages/data/bid-paths.json.ts) and the next build reads that file from the
// live site and reuses each path, so a URL never changes once published. Only
// bids new since the last deploy get a path worked out from their title.
//
// If the file cannot be read (any answer but 200 or 404), the build stops
// rather than quietly hand out new URLs; the deploy before it stays live. A 404
// means no deploy has published one yet: the build starts afresh and says so.
// To build anyway (an outage of www itself), set BID_PATHS_BOOTSTRAP=1.
// BID_PATHS_FILE reads a saved copy instead (local builds).

/** Where the live site publishes the paths its build used. */
const BID_PATHS_URL = process.env.BID_PATHS_URL ?? 'https://www.govhub.online/data/bid-paths.json';
/** A bid no longer listed keeps its path reserved this long, in case it comes back. */
const BID_PATHS_KEEP_DAYS = 45;
/** Fewer published paths than this means a broken file, not data. */
const MIN_PUBLISHED_PATHS = 1000;

export interface PublishedBidPaths {
  v: 1;
  builtAt: string;
  /** bidPathKey(id) → "{pathSegment}/{slug}", for every bid listed at build time (DLA parts buys excepted: they get no page). */
  paths: Record<string, string>;
  /** Bids listed before but not at build time: [path, last day listed]. Dropped after BID_PATHS_KEEP_DAYS. */
  gone: Record<string, [string, string]>;
}

/** The first 12 hex digits of the bid id: unique among 50,000 bids, and keeps the file small. */
export const bidPathKey = (id: string) => id.replace(/-/g, '').slice(0, 12);

async function fetchPublishedPaths(): Promise<PublishedBidPaths | null> {
  const file = process.env.BID_PATHS_FILE;
  if (file) return JSON.parse(readFileSync(file, 'utf8')) as PublishedBidPaths;
  if (process.env.BID_PATHS_BOOTSTRAP === '1') {
    console.warn('[bids] BID_PATHS_BOOTSTRAP=1: published bid paths not read; bids whose title or place changed get new URLs');
    return null;
  }
  let problem = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(BID_PATHS_URL, { headers: { 'User-Agent': 'GovHub-build (+https://www.govhub.online/bot/)' } });
      if (res.status === 404) {
        console.warn(`[bids] ${BID_PATHS_URL} not found: no published bid paths yet, so every path is worked out afresh`);
        return null;
      }
      if (res.ok) {
        const data = (await res.json()) as PublishedBidPaths;
        const n = Object.keys(data?.paths ?? {}).length;
        if (data?.v === 1 && n >= MIN_PUBLISHED_PATHS) return data;
        problem = `${n} paths in the file (expected at least ${MIN_PUBLISHED_PATHS})`;
      } else {
        problem = `HTTP ${res.status}`;
      }
    } catch (e) {
      problem = (e as Error).message;
    }
    await new Promise((r) => setTimeout(r, attempt * 2000));
  }
  throw new Error(
    `published bid paths unreadable (${BID_PATHS_URL}: ${problem}). Building without them would move every bid whose title changed to a new URL; ` +
      'set BID_PATHS_BOOTSTRAP=1 to do that anyway.',
  );
}

async function fetchRows(): Promise<BidRow[]> {
  const file = process.env.BIDS_SNAPSHOT;
  if (file) return JSON.parse(readFileSync(file, 'utf8')) as BidRow[];

  const rows: BidRow[] = [];
  let after: string | null = null;
  for (let page = 0; page < FETCH_MAX_PAGES; page++) {
    let res: Response | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_bid_listings`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ p_after: after, p_limit: FETCH_PAGE }),
        });
        if (res.ok) break;
      } catch (e) {
        if (attempt === 3) throw new Error(`public_bid_listings unreachable: ${(e as Error).message}`);
      }
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
    if (!res || !res.ok) throw new Error(`public_bid_listings HTTP ${res?.status}: ${(await res?.text())?.slice(0, 300)}`);
    const batch = (await res.json()) as BidRow[];
    rows.push(...batch);
    if (batch.length < FETCH_PAGE) break;
    after = batch[batch.length - 1].id;
  }
  if (rows.length < MIN_LIVE_ROWS) {
    throw new Error(`public_bid_listings returned ${rows.length} rows (expected ${MIN_LIVE_ROWS}+); refusing to build a near-empty /bids/`);
  }
  const descriptions = await fetchDescriptions();
  for (const row of rows) row.description = descriptions.get(row.id) ?? null;
  return rows;
}

/**
 * The agency's descriptions, by bid id, from public_bid_descriptions()
 * (strata-parse migration public_bid_descriptions, 2026-12-18): the same rows
 * as public_bid_listings(), only those with a description. About 62 MB for
 * 57,000 listings on 2026-12-18; 500 rows a call took 0.6 s at most. Fails
 * the build like fetchRows: a page that loses its description between builds
 * would change for no reason.
 */
async function fetchDescriptions(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let after: string | null = null;
  for (let page = 0; page < FETCH_MAX_PAGES; page++) {
    let res: Response | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_bid_descriptions`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ p_after: after, p_limit: FETCH_PAGE }),
        });
        if (res.ok) break;
      } catch (e) {
        if (attempt === 3) throw new Error(`public_bid_descriptions unreachable: ${(e as Error).message}`);
      }
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
    if (!res || !res.ok) throw new Error(`public_bid_descriptions HTTP ${res?.status}: ${(await res?.text())?.slice(0, 300)}`);
    const batch = (await res.json()) as { id: string; description: string }[];
    for (const r of batch) out.set(r.id, r.description);
    if (batch.length < FETCH_PAGE) break;
    after = batch[batch.length - 1].id;
  }
  return out;
}

export const titleKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** "Dept of Defense / Dept of the Navy / Navsup ..." -> "Navy". */
function agencyShort(b: Bid): string | null {
  if (!b.agency) return null;
  const parts = b.agency.split(' / ');
  const name = (parts[1] ?? parts[0]).replace(/^(dept|department) of (the )?/i, '').trim();
  if (/^defense logistics agency$/i.test(name)) return 'DLA';
  return name.length <= 28 ? name : null;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : s);
const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The solicitation number, when it is short enough to title and not already in the name. */
function titleRef(b: Bid): string | null {
  const ref = b.externalId?.trim();
  if (!ref || ref.length > 24 || alnum(b.title).includes(alnum(ref))) return null;
  return ref;
}

// 70, not the site's usual 60: Google shows about 60 characters but matches the
// whole title, and the solicitation number and due date at the end are what
// people search a bid by. check-meta.mjs allows bid pages up to 70 without a
// warning, and fails anything past 70.
const TITLE_MAX = 70;

/**
 * "Freedom 250 Reception and Fireworks (19JA7027Q0002), Army, Due Jan 12":
 * name, solicitation number, agency, due date. The agency is dropped first
 * when it does not fit, then the name is shortened; the number and the date
 * are what people search a bid by, so they stay. `extra` breaks the rare tie
 * between two bids that would otherwise share a title.
 */
function titleTagFor(b: Bid, extra = ''): string {
  const ref = titleRef(b);
  const agency = agencyShort(b);
  const date = b.dueAt ? `${b.closed ? 'Closed' : 'Due'} ${formatMonthDay(b.dueAt, b.timeZone)}` : null;
  const tail = extra ? ` #${extra}` : '';
  const fmt = (name: string, withAgency: boolean, withDate = true) =>
    `${name}${ref ? ` (${ref})` : ''}${withAgency && agency ? `, ${agency}` : ''}${withDate && date ? `, ${date}` : ''}${tail}`;
  for (const t of [fmt(b.title, true), fmt(b.title, false)]) if (t.length <= TITLE_MAX) return t;
  const room = TITLE_MAX - fmt('', false).length;
  if (room >= 18) return fmt(clip(b.title, room), false);
  return fmt(clip(b.title, Math.max(12, TITLE_MAX - fmt('', false, false).length)), false, false);
}

/** The page's <title>; see titleTagFor() and markIndexable(). */
export function bidTitleTag(b: Bid): string {
  return b.titleTag;
}

/** Sets indexable, noindexReason and titleTag on the pages being built. */
export const isDlaParts = (b: Pick<Bid, 'agency'>) => /defense logistics agency/i.test(b.agency ?? '');
/** Level "Local": no jurisdiction type, and not a federal or state source ('unknown-level'). */
const isUnknownLevel = (b: Pick<Bid, 'level'>) => b.level === 'Local';
/** A federal buy whose first NAICS match is in manufacturing, sectors 31-33 ('federal-goods'). */
const isFederalGoods = (b: Pick<Bid, 'level' | 'naics'>) => b.level === 'Federal' && /^3[1-3]/.test(b.naics[0]?.code ?? '');
/** E-Rate Form 470s and Rural Health Care requests: both of USAC's programs ('usac-listing'). */
const isUsacListing = (b: Pick<Bid, 'sourceName'>) => /\bUSAC\b/.test(b.sourceName);
/** Words in the agency's own description as the page shows it. */
const descriptionWords = (b: Pick<Bid, 'description'>) => (b.description ?? []).reduce((n, p) => n + words(p), 0);
/** The agency's description is substantial from this many words up ('no-added-value'). */
export const MIN_DESCRIPTION_WORDS = 100;
/**
 * Whether the page adds something to the notice ('no-added-value'): the past
 * awards panel with at least one award, or the posted files listed together
 * with an agency description of MIN_DESCRIPTION_WORDS or more.
 */
export function addsValue(b: Bid): boolean {
  if ((pastAwardsFor(b)?.entry.n ?? 0) > 0) return true;
  return b.documents.length > 0 && descriptionWords(b) >= MIN_DESCRIPTION_WORDS;
}

/** The most open bids posted on one day that may be indexed ('daily-cap'). */
export const MAX_NEW_INDEXABLE_PER_DAY = 150;

function markIndexable(bids: Bid[], now: number): void {
  // A repeat is a later listing (by id) of the same notice: same title, and the
  // same summary or the same solicitation number. Bids arrive sorted by id.
  const byTitle = new Map<string, Bid[]>();
  for (const b of bids) (byTitle.get(titleKey(b.title)) ?? byTitle.set(titleKey(b.title), []).get(titleKey(b.title))!).push(b);
  const repeat = new Set<Bid>();
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    group.forEach((b, i) => {
      if (group.slice(0, i).some((o) => titleKey(o.summary) === titleKey(b.summary) || (!!o.externalId && o.externalId === b.externalId))) repeat.add(b);
    });
  }
  for (const b of bids) {
    b.noindexReason = isDlaParts(b)
      ? 'dla-parts'
      : repeat.has(b)
        ? 'repeat-notice'
        : words(b.summary) < MIN_SUMMARY_WORDS
          ? 'short-summary'
          : isUnknownLevel(b)
            ? 'unknown-level'
            : isFederalGoods(b)
              ? 'federal-goods'
              : // Open bids only: a closed one leaves search as 'closed' anyway.
                !b.closed && isUsacListing(b)
                ? 'usac-listing'
                : !b.closed && !addsValue(b)
                  ? 'no-added-value'
                  : null;
    b.indexable = b.noindexReason === null;
    b.titleTag = titleTagFor(b);
  }
  // Same agency, same summary, different titles ('same-summary' above). Long
  // numbers are masked so two E-Rate forms that differ only in their form
  // number count as one text.
  const summaryKey = (b: Bid) => `${(b.agency ?? b.sourceName).toLowerCase()}|${titleKey(b.summary).replace(/\d{6,}/g, '#')}`;
  const bySummary = new Map<string, Bid[]>();
  for (const b of bids) {
    if (b.noindexReason !== null) continue;
    const k = summaryKey(b);
    (bySummary.get(k) ?? bySummary.set(k, []).get(k)!).push(b);
  }
  for (const group of bySummary.values()) {
    if (group.length < 2) continue;
    const keep = group.find((b) => !b.closed) ?? group[0];
    for (const b of group) {
      if (b === keep) continue;
      b.noindexReason = 'same-summary';
      b.indexable = false;
    }
  }
  // Same agency, same page in other words ('similar-summary' above). Open bids
  // only: closed ones all leave search anyway.
  const keptPrints = new Map<string, TextPrint[]>();
  for (const b of bids) {
    if (b.noindexReason !== null || b.closed) continue;
    const k = (b.agency ?? b.sourceName).toLowerCase();
    const print = textPrint(b.title, b.summary);
    const kept = keptPrints.get(k) ?? keptPrints.set(k, []).get(k)!;
    if (kept.some((p) => nearDuplicate(print, p))) {
      b.noindexReason = 'similar-summary';
      b.indexable = false;
    } else {
      kept.push(print);
    }
  }
  // One day's notices: at most MAX_NEW_INDEXABLE_PER_DAY, the strongest first.
  const byDay = new Map<string, Bid[]>();
  for (const b of bids) {
    if (b.noindexReason !== null || b.closed) continue;
    const t = appearedAt(b, now);
    if (t === null) continue;
    const day = new Date(t).toISOString().slice(0, 10);
    (byDay.get(day) ?? byDay.set(day, []).get(day)!).push(b);
  }
  const strength = (b: Bid) => ((pastAwardsFor(b)?.entry.n ?? 0) > 0 ? 1e6 : 0) + descriptionWords(b);
  for (const group of byDay.values()) {
    if (group.length <= MAX_NEW_INDEXABLE_PER_DAY) continue;
    group.sort((a, b) => strength(b) - strength(a) || a.id.localeCompare(b.id));
    for (const b of group.slice(MAX_NEW_INDEXABLE_PER_DAY)) {
      b.noindexReason = 'daily-cap';
      b.indexable = false;
    }
  }
  // Same name, number and date (a notice posted twice): the bid id breaks the tie.
  const byTag = new Map<string, Bid[]>();
  for (const b of bids) (byTag.get(b.titleTag.toLowerCase()) ?? byTag.set(b.titleTag.toLowerCase(), []).get(b.titleTag.toLowerCase())!).push(b);
  for (const group of byTag.values()) if (group.length > 1) for (const b of group) b.titleTag = titleTagFor(b, b.id.slice(0, 6));
}

function byDue(a: Bid, b: Bid): number {
  const da = a.dueAt ? Date.parse(a.dueAt) : Infinity;
  const db = b.dueAt ? Date.parse(b.dueAt) : Infinity;
  return da - db || a.title.localeCompare(b.title);
}

function hubFrom(path: string, bids: Bid[]): Hub {
  const open = bids.filter((b) => !b.closed).sort(byDue);
  const closed = bids
    .filter((b) => b.closed)
    .sort((a, b) => Date.parse(b.dueAt ?? '0') - Date.parse(a.dueAt ?? '0') || a.id.localeCompare(b.id));
  return { path, open, recentlyClosed: closed.slice(0, RECENT_CLOSED), all: [...open, ...closed] };
}

/**
 * The bids a place hub's first page does not list, in pages of HUB_PAGE_SIZE:
 * page 2 is element 0. Open bids past the first HUB_PAGE_SIZE come first, then
 * closed bids past the first RECENT_CLOSED.
 */
export function hubOverflowPages(hub: Hub): Bid[][] {
  const rest = [...hub.open.slice(HUB_PAGE_SIZE), ...hub.all.filter((b) => b.closed).slice(RECENT_CLOSED)];
  const pages: Bid[][] = [];
  for (let i = 0; i < rest.length; i += HUB_PAGE_SIZE) pages.push(rest.slice(i, i + HUB_PAGE_SIZE));
  return pages;
}

function group(bids: Bid[], key: (b: Bid) => string[]): Map<string, Bid[]> {
  const m = new Map<string, Bid[]>();
  for (const b of bids) for (const k of key(b)) (m.get(k) ?? m.set(k, []).get(k)!).push(b);
  return m;
}

async function build(): Promise<BidIndex> {
  const builtAt = new Date();
  const now = builtAt.getTime();

  // Category, state and the federal segment share /bids/{segment}/.
  const segments = new Set([FEDERAL_SEGMENT, ...[...PLACE_BY_SLUG.keys()]]);
  for (const c of CATEGORIES) {
    if (segments.has(c.slug) || c.slug === DLA_SEGMENT) throw new Error(`bid category slug "${c.slug}" collides with a state, the federal segment or /bids/${DLA_SEGMENT}/`);
  }

  const [fetched, published] = await Promise.all([fetchRows(), fetchPublishedPaths()]);
  const rows = fetched.sort((a, b) => a.id.localeCompare(b.id));

  // Paths: a published one first (see "Frozen bid paths"), then one worked out
  // from the title for bids new since the last deploy. A path still held by a
  // bid that has gone (`gone`) is not handed to a new bid.
  const taken = new Set<string>();
  const reused = new Map<string, string>();
  const isPath = (p: string | undefined): p is string => {
    const [seg, slug, extra] = (p ?? '').split('/');
    return !!slug && extra === undefined && segments.has(seg);
  };
  for (const row of rows) {
    const p = published?.paths[bidPathKey(row.id)];
    if (isPath(p) && !taken.has(p)) {
      taken.add(p);
      reused.set(row.id, p);
    }
  }
  const listed = new Set(rows.map((r) => bidPathKey(r.id)));
  for (const [key, [p]] of Object.entries(published?.gone ?? {})) if (!listed.has(key) && isPath(p)) taken.add(p);
  for (const [key, p] of Object.entries(published?.paths ?? {})) if (!listed.has(key) && isPath(p)) taken.add(p);
  const all: Bid[] = rows.map((row) => {
    const b = toBid(row, now);
    let key = reused.get(row.id);
    if (!key) {
      const base = baseSlug(row, b.title);
      key = `${b.segment}/${base}`;
      // The bid id breaks a tie: six characters, more in the rare case those clash too.
      for (let n = 6; taken.has(key); n += 2) key = `${b.segment}/${base}-${row.id.replace(/-/g, '').slice(0, n)}`;
      taken.add(key);
    }
    const [pathSegment, slug] = key.split('/');
    return { ...b, pathSegment, slug, path: `/bids/${key}/`, indexable: true, noindexReason: null, titleTag: '' };
  });
  // Decided over every listing, so the page slots below can go to the bids
  // search can use first.
  markIndexable(all, now);
  const open = all.filter((b) => !b.closed).sort(byDue);
  const closed = all.filter((b) => b.closed).sort((a, b) => Date.parse(b.dueAt ?? '0') - Date.parse(a.dueAt ?? '0'));
  // The MAX_BID_PAGES slots, in order: indexable open bids, held-back open bids
  // (they fill the hubs and keep small category hubs above HUB_MIN_OPEN), then
  // indexable bids that closed in the last 90 days, most recent first
  // (public_bid_listings keeps them that long), then held-back closed ones. DLA
  // parts buys get no page; they are listed on /bids/dla-parts/.
  //
  // Until 2026-11-09 open bids came first whatever they were, so once open bids
  // passed the cap (15,217 on 2026-11-08) every bid lost its page the day it
  // closed, and so did the open bids with the latest deadlines: 487 of 514 bid
  // URLs Google had shown were 404 on 2026-11-09. Moving the 4,280 DLA pages out
  // gave the closed bids their room back. Held-back open bids go before closed
  // ones because putting them after (tried first) dropped 1,079 of them and,
  // with them, category hubs Google had shown (/bids/janitorial/ohio/).
  const held = (b: Bid) => !b.indexable && b.noindexReason !== 'dla-parts';
  const bids = [
    ...open.filter((b) => b.indexable),
    ...open.filter(held),
    ...closed.filter((b) => b.indexable),
    ...closed.filter(held),
  ].slice(0, MAX_BID_PAGES);
  // Closed bids keep their pages but leave search ('closed' in NoindexReason).
  for (const b of bids) {
    if (b.closed && b.indexable) {
      b.indexable = false;
      b.noindexReason = 'closed';
    }
  }
  const dlaParts = open.filter((b) => b.noindexReason === 'dla-parts');
  const byReason = new Map<string, number>();
  for (const h of bids.filter((b) => !b.indexable)) byReason.set(h.noindexReason!, (byReason.get(h.noindexReason!) ?? 0) + 1);
  const reasons = [...byReason].map(([r, n]) => `${r} ${n}`);
  const paged = new Set(bids);
  const count = (list: Bid[]) => list.filter((b) => paged.has(b)).length;
  console.log(
    `[bids] ${all.length} listings (${open.length} open), ${bids.length} pages (cap ${MAX_BID_PAGES}): ` +
      `${count(open.filter((b) => b.indexable))} indexable open, ${count(closed.filter((b) => b.indexable))} indexable closed, ` +
      `${bids.filter((b) => !b.indexable).length} held back (${reasons.join(', ') || 'none'}); ` +
      `${open.filter(held).length - count(open.filter(held))} held-back open bids over the cap; ${dlaParts.length} open DLA parts buys on /bids/dla-parts/`,
  );

  // Every group with a bid gets a hub; those with HUB_MIN_OPEN open bids are
  // the ones that are indexed and linked, the rest go to thinHubs.
  const toHubs = (m: Map<string, Bid[]>, path: (k: string) => string) => {
    const hubs = [...m].map(([k, list]) => [k, hubFrom(path(k), list)] as const);
    return {
      full: new Map(hubs.filter(([, h]) => h.open.length >= HUB_MIN_OPEN)),
      thin: new Map(hubs.filter(([, h]) => h.open.length < HUB_MIN_OPEN)),
    };
  };
  const stateHubs = toHubs(group(bids, (b) => [b.segment]), (s) => `/bids/${s}/`);
  const categoryHubs = toHubs(group(bids, (b) => b.categories), (c) => `/bids/${c}/`);
  const categoryStateHubs = toHubs(
    group(bids, (b) => (b.stateSlug ? b.categories.map((c) => `${c}/${b.stateSlug}`) : [])),
    (k) => `/bids/${k}/`,
  );

  const segmentAll = new Map([...group(bids, (b) => [b.segment])].map(([k, list]) => [k, hubFrom(`/bids/${k}/`, list).all]));

  // What the next build reads back. DLA parts buys get no page, so no path.
  const today = builtAt.toISOString().slice(0, 10);
  const keepFrom = new Date(now - BID_PATHS_KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const publishedPaths: PublishedBidPaths = { v: 1, builtAt: builtAt.toISOString(), paths: {}, gone: {} };
  for (const b of all) if (b.noindexReason !== 'dla-parts') publishedPaths.paths[bidPathKey(b.id)] = `${b.pathSegment}/${b.slug}`;
  const lastListed = published?.builtAt?.slice(0, 10) ?? today;
  for (const [key, p] of Object.entries(published?.paths ?? {})) if (!listed.has(key)) publishedPaths.gone[key] = [p, lastListed];
  for (const [key, entry] of Object.entries(published?.gone ?? {})) {
    if (!listed.has(key) && !(key in publishedPaths.gone) && entry[1] >= keepFrom) publishedPaths.gone[key] = entry;
  }
  console.log(
    `[bids] paths: ${reused.size} reused from ${published ? (process.env.BID_PATHS_FILE ?? BID_PATHS_URL) : 'nothing (fresh start)'}, ` +
      `${all.length - reused.size} worked out from titles (new bids, and DLA parts buys, which get no page); ` +
      `${all.filter((b) => b.pathSegment !== b.segment).length} kept under an earlier place; ${Object.keys(publishedPaths.gone).length} held for bids no longer listed`,
  );

  return {
    builtAt,
    bids,
    dlaParts,
    publishedPaths,
    openTotals: { all: open.length, federal: open.filter((b) => b.federal).length },
    segmentAll,
    byPath: new Map(bids.map((b) => [b.path, b])),
    stateHubs: stateHubs.full,
    categoryHubs: categoryHubs.full,
    categoryStateHubs: categoryStateHubs.full,
    thinHubs: { state: stateHubs.thin, category: categoryHubs.thin, categoryState: categoryStateHubs.thin },
    sourceCount: new Set(rows.map((r) => r.source_name)).size,
  };
}

let cached: Promise<BidIndex> | undefined;

/** The whole bid index, built once per process. */
export function getBidIndex(): Promise<BidIndex> {
  cached ??= build();
  return cached;
}

/** A stable number from a bid id: where its similar-bids picks start. */
function idHash(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Up to `n` open bids to show next to `bid`: same primary category in the same
 * place, then the same category anywhere, then anything open in the same place.
 * Indexable bids only (one noindex bid had 1,255 internal links in the Ahrefs
 * crawl of 2026-12-06).
 *
 * Each list is read from a different point for each bid (idHash of its id),
 * not from the top. Read from the top, the soonest-due few of every category
 * filled this block on every page in it: 1,500 to 2,400 internal links each
 * (build of 2026-12-06), for bids about to close, and none for the rest. Now
 * every open indexable bid in a list gets about the same share. The block is
 * still sorted soonest deadline first, as its caption says.
 *
 * One bid per title, and none with this bid's title: a presolicitation and
 * its solicitation, or one notice per site, read as the same bid listed twice
 * (the Miami VA roof bid sat twice in one list, preview of 2026-12-18).
 */
export function similarBids(index: BidIndex, bid: Bid, n = 6): Bid[] {
  const out: Bid[] = [];
  const titles = new Set([titleKey(bid.title)]);
  const start = idHash(bid.id);
  const add = (list: Bid[] | undefined) => {
    if (out.length >= n || !list?.length) return;
    const pool = list.filter((b) => b.indexable && b.id !== bid.id && !out.includes(b));
    for (let i = 0; i < pool.length && out.length < n; i++) {
      const b = pool[(start + i) % pool.length];
      const t = titleKey(b.title);
      if (titles.has(t)) continue;
      titles.add(t);
      out.push(b);
    }
  };
  const primary = bid.categories[0];
  if (primary && bid.stateSlug) add(index.categoryStateHubs.get(`${primary}/${bid.stateSlug}`)?.open);
  if (primary) add(index.categoryHubs.get(primary)?.open);
  add(index.stateHubs.get(bid.segment)?.open);
  return out.sort(byDue);
}

/**
 * The bids just before and after this one in its place's list (Hub.all order):
 * up to `n` each side. Every bid page links its neighbours, so each bid gets
 * links from the pages around it as well as from its hub page, and no bid is
 * left with none.
 */
const positions = new WeakMap<Bid[], Map<string, number>>();
export function neighbourBids(index: BidIndex, bid: Bid, n = 2): Bid[] {
  const list = index.segmentAll.get(bid.segment) ?? [];
  let pos = positions.get(list);
  if (!pos) positions.set(list, (pos = new Map(list.map((b, i) => [b.id, i]))));
  const i = pos.get(bid.id) ?? -1;
  if (i < 0) return [];
  return [...list.slice(Math.max(0, i - n), i), ...list.slice(i + 1, i + 1 + n)];
}

export function categoryName(slug: string): string {
  return CATEGORY_BY_SLUG.get(slug)?.name ?? slug;
}

/** The category name mid-sentence: "janitorial and cleaning", but "IT and
 *  software", "HVAC" and "E-Rate" keep their capitals. */
export function categoryPhrase(slug: string): string {
  return categoryName(slug).replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
}

export function placeName(segment: string): string {
  return segment === FEDERAL_SEGMENT ? 'Federal' : (PLACE_BY_SLUG.get(segment)?.name ?? segment);
}

const dateFmt = (tz: string, withTime: boolean) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: withTime ? 'long' : undefined,
    month: withTime ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' } : {}),
  });

/** "Monday, November 17, 2026 at 9:00 AM EST", in the bid's own time zone. */
export function formatDue(iso: string, tz: string): string {
  return dateFmt(tz, true).format(new Date(iso)).replace(/, (\d{1,2}:\d{2})/, ' at $1');
}

/** "Nov 17, 2026". */
export function formatShortDate(iso: string, tz = 'America/New_York'): string {
  return dateFmt(tz, false).format(new Date(iso));
}

/** "Nov 17", in the bid's own time zone. */
export function formatMonthDay(iso: string, tz = 'America/New_York'): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'short', day: 'numeric' }).format(new Date(iso));
}

/** "Nov 2026", for hub titles. */
export function formatMonthYear(d: Date): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', year: 'numeric' }).format(d);
}

// ---- Freshness: sitemap dates, the new-bids sitemap and feed, "Newly posted" ----
//
// Google has no push for ordinary pages (the sitemap ping was retired in 2023,
// IndexNow is Bing and others, the Indexing API is for job postings and
// livestreams only). It finds new pages by re-reading sitemaps and following
// links from pages it crawls often. So each page says when its content really
// changed (the sitemap's <lastmod>), newly posted bids get their own small
// sitemap and an RSS feed, and the busiest bid pages link to them.
//
// Measured 2026-11-09: of the bids posted Nov 1 to 5, 7% had appeared in Google
// by Nov 9; the median click on a bid page comes 12 days after posting, with
// about 10 days left to its deadline. Being found in days rather than weeks
// leaves more of a bid's open window in search.

/** A bid counts as newly posted for this many days after its posted date. */
export const FRESH_DAYS = 3;

const validPast = (iso: string | null, now: number): number | null => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) && t <= now ? t : null;
};

/**
 * When a bid appeared: the date the agency posted it, or, when the agency
 * gives none, the day GovHub first listed it, which is when the page's
 * content came to exist. About a quarter of new state and local bids have no
 * posted date; before this fallback their pages had no <lastmod> and never
 * reached the new-bids sitemap or feed (1,570 of 12,044 bid pages,
 * 2026-11-16). Null when neither is known; never the build time.
 */
export function appearedAt(b: Bid, now: number): number | null {
  return validPast(b.postedAt, now) ?? validPast(b.firstSeenAt, now);
}

/**
 * When a bid page's content last really changed: the day it closed for a
 * closed bid (its status, notice and similar-bids list change), else the
 * day it appeared (appearedAt). Null when neither is known; never the build
 * time.
 */
export function bidLastmod(b: Bid, builtAt: Date): string | null {
  const now = builtAt.getTime();
  if (b.closed) {
    const t = validPast(b.closedAt, now) ?? validPast(b.dueAt, now);
    if (t !== null) return new Date(t).toISOString();
  }
  const appeared = appearedAt(b, now);
  return appeared === null ? null : new Date(appeared).toISOString();
}

/**
 * When the bid page template last changed what every bid page says: the deploy
 * of 2026-12-19 (PR 173) that added the agency's description, the posted date,
 * the contracting office, past awards and "Before you bid". A bid page's
 * <lastmod> and dateModified are never older than this, so search engines
 * re-read pages that really did change; a bid list's are not (its list did not
 * change), which is why listLastmod reads bidLastmod. Move it forward only for
 * a change that alters the content of every bid page, not for styling.
 */
export const BID_PAGE_REVISED = '2026-12-20T00:33:02.000Z';

/** The bid page's own <lastmod>: when the bid changed (bidLastmod) or the page template did (BID_PAGE_REVISED), whichever is later. */
export function bidPageLastmod(b: Bid, builtAt: Date): string {
  const own = bidLastmod(b, builtAt);
  return own && own > BID_PAGE_REVISED ? own : BID_PAGE_REVISED;
}

/** Appeared (appearedAt) within FRESH_DAYS of the build, still open, and indexable. */
export function isFresh(b: Bid, builtAt: Date): boolean {
  const appeared = appearedAt(b, builtAt.getTime());
  return !b.closed && b.indexable && appeared !== null && builtAt.getTime() - appeared <= FRESH_DAYS * 86_400_000;
}

/** The newest open, indexable bids by posted date, at most `n`, posted within `days`. */
export function newlyPosted(bids: Bid[], builtAt: Date, n: number, days = 7): Bid[] {
  const now = builtAt.getTime();
  return bids
    .filter((b) => !b.closed && b.indexable)
    .map((b) => ({ b, t: validPast(b.postedAt, now) }))
    .filter((x): x is { b: Bid; t: number } => x.t !== null && now - x.t <= days * 86_400_000)
    .sort((x, y) => y.t - x.t || x.b.title.localeCompare(y.b.title))
    .slice(0, n)
    .map((x) => x.b);
}

/** A list page changes when a bid is posted to it or one of its bids closes. */
export function listLastmod(bids: Bid[], builtAt: Date): string | null {
  let latest: string | null = null;
  for (const b of bids) {
    const m = bidLastmod(b, builtAt);
    if (m && (!latest || m > latest)) latest = m;
  }
  return latest;
}
