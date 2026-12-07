// npm run ai-bots:selftest
//
// Checks the AI bot fetch logging (functions/_middleware.js) and the routes
// that decide where it runs (public/_routes.json), without a network or a
// Cloudflare account:
//   - real user agents map to the right bot and table, browsers to nothing;
//   - the stored row has the fields the ai_bot_hits table expects;
//   - the middleware returns the page it was given, untouched, writes only in
//     waitUntil, and still returns the page when the write fails;
//   - _routes.json stays inside Cloudflare's limits, keeps the .well-known key
//     directory (functions/.well-known/...) routed to its Function, sends HTML
//     pages through the middleware and keeps static files away from it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { matchBot, hitRow, onRequest } from '../functions/_middleware.js';

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failures++;
    console.error(`FAIL ${name}\n     ${err.message}`);
  }
}

// User agents as the vendors publish them.
const UA = {
  chatgptUser: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  oaiSearch: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
  gptbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.1; +https://openai.com/gptbot',
  perplexityUser: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)',
  perplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  claudeUser: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
  claudeBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  chrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
};

await test('user agents map to the right bot and table', () => {
  assert.deepEqual(matchBot(UA.chatgptUser), { name: 'ChatGPT-User', kind: 'hit' });
  assert.deepEqual(matchBot(UA.oaiSearch), { name: 'OAI-SearchBot', kind: 'hit' });
  assert.deepEqual(matchBot(UA.perplexityUser), { name: 'Perplexity-User', kind: 'hit' });
  assert.deepEqual(matchBot(UA.claudeUser), { name: 'Claude-User', kind: 'hit' });
  assert.deepEqual(matchBot(UA.gptbot), { name: 'GPTBot', kind: 'count' });
  assert.deepEqual(matchBot(UA.claudeBot), { name: 'ClaudeBot', kind: 'count' });
  assert.deepEqual(matchBot(UA.perplexityBot), { name: 'PerplexityBot', kind: 'count' });
  assert.deepEqual(matchBot('chatgpt-user'), { name: 'ChatGPT-User', kind: 'hit' }, 'case-insensitive');
});

await test('browsers, other crawlers and a missing user agent match nothing', () => {
  assert.equal(matchBot(UA.chrome), null);
  assert.equal(matchBot(UA.googlebot), null);
  assert.equal(matchBot(''), null);
  assert.equal(matchBot(null), null);
  assert.equal(matchBot(undefined), null);
});

await test('the stored row has the ai_bot_hits fields', () => {
  const req = new Request('https://www.govhub.online/bids/janitorial/florida/?utm_source=chatgpt.com', {
    headers: { referer: 'https://chatgpt.com/' },
  });
  assert.deepEqual(hitRow(req, 'ChatGPT-User', 200), {
    bot: 'ChatGPT-User',
    path: '/bids/janitorial/florida/',
    query: 'utm_source=chatgpt.com',
    status: 200,
    country: null,
    referer: 'https://chatgpt.com/',
    host: 'www.govhub.online',
  });
  const bare = hitRow(new Request('https://www.govhub.online/pricing/'), 'OAI-SearchBot', 404);
  assert.equal(bare.query, null, 'no query string is null, not ""');
  assert.equal(bare.referer, null);
  const long = hitRow(new Request(`https://www.govhub.online/bids/?q=${'x'.repeat(5000)}`), 'ChatGPT-User', 200);
  assert.equal(long.query.length, 2000, 'long fields are cut');
});

// A Pages Function context with a recorded waitUntil and a stubbed fetch.
async function run(userAgent, { env, fetchImpl } = {}) {
  const page = new Response('<h1>page</h1>', { status: 200, headers: { 'content-type': 'text/html' } });
  const pending = [];
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return fetchImpl ? fetchImpl(url, init) : new Response(null, { status: 201 });
  };
  try {
    const out = await onRequest({
      request: new Request('https://www.govhub.online/bids/texas/', { headers: userAgent ? { 'user-agent': userAgent } : {} }),
      env: env ?? { SUPABASE_URL: 'https://example.supabase.co/', SUPABASE_SERVICE_ROLE_KEY: 'eyJtest' },
      next: async () => page,
      waitUntil: (p) => pending.push(p),
    });
    await Promise.all(pending);
    return { out, page, calls, pending };
  } finally {
    globalThis.fetch = realFetch;
  }
}

await test('a browser request: the page as given, no write, no waitUntil', async () => {
  const { out, page, calls, pending } = await run(UA.chrome);
  assert.equal(out, page, 'the very same Response object');
  assert.equal(calls.length, 0);
  assert.equal(pending.length, 0);
});

