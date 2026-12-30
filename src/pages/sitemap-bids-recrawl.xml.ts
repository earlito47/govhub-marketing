// /sitemap-bids-recrawl.xml: a TEMPORARY sitemap of the bid pages that were
// taken out of search in December 2026, so Google reads them again and acts on
// their noindex sooner. Since 2026-12-30 it also lists the strict cleanup's
// 'usac-listing' and 'no-added-value' pages (lib/bids/load.ts).
//
// Why: Google stopped showing the site on 2026-12-16 (its December core update,
// which finished on 2026-12-18). On 2026-12-17 closed bids ('closed'),
// reworded duplicates ('similar-summary'), local bids with no jurisdiction type
// ('unknown-level') and federal goods buys ('federal-goods') went to
// noindex,follow, after the identical-summary duplicates ('same-summary') on
// 2026-12-14. Those pages also left the regular sitemap (astro.config.mjs skips
// noindex pages), and Google had last read most of them weeks before: on
// 2026-12-23, 10 of 10 sampled closed-bid pages still showed as indexed, 9 of
// them last crawled between 2026-11-21 and 2026-12-09. Listing them here with
// the date they changed asks Google to fetch them again; once it does, they
// drop out of its index.
//
// Search Console will report these URLs as "Submitted URL marked noindex".
// That is expected for this file and is the point of it. It is listed in
// public/robots.txt, not in sitemap-index.xml, so the regular sitemap, the link
// guard (scripts/check-links.mjs) and IndexNow (scripts/submit-indexnow.mjs)
// are unaffected.
//
// It switches itself off: from RECRAWL_UNTIL it lists no URLs. Then delete this
// file and its line in public/robots.txt (and the sitemap in Search Console, if
// it was submitted there).
import type { APIRoute } from 'astro';
import { SITE_URL } from '../config';
import { getBidIndex, type Bid, type NoindexReason } from '../lib/bids/load';

export const RECRAWL_UNTIL = '2027-02-15T00:00:00Z';

/** When each reason's noindex went live on the site (deploys of 2026-12-14 and 2026-12-17). */
const NOINDEX_SINCE: Partial<Record<NoindexReason, string>> = {
  'same-summary': '2026-12-14T18:45:00Z',
  closed: '2026-12-17T17:00:00Z',
  'unknown-level': '2026-12-17T20:40:00Z',
  'federal-goods': '2026-12-17T20:40:00Z',
  'similar-summary': '2026-12-17T20:55:00Z',
  // The strict cleanup (USAC forms, and bid pages that add nothing to the notice).
  'usac-listing': '2026-12-30T23:30:00Z',
  'no-added-value': '2026-12-30T23:30:00Z',
};
// A sitemap file holds at most 50,000 URLs.
const MAX_URLS = 50_000;

/** The day a page last changed: when its noindex went live, or for a bid that closed later, when it closed. */
function changedAt(b: Bid, since: string): string {
  const closedOn = b.closed ? Date.parse(b.closedAt ?? b.dueAt ?? '') : NaN;
  const t = Math.max(Date.parse(since), Number.isFinite(closedOn) ? closedOn : 0);
  return new Date(t).toISOString();
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async () => {
  const index = await getBidIndex();
  const live = index.builtAt.getTime() < Date.parse(RECRAWL_UNTIL);
  const entries = live
    ? index.bids
        .filter((b) => !b.indexable && b.noindexReason && NOINDEX_SINCE[b.noindexReason])
        .map((b) => ({ loc: `${SITE_URL}${b.path}`, lastmod: changedAt(b, NOINDEX_SINCE[b.noindexReason!]!) }))
    : [];
  if (entries.length > MAX_URLS) {
    throw new Error(`sitemap-bids-recrawl.xml: ${entries.length} URLs, over the ${MAX_URLS} a sitemap may hold; split it`);
  }
  console.log(`[bids] recrawl sitemap: ${entries.length} noindex bid pages${live ? '' : ` (off since ${RECRAWL_UNTIL})`}`);
  const body = entries.map((e) => `<url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}${body ? '\n' : ''}</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
