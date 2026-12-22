// The <lastmod> of each part in dist/sitemap-index.xml: when that part's file
// last changed. Run by scripts/build.mjs after `astro build`.
//
// @astrojs/sitemap dates each part by the newest <lastmod> among its URLs.
// That misses removals: twice a day bids close and drop out of
// sitemap-bids-0.xml, but the newest remaining bid's date does not move, so
// the index said Dec 20 for a file rebuilt on Dec 22. Crawlers that trust the
// index re-read a part only when its date moves. Ahrefs was still auditing
// against a copy of the bids sitemap with 32,050 URLs when the live one had
// 8,706, and reported 1,715 "noindex page in sitemap" errors for bids that
// had left it (2026-12-22).
//
// So each part built here is compared with the live part of the same name:
//   - same bytes: the live index's <lastmod> for it is kept (nothing changed);
//   - different, or the live copy cannot be read: the build time.
// A part's date is never earlier than its newest URL's. Nothing here can fail
// the build: on any error the index is left as Astro wrote it.
//
//   node scripts/sitemap-lastmod.mjs [--dist dist] [--site https://www.govhub.online]

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY = /<sitemap><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/sitemap>/g;

/** [{ loc, lastmod }] from a sitemap index's text. */
export function parseIndex(xml) {
  return [...xml.matchAll(ENTRY)].map((m) => ({ loc: m[1], lastmod: m[2] ?? null }));
}

const later = (a, b) => (!a ? b : !b ? a : Date.parse(a) >= Date.parse(b) ? a : b);

/**
 * The index with each part's <lastmod> set as described above.
 * `built` and `live` map a part's file name to its text (live: null when unreadable).
 */
export function datedIndex(indexXml, { built, live, liveIndex, now }) {
  const liveDates = new Map(parseIndex(liveIndex ?? '').map((e) => [e.loc.split('/').pop(), e.lastmod]));
  const changes = [];
  const xml = indexXml.replace(ENTRY, (whole, loc, lastmod) => {
    const file = loc.split('/').pop();
    const same = live[file] != null && built[file] === live[file];
    const date = same && liveDates.get(file) ? later(liveDates.get(file), lastmod) : later(now, lastmod);
    changes.push({ file, same, lastmod: date });
    return `<sitemap><loc>${loc}</loc><lastmod>${date}</lastmod></sitemap>`;
  });
  return { xml, changes };
}

export async function main({ dist = fileURLToPath(new URL('../dist/', import.meta.url)), site = 'https://www.govhub.online', fetchImpl = fetch } = {}) {
  try {
    const indexPath = join(dist, 'sitemap-index.xml');
    const indexXml = readFileSync(indexPath, 'utf8');
    const files = parseIndex(indexXml).map((e) => e.loc.split('/').pop());
    const get = async (path) => {
      try {
        const res = await fetchImpl(`${site}/${path}`, { headers: { 'User-Agent': 'GovHub-build (+https://www.govhub.online/bot/)' } });
        return res.ok ? await res.text() : null;
      } catch {
        return null;
      }
    };
    const built = Object.fromEntries(files.map((f) => [f, readFileSync(join(dist, f), 'utf8')]));
    const [liveIndex, ...liveParts] = await Promise.all([get('sitemap-index.xml'), ...files.map(get)]);
    const live = Object.fromEntries(files.map((f, i) => [f, liveParts[i]]));
    const { xml, changes } = datedIndex(indexXml, { built, live, liveIndex, now: new Date().toISOString() });
    writeFileSync(indexPath, xml);
    console.log(`[sitemap] part dates: ${changes.map((c) => `${c.file} ${c.same ? 'unchanged' : 'changed'} ${c.lastmod}`).join('; ')}`);
  } catch (e) {
    console.warn(`[sitemap] part dates left as built: ${e.message}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name) => {
    const i = process.argv.indexOf(name);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  await main({ ...(arg('--dist') ? { dist: arg('--dist') } : {}), ...(arg('--site') ? { site: arg('--site') } : {}) });
}
