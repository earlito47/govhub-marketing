// /data/bid-paths.json: the path this build gave every bid, which the next
// build reads back from the live site so a bid's URL never changes once
// published ("Frozen bid paths" in src/lib/bids/load.ts). Not for crawlers
// (public/robots.txt keeps them out of /data/).
import type { APIRoute } from 'astro';
import { getBidIndex } from '../../lib/bids/load';

export const GET: APIRoute = async () => {
  const index = await getBidIndex();
  return new Response(JSON.stringify(index.publishedPaths), { headers: { 'Content-Type': 'application/json' } });
};
