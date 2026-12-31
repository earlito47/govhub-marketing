// Live figures for the two data guides (src/pages/blog/how-to-find-and-bid-on-
// government-contracts.astro and src/pages/blog/e-rate-for-vendors.astro),
// worked out at build time from the same listings /bids/ is built from. The
// guides state the date they were counted; their <lastmod> stays the date the
// text was last reviewed (src/data/guides.ts), because the numbers changing
// twice a day is not the page being rewritten.

import type { Bid, BidIndex } from './load';
import { categoryName, placeName } from './load';
import { setAsideShort } from './dla';

const DAY = 86_400_000;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const pct = (n: number, of: number) => (of ? Math.round((100 * n) / of) : 0);

/** Days from posting to the deadline, for open bids with both dates and a sane gap (0 to 365 days). */
function windowDays(b: Bid): number | null {
  const p = b.postedAt ? Date.parse(b.postedAt) : NaN;
  const d = b.dueAt ? Date.parse(b.dueAt) : NaN;
  if (!Number.isFinite(p) || !Number.isFinite(d)) return null;
  const days = (d - p) / DAY;
  return days >= 0 && days <= 365 ? days : null;
}

export const isUsac = (b: Bid) => /\bUSAC\b/.test(b.sourceName);
export const isErate = (b: Bid) => /E-Rate/i.test(b.sourceName);

export interface LinkCount {
  label: string;
  href: string;
  n: number;
}

export interface ContractStats {
  asOf: Date;
  sources: number;
  /** Every open listing GovHub tracks (DLA parts buys included). */
  openAll: number;
  openFederal: number;
  /** Open bids with a page, by level ("Federal", "State", "County", ...), most first. */
  byLevel: { level: string; n: number }[];
  medianDaysFederal: number | null;
  medianDaysOther: number | null;
  /** Open bids with a page that are due within 14 days of the build. */
  dueIn14: number;
  open: number;
  /** Open federal bids with a page: share set aside, and the set-aside types, most first. */
  federalSetAsidePct: number;
  setAsides: { label: string; n: number }[];
  /** Open federal notices by notice type, most first. */
  federalNoticeTypes: { type: string; n: number }[];
  /** Open bids that list their posted files, the median count, and the share with a form to fill out or an amendment. */
  docsPct: number;
  medianDocs: number | null;
  formPct: number;
  amendmentPct: number;
  topStates: LinkCount[];
  topCategories: LinkCount[];
}

const LEVEL_ORDER = ['Federal', 'State', 'County', 'City', 'School district', 'Special district', 'Tribal', 'Local'];

