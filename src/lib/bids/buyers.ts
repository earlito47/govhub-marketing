// Who is buying: the buyer types in a hub's facts summary (ChatGPT visibility
// playbook, Phase 2: docs/chatgpt-visibility-playbook.md).
//
// People search for bids by buyer type ("south carolina school district it
// services request for proposal"; Search Console, Nov 8 to Dec 7, 2026), so a
// hub says which kinds of buyer its open bids come from.
//
// The type comes from the jurisdiction the source records for each bid
// (public_bid_listings jurisdiction_type), checked against the agency name:
//   - The name splits what the field lumps together: "state" holds colleges and
//     universities as well as state agencies, and "special_district" holds
//     libraries as well as housing, water and transit authorities.
//   - Where the name contradicts the field, the bid is left out rather than
//     guessed. On 2026-12-08 the field called Chemung County and Cortland
//     County "state", and South Carolina's State Fiscal Accountability
//     Authority "special_district".
//   - No field, no type: those are mostly USAC Rural Health Care requests from
//     clinics and hospitals, and Los Angeles listings named by department.
// Special districts other than libraries are left out: the field is least
// reliable there, and "special district" is not what anyone searches for.

export type BuyerType = 'federal' | 'state-agency' | 'college' | 'school' | 'city' | 'county' | 'library' | 'tribal';

/** [one, many]: "1 from a county", "3 from counties". */
const LABELS: Record<BuyerType, [string, string]> = {
  federal: ['a federal agency', 'federal agencies'],
  'state-agency': ['a state agency', 'state agencies'],
  college: ['a college or university', 'colleges and universities'],
  // The field's school_district also covers charter schools and academies
  // (E-Rate applicants), so not "school districts" alone.
  school: ['a school or school district', 'schools and school districts'],
  city: ['a city or town', 'cities and towns'],
  county: ['a county', 'counties'],
  library: ['a library', 'libraries'],
  tribal: ['a tribal government', 'tribal governments'],
};

const COLLEGE = /\b(universit(y|ies)|colleges?)\b/i;
const SCHOOL = /\b(schools?|isd|usd)\b/i;
const COUNTY = /\bcounty\b/i;
const CITY = /^(city|town|village|borough|township) of\b|\b(city|town|village|borough|township)$/i;
const LIBRARY = /\blibrar(y|ies)\b/i;

/**
 * The buyer type of one bid, or null when the data does not settle it.
 * @param jurisdiction public_bid_listings jurisdiction_type
 * @param agency the bid's agency name
 */
export function buyerType(jurisdiction: string | null, agency: string | null): BuyerType | null {
  const name = agency ?? '';
  switch (jurisdiction) {
    case 'federal':
      return 'federal';
    case 'tribal':
      return 'tribal';
    case 'school_district':
      return COLLEGE.test(name) ? 'college' : 'school';
    case 'state':
      if (!agency) return null;
      if (COLLEGE.test(name)) return 'college';
      return SCHOOL.test(name) || COUNTY.test(name) || CITY.test(name) ? null : 'state-agency';
    case 'municipal':
      return SCHOOL.test(name) || COLLEGE.test(name) || COUNTY.test(name) ? null : 'city';
    case 'county':
      return SCHOOL.test(name) || COLLEGE.test(name) || CITY.test(name) ? null : 'county';
    case 'special_district':
      return LIBRARY.test(name) ? 'library' : null;
    default:
      return null;
  }
}

/**
 * One sentence on who the open bids come from, counted from the bids
 * themselves: "Of the 28 open bids, 11 are from colleges and universities, 6
 * from state agencies, 5 from schools and school districts, 2 from cities and
 * towns, and 1 from a county." Bids with no type are left out of the counts.
 *
 * Null when fewer than half the bids get a type: a sentence about a small,
 * unrepresentative share would mislead (the healthcare hubs are mostly Rural
 * Health Care requests, which have none).
 */
export function buyerSummary(bids: { jurisdiction: string | null; agency: string | null }[]): string | null {
  const n = bids.length;
  const counts = new Map<BuyerType, number>();
  for (const b of bids) {
    const t = buyerType(b.jurisdiction, b.agency);
    if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const typed = [...counts.values()].reduce((a, c) => a + c, 0);
  if (n === 0 || typed === 0 || typed * 2 < n) return null;

  const order = Object.keys(LABELS) as BuyerType[];
  const rows = [...counts].sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]));
  const fmt = (c: number) => c.toLocaleString('en-US');
  const label = (t: BuyerType, c: number) => LABELS[t][c === 1 ? 0 : 1];

  if (rows.length === 1 && typed === n) {
    const [t] = rows[0];
    return n === 1 ? `The open bid is from ${label(t, 1)}.` : `All ${fmt(n)} open bids are from ${label(t, n)}.`;
  }
  const parts = rows.map(([t, c], i) => (i === 0 ? `${fmt(c)} ${c === 1 ? 'is' : 'are'} from ${label(t, c)}` : `${fmt(c)} from ${label(t, c)}`));
  const list =
    parts.length === 1 ? parts[0]
    : parts.length === 2 ? `${parts[0]} and ${parts[1]}`
    : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
  return `Of the ${fmt(n)} open bids, ${list}.`;
}
