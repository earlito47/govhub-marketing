// Self-test for scripts/sitemap-lastmod.mjs: npm run sitemap:selftest
import { datedIndex, parseIndex } from './sitemap-lastmod.mjs';

let pass = 0;
const fails = [];
const eq = (got, want, what) => (JSON.stringify(got) === JSON.stringify(want) ? pass++ : fails.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`));

const index = (parts) =>
  `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${parts
    .map(([f, d]) => `<sitemap><loc>https://www.govhub.online/${f}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</sitemap>`)
    .join('')}</sitemapindex>`;

const built = index([['sitemap-bids-0.xml', '2026-12-20T05:00:00.000Z'], ['sitemap-pages-0.xml', '2026-12-04T00:00:00.000Z'], ['sitemap-new-0.xml', null]]);
const liveIndex = index([['sitemap-bids-0.xml', '2026-12-21T15:50:00.000Z'], ['sitemap-pages-0.xml', '2026-12-10T12:00:00.000Z'], ['sitemap-new-0.xml', '2026-12-21T15:50:00.000Z']]);
const now = '2026-12-22T15:50:00.000Z';

const { xml, changes } = datedIndex(built, {
  built: { 'sitemap-bids-0.xml': 'B2', 'sitemap-pages-0.xml': 'P', 'sitemap-new-0.xml': 'N' },
  live: { 'sitemap-bids-0.xml': 'B1', 'sitemap-pages-0.xml': 'P', 'sitemap-new-0.xml': null },
  liveIndex,
  now,
});
const dates = Object.fromEntries(parseIndex(xml).map((e) => [e.loc.split('/').pop(), e.lastmod]));
eq(dates['sitemap-bids-0.xml'], now, 'a part whose bytes changed (a bid closed and left it) is dated to the build');
eq(dates['sitemap-pages-0.xml'], '2026-12-10T12:00:00.000Z', 'an unchanged part keeps the live date');
eq(dates['sitemap-new-0.xml'], now, 'a part with no live copy is dated to the build');
eq(changes.map((c) => c.same), [false, true, false], 'changes report which parts were unchanged');
eq(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?><sitemapindex'), true, 'the index keeps its header');

// An unchanged part never goes earlier than its newest URL.
const r2 = datedIndex(index([['sitemap-bids-0.xml', '2026-12-23T05:00:00.000Z']]), {
  built: { 'sitemap-bids-0.xml': 'B' },
  live: { 'sitemap-bids-0.xml': 'B' },
  liveIndex: index([['sitemap-bids-0.xml', '2026-12-21T00:00:00.000Z']]),
  now,
});
eq(parseIndex(r2.xml)[0].lastmod, '2026-12-23T05:00:00.000Z', 'never earlier than the newest URL in the part');

// No live index at all (first deploy, outage): every part is dated to the build.
const r3 = datedIndex(index([['sitemap-pages-0.xml', '2026-12-04T00:00:00.000Z']]), { built: { 'sitemap-pages-0.xml': 'P' }, live: { 'sitemap-pages-0.xml': null }, liveIndex: null, now });
eq(parseIndex(r3.xml)[0].lastmod, now, 'no live index: the build time');

if (fails.length) {
  console.error(`sitemap selftest: ${fails.length} failed, ${pass} passed\n  - ${fails.join('\n  - ')}`);
  process.exit(1);
}
console.log(`sitemap selftest: ${pass} passed`);
