// "Past awards like this one" (src/components/bids/PastAwards.astro): which
// entry of src/data/bids/past-awards.json a bid page shows. The file is written
// by scripts/bids/past-awards.mjs from USAspending; see that script for what
// an entry holds and how often it is refreshed.

import data from '../../data/bids/past-awards.json';
import type { Bid } from './load';

export interface AwardsEntry {
  at: string;
  /** Contracts signed in the period (USAspending's count). */
  n: number;
  /** How many of the most recent the median and top winners are taken from (up to 100). */
  sampled: number;
  median: number | null;
  /** The middle half of the sampled values (since 2026-12-24; absent on older entries). */
  p25?: number | null;
  p75?: number | null;
  top: { name: string; n: number; amount: number }[];
  recent: {
    id: string;
    recipient: string;
    amount: number;
    date: string | null;
    /** The contract's current end date (since 2026-12-24). */
    end?: string | null;
    state: string | null;
    what: string;
    ref: string;
  }[];
}

interface AwardsFile {
  since: string;
  agencies: Record<string, { label: string } | null>;
  entries: Record<string, AwardsEntry>;
}

const file = data as unknown as AwardsFile;

/** The page uses the state's awards from this many up (scripts/bids/past-awards.mjs MIN_STATE_AWARDS). */
const MIN_STATE_AWARDS = 3;

export interface PastAwardsView {
  entry: AwardsEntry;
  /** USAspending's name for the awarding agency ("Department of the Army"). */
  agency: string;
  naics: string;
  naicsTitle: string | null;
  /** Set when the entry is the state's; null when it is nationwide. */
  stateName: string | null;
  /** The nationwide entry, when the state's is shown. */
  national: AwardsEntry | null;
  /** Nationwide shown: how many of those were in the bid's state (1 or 2; fewer than MIN_STATE_AWARDS). */
  inState: { n: number; name: string } | null;
  since: string;
  asOf: string;
}

/** Fewest sampled awards an estimate is made from: fewer and the range says little. */
export const MIN_ESTIMATE_SAMPLE = 5;

/**
 * The bid's estimated value when the agency publishes none: the middle half
 * (25th to 75th percentile) of the values of the agency's recent contracts
 * under the bid's NAICS code, in its state when there are enough there. Null
 * when there are too few awards, or the entry predates the quartiles.
 */
export function estimatedRange(view: PastAwardsView | null): { low: number; high: number; sampled: number } | null {
  const e = view?.entry;
  if (!e || e.sampled < MIN_ESTIMATE_SAMPLE || e.p25 == null || e.p75 == null || e.p75 <= 0) return null;
  return { low: e.p25, high: e.p75, sampled: e.sampled };
}

export function pastAwardsFor(bid: Bid): PastAwardsView | null {
  if (!bid.awardsKey) return null;
  const [agencyKey, naics] = bid.awardsKey.split('|');
  const agency = file.agencies[agencyKey]?.label;
  const national = file.entries[bid.awardsKey] ?? null;
  if (!agency || !national) return null;
  const state = bid.stateCode ? file.entries[`${bid.awardsKey}|${bid.stateCode}`] : undefined;
  const useState = !!state && state.n >= MIN_STATE_AWARDS;
  const entry = useState ? state : national;
  return {
    entry,
    agency,
    naics,
    naicsTitle: bid.naics.find((n) => n.code === naics)?.title ?? null,
    stateName: useState ? bid.stateName : null,
    national: useState ? national : null,
    inState: !useState && state && state.n > 0 && bid.stateName ? { n: state.n, name: bid.stateName } : null,
    since: file.since,
    asOf: entry.at,
  };
}
