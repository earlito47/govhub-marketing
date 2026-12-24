// npm run routes:selftest
//
// Checks public/_routes.json, which decides which requests run a Pages
// Function, without a network or a Cloudflare account:
//   - it stays inside Cloudflare's limits (100 rules, 100 characters each);
//   - GovHubBot's key directory (functions/.well-known/...) still reaches its
//     Function: a hand-written _routes.json replaces the one Cloudflare would
//     generate from functions/, so leaving the path out would stop it;
//   - pages and static files never run a Function. Until 2026-12-12 an AI bot
//     logging middleware ran on every HTML page; it added about 70 ms to each
//     one, and 5 to 8% of pages took over a second under Ahrefs' crawl (none
//     did before it). Cloudflare AI Crawl Control reports AI crawlers instead.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures++;
    console.error(`FAIL ${name}\n     ${err.message}`);
  }
}

// Cloudflare's wildcard matches any number of path segments, and exclude wins
// over include.
const routes = JSON.parse(readFileSync(fileURLToPath(new URL('../public/_routes.json', import.meta.url)), 'utf8'));
const toRegex = (rule) => new RegExp(`^${rule.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
const include = routes.include.map(toRegex);
const exclude = routes.exclude.map(toRegex);
const runsFunction = (path) => include.some((r) => r.test(path)) && !exclude.some((r) => r.test(path));

test('_routes.json is inside Cloudflare limits', () => {
  assert.equal(routes.version, 1);
  assert.ok(routes.include.length >= 1, 'at least one include rule');
  const rules = [...routes.include, ...routes.exclude];
  assert.ok(rules.length <= 100, `${rules.length} rules; Cloudflare allows 100`);
  for (const rule of rules) {
    assert.ok(rule.startsWith('/'), `${rule} must start with /`);
    assert.ok(rule.length <= 100, `${rule} is over 100 characters`);
  }
});

test('the .well-known key directory reaches its Function', () => {
  assert.ok(existsSync(fileURLToPath(new URL('../functions/.well-known/http-message-signatures-directory.js', import.meta.url))));
  assert.ok(runsFunction('/.well-known/http-message-signatures-directory'));
});

test('no middleware: nothing in functions/ runs on every request', () => {
  assert.ok(!existsSync(fileURLToPath(new URL('../functions/_middleware.js', import.meta.url))), 'functions/_middleware.js is back');
});

test('pages and static files are served without a Function', () => {
  for (const path of [
    '/', '/pricing/', '/pricing', '/bids/', '/bids/janitorial/florida/', '/bids/texas/some-bid-123/',
    '/insights/', '/insights/naics/541512/', '/blog/', '/blog/some-post/', '/vs/', '/vs/govspend/',
    '/alternatives/govwin/', '/solutions/ai-proposal-generator/', '/for/small-business/', '/faq/', '/no-such-page/',
    '/_astro/index.abc123.css', '/_astro/hoisted.abc.js', '/brand/logo.svg', '/forms/sf330-rev-2021-07.pdf',
    '/favicon.svg', '/robots.txt', '/llms.txt', '/sitemap-index.xml', '/sitemap-bids-recrawl.xml', '/bids/new.xml', '/data/bid-paths.json',
    '/data/bid-refs/12.json', '/data/open-bids/texas.json', '/embed/chart-1/', '/ee8d6b02d6564ed095a46c902816d279.txt',
  ]) {
    assert.ok(!runsFunction(path), `${path} should not run a Function`);
  }
});

if (failures) {
  console.error(`\n${failures} failed`);
  process.exit(1);
}
console.log('\nroutes selftest: all passed');
