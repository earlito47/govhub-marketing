// AI assistant bot fetch logging (ChatGPT visibility playbook, Phase 1A:
// docs/chatgpt-visibility-playbook.md).
//
// Runs in front of every HTML page (public/_routes.json keeps it off static
// files). The page is fetched first and returned exactly as it came; only
// then, if the User-Agent names an AI assistant, a row is written to the app's
// Supabase project inside waitUntil, after the response has gone out. A
// logging failure is swallowed: it can never change or break a page.
//
//   Live assistants and search indexes: one row per fetch in ai_bot_hits.
//     ChatGPT-User     ChatGPT reading the page now to answer a person
//     OAI-SearchBot    ChatGPT's search index crawling the page
//     Perplexity-User, Claude-User   the same live fetch, other assistants
//   Bulk training crawlers: a count per UTC day in ai_bot_daily_counts.
//     GPTBot, ClaudeBot, PerplexityBot
//
// A User-Agent can be faked; rows are what the request said it was.
// Tables: strata-parse supabase/migrations/20261207180000_ai_bot_hits.sql.
//
// Environment (README, "AI bot fetch logging"):
//   SUPABASE_URL               wrangler.jsonc vars
//   SUPABASE_SERVICE_ROLE_KEY  an encrypted secret in the Pages dashboard,
//                              Production and Preview. Without it nothing is
//                              written and pages are served as normal.

/** [substring of the lower-cased User-Agent, name stored, what to do] */
const BOTS = [
  ['chatgpt-user', 'ChatGPT-User', 'hit'],
  ['oai-searchbot', 'OAI-SearchBot', 'hit'],
  ['perplexity-user', 'Perplexity-User', 'hit'],
  ['claude-user', 'Claude-User', 'hit'],
  ['gptbot', 'GPTBot', 'count'],
  ['claudebot', 'ClaudeBot', 'count'],
  ['perplexitybot', 'PerplexityBot', 'count'],
];

/** Longest text kept per field, so a faked request cannot write a huge row. */
const MAX_FIELD = 2000;

/** Give up on Supabase after this long; the page went out long before. */
const WRITE_TIMEOUT_MS = 5000;

/**
 * Which AI bot a User-Agent names, if any.
 * @param {string | null | undefined} userAgent
 * @returns {{ name: string, kind: 'hit' | 'count' } | null}
 */
export function matchBot(userAgent) {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  for (const [needle, name, kind] of BOTS) {
    if (ua.includes(needle)) return { name, kind };
  }
  return null;
}

const clip = (value) => (value ? String(value).slice(0, MAX_FIELD) : null);

/**
 * The ai_bot_hits row for one fetch.
 * @param {Request} request
 * @param {string} bot
 * @param {number} status
 */
export function hitRow(request, bot, status) {
  const url = new URL(request.url);
  return {
    bot,
    path: clip(url.pathname),
    query: clip(url.search.slice(1)),
    status,
    country: request.cf?.country ?? null,
    referer: clip(request.headers.get('referer')),
    host: clip(url.host),
  };
}

async function record(env, request, bot, status) {
  const base = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return;
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };
  // A legacy service_role key is a JWT and also goes in Authorization; a new
  // sb_secret_ key goes in apikey alone.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

  const [endpoint, body] =
    bot.kind === 'hit'
      ? ['/rest/v1/ai_bot_hits', hitRow(request, bot.name, status)]
      : ['/rest/v1/rpc/increment_ai_bot_daily_count', { p_bot: bot.name }];
  const res = await fetch(`${base.replace(/\/+$/, '')}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  if (!res.ok) console.warn(`[ai-bots] ${bot.name} ${endpoint}: HTTP ${res.status}`);
}

export async function onRequest(context) {
  const response = await context.next();
  try {
    const bot = matchBot(context.request.headers.get('user-agent'));
    if (bot) {
      context.waitUntil(
        record(context.env, context.request, bot, response.status).catch((err) => {
          console.warn(`[ai-bots] ${bot.name}: ${err?.message ?? err}`);
        }),
      );
    }
  } catch {
    // Never let logging touch the page.
  }
  return response;
}
