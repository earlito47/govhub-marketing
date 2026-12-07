// /data/open-bids/{place}.json: every open bid with a page in one state,
// territory or "federal", soonest due first, for the 404 page. When someone
// reaches a bid page that has come down (90 days after it closed, or a bid the
// source withdrew), the 404 page reads this file and lists the open bids in the
// same place that look like the one they wanted, with a search box over them
// (src/pages/404.astro). Kept out of crawling (public/robots.txt).
//
// Row keys are short to keep the files small: the largest, federal.json, was
// 480 KB (100 KB compressed) on 2026-12-02.
//   s  slug; the page is /bids/{place}/{s}/, or /bids/{g}/{s}/ when g is set
//   g  the URL's place when it differs from this file's: a bid keeps the
//      place it was first published under ("Frozen bid paths", load.ts)
//   t  title as shown on the page
//   a  agency, or the source when no agency is listed
//   d  due date as shown on the page ("Dec 9"), or null
//   c  category slugs (lib/bids/categories.ts)
import type { APIRoute, GetStaticPaths } from 'astro';
import { formatShortDate, getBidIndex } from '../../../lib/bids/load';

export const getStaticPaths = (async () => {
  const index = await getBidIndex();
  return [...index.segmentAll]
    .filter(([, list]) => list.some((b) => !b.closed))
    .map(([place]) => ({ params: { place } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const index = await getBidIndex();
  const bids = (index.segmentAll.get(params.place!) ?? [])
    .filter((b) => !b.closed)
    .map((b) => ({
      s: b.slug,
      ...(b.pathSegment !== params.place ? { g: b.pathSegment } : {}),
      t: b.title,
      a: b.agency ?? b.sourceName,
      d: b.dueAt ? formatShortDate(b.dueAt, b.timeZone) : null,
      c: b.categories,
    }));
  return new Response(JSON.stringify({ builtAt: index.builtAt.toISOString(), bids }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
