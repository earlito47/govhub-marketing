// Submits sitemap URLs to IndexNow (api.indexnow.org), which forwards to Bing,
// Yandex, Seznam and the other participating engines, so they learn about new
// and changed pages and crawl changes faster than waiting for a routine sitemap
// re-fetch. Google does not participate in IndexNow; the sitemap (with
// <lastmod>) and the /bids/new.xml feed cover Google.
//
//   node scripts/submit-indexnow.mjs
//       every URL in the built sitemap (dist/sitemap-index.xml and its parts);
//       run after `npm run build` (the indexnow workflow, on every push)
//   node scripts/submit-indexnow.mjs --live https://www.govhub.online/sitemap-bids-new-0.xml
//       the URLs in one live sitemap (rebuild-bids: the bids posted in the last
//       3 days, after a scheduled rebuild that has no push behind it)
//   node scripts/submit-indexnow.mjs --changed https://www.govhub.online/sitemap-index.xml --since-hours 14
//       every URL in a live sitemap index whose <lastmod> is in the last N
//       hours (default 14): bids that closed, hubs whose list changed, pages
//       edited since the last scheduled rebuild. Before 2026-12-12 only new
//       bids were sent, and Ahrefs counted 1,053 changed pages never submitted.
//   --live and --changed can be given together (and more than once); the URL
//   lists are merged, each URL sent once. --dry-run lists them and sends nothing.
//
// The key is public by design: public/<KEY>.txt, served at
// https://www.govhub.online/<KEY>.txt, lets IndexNow confirm we own the host.
// Regenerating the key means deleting the old .txt file and updating
// KEY/KEY_LOCATION below together.

import { existsSync, readFileSync } from 'node:fs';

const HOST = 'www.govhub.online';
const SITE = `https://${HOST}`;
const KEY = 'ee8d6b02d6564ed095a46c902816d279';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const DIST = new URL('../dist/', import.meta.url).pathname;

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

/** Every value that follows `flag` on the command line. */
const argsAfter = (flag) => process.argv.flatMap((a, i) => (a === flag && process.argv[i + 1] ? [process.argv[i + 1]] : []));

/** A live sitemap's text; null when it is not there (a part with nothing in it). */
async function fetchSitemap(url) {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

/**
 * The URLs in a live sitemap or sitemap index (every part of it) whose
 * <lastmod> is at or after `since`. A URL with no <lastmod> is left out: it
 * carries no real date (BaseLayout), so nothing says it changed.
 */
async function changedSince(url, since) {
  const xml = await fetchSitemap(url);
  if (!xml) return [];
  if (xml.includes('<sitemapindex')) {
    const parts = await Promise.all(locs(xml).map((part) => changedSince(part, since)));
    return parts.flat();
  }
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map((m) => ({ loc: m[1].match(/<loc>([^<]+)<\/loc>/)?.[1], lastmod: m[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] }))
    .filter((u) => u.loc && u.lastmod && Date.parse(u.lastmod) >= since)
    .map((u) => u.loc);
}

async function urlsToSubmit() {
  const lives = argsAfter('--live');
  const changed = argsAfter('--changed');
  if (lives.length || changed.length) {
    const hours = Number(argsAfter('--since-hours')[0] ?? 14);
    if (!(hours > 0)) throw new Error('--since-hours must be a positive number');
    const since = Date.now() - hours * 3_600_000;
    const lists = await Promise.all([
      ...lives.map(async (u) => locs((await fetchSitemap(u)) ?? '')),
      ...changed.map((u) => changedSince(u, since)),
    ]);
    const counts = [...lives.map((u) => `${u}: all`), ...changed.map((u) => `${u}: changed in ${hours}h`)];
    lists.forEach((l, i) => console.log(`IndexNow: ${l.length} URLs from ${counts[i]}`));
    return [...new Set(lists.flat())];
  }
  const index = `${DIST}sitemap-index.xml`;
  if (!existsSync(index)) throw new Error('No dist/sitemap-index.xml: did you run `npm run build` first?');
  const parts = locs(readFileSync(index, 'utf8'))
    .filter((u) => u.startsWith(SITE))
    .map((u) => `${DIST}${u.slice(SITE.length + 1)}`)
    .filter((f) => existsSync(f));
  return [...new Set(parts.flatMap((f) => locs(readFileSync(f, 'utf8'))))];
}

const live = process.argv.includes('--live') || process.argv.includes('--changed');
const urlList = await urlsToSubmit();
if (urlList.length === 0) {
  // A built sitemap with no URLs means a broken build; a live new-bids part
  // with none just means nothing was posted in the window.
  if (live) {
    console.log('IndexNow: no new URLs to submit.');
    process.exit(0);
  }
  console.error('No URLs found in dist/sitemap-index.xml and its parts: did you run `npm run build` first?');
  process.exit(1);
}

if (process.argv.includes('--dry-run')) {
  console.log(`IndexNow (dry run): would submit ${urlList.length} URLs, for example:\n  ${urlList.slice(0, 8).join('\n  ')}`);
  process.exit(0);
}

// IndexNow takes at most 10,000 URLs per request, and /bids/ alone puts the
// site past that, so submit in batches.
const BATCH = 10000;
let failed = false;
for (let i = 0; i < urlList.length; i += BATCH) {
  const batch = urlList.slice(i, i + BATCH);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: batch }),
  });
  console.log(`IndexNow: submitted URLs ${i + 1}-${i + batch.length} of ${urlList.length}: ${res.status} ${res.statusText}`);
  if (!res.ok) failed = true;
}
if (failed) process.exit(1);
