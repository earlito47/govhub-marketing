// /data/bid-refs/{n}.json: every bid page, open or closed, filed under the
// last part of its slug (from the notice number), split into BID_REF_SHARDS
// files by bidRefShard(). The 404 page reads one file to send an address that
// ends in a known notice number to that bid's page: an old URL from before
// URLs were frozen, a guessed or garbled one ("...-fcc-270005474/" for
// "...-270005474/"), or one an email client broke. Kept out of crawling
// (public/robots.txt), and out of Pages Functions (public/_routes.json).
//
//   { "<last slug part>": ["/bids/{place}/{slug}/", ...], ... }
import type { APIRoute, GetStaticPaths } from 'astro';
import { getBidIndex } from '../../../lib/bids/load';
import { BID_REF_SHARDS, bidRefShard } from '../../../lib/bids/text';

let shards: Promise<Record<string, string[]>[]> | undefined;
function allShards(): Promise<Record<string, string[]>[]> {
  shards ??= getBidIndex().then((index) => {
    const out: Record<string, string[]>[] = Array.from({ length: BID_REF_SHARDS }, () => ({}));
    for (const b of index.bids) {
      const token = b.slug.slice(b.slug.lastIndexOf('-') + 1);
      (out[bidRefShard(token)][token] ??= []).push(b.path);
    }
    return out;
  });
  return shards;
}

export const getStaticPaths = (() =>
  Array.from({ length: BID_REF_SHARDS }, (_, n) => ({ params: { shard: String(n) } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const shard = (await allShards())[Number(params.shard)] ?? {};
  return new Response(JSON.stringify(shard), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
