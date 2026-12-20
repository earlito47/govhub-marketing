// The key that ties a bid page to its "Past awards like this one" panel
// (src/data/bids/past-awards.json, written by scripts/bids/past-awards.mjs).
// Shared by that script and src/lib/bids/load.ts so both sides build the same
// key from the same raw listing fields.

/** SAM.gov's department and sub-agency ("DEPT OF DEFENSE / DEPT OF THE ARMY"), normalized. */
export function agencyKey(agency) {
  return String(agency ?? '')
    .split(/\s*\/\s*/)
    .slice(0, 2)
    .map((s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())
    .filter(Boolean)
    .join(' / ');
}

/** "{agency}|{6-digit NAICS}", or null when the bid has no usable NAICS code. */
export function awardsKey(agency, naics) {
  const a = agencyKey(agency);
  return a && /^\d{6}$/.test(naics ?? '') ? `${a}|${naics}` : null;
}