await test('ChatGPT-User: the page as given, one ai_bot_hits insert inside waitUntil', async () => {
  const { out, page, calls, pending } = await run(UA.chatgptUser);
  assert.equal(out, page);
  assert.equal(pending.length, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.supabase.co/rest/v1/ai_bot_hits');
  assert.equal(calls[0].init.headers.apikey, 'eyJtest');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer eyJtest', 'a JWT key also goes in Authorization');
  const row = JSON.parse(calls[0].init.body);
  assert.equal(row.bot, 'ChatGPT-User');
  assert.equal(row.path, '/bids/texas/');
  assert.equal(row.status, 200);
});

await test('GPTBot: one call to increment_ai_bot_daily_count', async () => {
  const { calls } = await run(UA.gptbot, {
    env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test' },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.supabase.co/rest/v1/rpc/increment_ai_bot_daily_count');
  assert.deepEqual(JSON.parse(calls[0].init.body), { p_bot: 'GPTBot' });
  assert.equal(calls[0].init.headers.Authorization, undefined, 'an sb_secret_ key goes in apikey alone');
});

await test('no key set: the page as given and nothing written', async () => {
  const { out, page, calls } = await run(UA.chatgptUser, { env: {} });
  assert.equal(out, page);
  assert.equal(calls.length, 0);
});

await test('Supabase down or refusing: the page is still returned and nothing throws', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const thrown = await run(UA.chatgptUser, { fetchImpl: () => Promise.reject(new Error('connection refused')) });
    assert.equal(thrown.out, thrown.page);
    const refused = await run(UA.oaiSearch, { fetchImpl: () => new Response('nope', { status: 401 }) });
    assert.equal(refused.out, refused.page);
  } finally {
    console.warn = warn;
  }
});

// _routes.json: Cloudflare's wildcard matches any number of path segments,
// and exclude wins over include.
const routes = JSON.parse(readFileSync(fileURLToPath(new URL('../public/_routes.json', import.meta.url)), 'utf8'));
const toRegex = (rule) => new RegExp(`^${rule.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
const include = routes.include.map(toRegex);
const exclude = routes.exclude.map(toRegex);
const runsFunction = (path) => include.some((r) => r.test(path)) && !exclude.some((r) => r.test(path));

await test('_routes.json is inside Cloudflare limits', () => {
  assert.equal(routes.version, 1);
  assert.ok(routes.include.length >= 1, 'at least one include rule');
  const rules = [...routes.include, ...routes.exclude];
  assert.ok(rules.length <= 100, `${rules.length} rules; Cloudflare allows 100`);
  for (const rule of rules) {
    assert.ok(rule.startsWith('/'), `${rule} must start with /`);
    assert.ok(rule.length <= 100, `${rule} is over 100 characters`);
  }
});

await test('_routes.json keeps the .well-known key directory on its Function', () => {
  // A hand-written _routes.json replaces the one Cloudflare generates from
  // functions/. Leaving this path out would stop GovHubBot's key directory.
  assert.ok(runsFunction('/.well-known/http-message-signatures-directory'));
});

await test('_routes.json sends HTML pages through the middleware', () => {
  for (const path of [
    '/', '/pricing/', '/bids/', '/bids/janitorial/florida/', '/bids/texas/some-bid-123/',
    '/insights/', '/insights/naics/541512/', '/blog/', '/blog/some-post/', '/vs/', '/vs/govspend/',
    '/alternatives/govwin/', '/solutions/ai-proposal-generator/', '/for/small-business/', '/faq/',
    '/pricing', '/no-such-page/',
  ]) {
    assert.ok(runsFunction(path), `${path} should run the middleware`);
  }
});

await test('_routes.json keeps static files away from Functions', () => {
  for (const path of [
    '/_astro/index.abc123.css', '/_astro/hoisted.abc.js', '/_astro/figtree.woff2', '/brand/logo.svg',
    '/forms/sf330-rev-2021-07.pdf', '/favicon.svg', '/robots.txt', '/llms.txt',
    '/sitemap-index.xml', '/sitemap-bids-0.xml', '/bids/new.xml', '/bids/posted.json',
    '/data/bid-paths.json', '/data/open-bids/texas.json', '/insights/reports/rss.xml', '/embed/chart-1/',
    '/ee8d6b02d6564ed095a46c902816d279.txt',
  ]) {
    assert.ok(!runsFunction(path), `${path} should not run a Function`);
  }
});

if (failures) {
  console.error(`\n${failures} failed`);
  process.exit(1);
}
console.log('\nai-bots selftest: all passed');