export function contractStats(index: BidIndex): ContractStats {
  const open = index.bids.filter((b) => !b.closed);
  const notUsac = open.filter((b) => !isUsac(b));
  const federal = open.filter((b) => b.federal);
  const levels = new Map<string, number>();
  for (const b of open) levels.set(b.level, (levels.get(b.level) ?? 0) + 1);
  const byLevel = [...levels]
    .map(([level, n]) => ({ level, n }))
    .sort((a, b) => b.n - a.n || LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));

  const days = (bs: Bid[]) => bs.map(windowDays).filter((x): x is number => x !== null);
  const now = index.builtAt.getTime();
  const dueIn14 = open.filter((b) => {
    const d = b.dueAt ? Date.parse(b.dueAt) : NaN;
    return Number.isFinite(d) && d >= now && d - now <= 14 * DAY;
  }).length;

  const setAsideCounts = new Map<string, number>();
  let setAside = 0;
  for (const b of federal) {
    const s = setAsideShort(b.setAside);
    if (!s) continue;
    setAside++;
    setAsideCounts.set(s, (setAsideCounts.get(s) ?? 0) + 1);
  }
  const types = new Map<string, number>();
  for (const b of federal) if (b.noticeType) types.set(b.noticeType, (types.get(b.noticeType) ?? 0) + 1);
  // Only the types that are a real share of the notices (a few sources use odd labels).
  for (const [t, c] of types) if (c < federal.length / 100) types.delete(t);

  const withDocs = notUsac.filter((b) => b.documents.length > 0);
  const stateHubs = [...index.stateHubs.entries()]
    .filter(([slug]) => slug !== 'federal')
    .map(([slug, h]) => ({ label: placeName(slug), href: `/bids/${slug}/`, n: h.open.length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  const categories = [...index.categoryHubs.entries()]
    .map(([slug, h]) => ({ label: categoryName(slug), href: `/bids/${slug}/`, n: h.open.length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);

  return {
    asOf: index.builtAt,
    sources: index.sourceCount,
    openAll: index.openTotals.all,
    openFederal: index.openTotals.federal,
    byLevel,
    medianDaysFederal: median(days(federal)),
    medianDaysOther: median(days(notUsac.filter((b) => !b.federal))),
    dueIn14,
    open: open.length,
    federalSetAsidePct: pct(setAside, federal.length),
    setAsides: [...setAsideCounts].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n),
    federalNoticeTypes: [...types].map(([type, n]) => ({ type, n })).sort((a, b) => b.n - a.n).slice(0, 5),
    docsPct: pct(withDocs.length, notUsac.length),
    medianDocs: median(withDocs.map((b) => b.documents.length)),
    formPct: pct(withDocs.filter((b) => b.documents.some((d) => d.form)).length, withDocs.length),
    amendmentPct: pct(withDocs.filter((b) => b.documents.some((d) => d.tag === 'Amendment')).length, withDocs.length),
    topStates: stateHubs,
    topCategories: categories,
  };
}

/** What Form 470s ask for, matched in the title, summary and description. */
const SERVICES: [string, RegExp][] = [
  ['Internet access', /\binternet access\b|\binternet service/i],
  ['Wide area network or fiber', /\bwide area network\b|\bWAN\b|\bdark fiber\b|\blit fiber\b|\bleased lit\b/i],
  ['Firewall', /\bfirewall/i],
  ['Switches', /\bswitch(es)?\b/i],
  ['Wireless access points', /\bwireless access points?\b|\bWAPs?\b|\bwi-?fi\b/i],
  ['Cabling', /\bcabling\b|\bcable plant\b/i],
  ['Managed internal broadband (MIBS)', /\bmanaged internal broadband\b|\bMIBS\b/i],
  ['Basic maintenance (BMIC)', /\bbasic maintenance\b|\bBMIC\b/i],
];

export interface ErateStats {
  asOf: Date;
  open: number;
  postedLast30: number;
  medianWaitDays: number | null;
  /** Open Form 470s whose deadline is 27 to 30 days after posting: the 28-day wait. */
  wait28Pct: number;
  schoolDistrictPct: number;
  libraryPct: number;
  services: { label: string; pct: number }[];
  topStates: LinkCount[];
  /** Open Rural Health Care requests (FCC Forms 461 and 465). */
  rhcOpen: number;
}

export function erateStats(index: BidIndex): ErateStats {
  const now = index.builtAt.getTime();
  const open = index.bids.filter((b) => !b.closed && isErate(b));
  const waits = open.map(windowDays).filter((x): x is number => x !== null);
  const byState = new Map<string, number>();
  for (const b of open) if (b.stateSlug) byState.set(b.stateSlug, (byState.get(b.stateSlug) ?? 0) + 1);
  const text = (b: Bid) => `${b.rawTitle} ${b.summary} ${(b.description ?? []).join(' ')}`;
  return {
    asOf: index.builtAt,
    open: open.length,
    postedLast30: open.filter((b) => b.postedAt && now - Date.parse(b.postedAt) <= 30 * DAY).length,
    medianWaitDays: median(waits),
    wait28Pct: pct(waits.filter((d) => d >= 27 && d <= 30).length, waits.length),
    schoolDistrictPct: pct(open.filter((b) => b.level === 'School district').length, open.length),
    libraryPct: pct(open.filter((b) => /librar/i.test(b.rawTitle)).length, open.length),
    services: SERVICES.map(([label, re]) => ({ label, pct: pct(open.filter((b) => re.test(text(b))).length, open.length) })).sort(
      (a, b) => b.pct - a.pct,
    ),
    topStates: [...byState]
      .map(([slug, n]) => ({
        label: placeName(slug),
        // The E-Rate bids live under Telecom, internet and E-Rate in each state.
        href: index.categoryStateHubs.has(`telecom/${slug}`) ? `/bids/telecom/${slug}/` : `/bids/${slug}/`,
        n,
      }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 10),
    rhcOpen: index.bids.filter((b) => !b.closed && isUsac(b) && !isErate(b)).length,
  };
}
