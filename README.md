# govhub-marketing

The marketing site for GovHub — an AI proposal writing platform for government
contractors. Built with [Astro](https://astro.build/).

## Deployment

Production is **Cloudflare Pages**, serving `www.govhub.online`.

- Build command: `npm run build` → static output in `./dist`
- Cloudflare Pages config: `wrangler.jsonc` (`pages_build_output_dir: "./dist"`)
- Canonical host: set in `astro.config.mjs` (`site`) — drives canonical URLs,
  Open Graph URLs, and the sitemap
- Redirects: `public/_redirects` (apex `govhub.online` → `www`, plus legacy
  slug aliases)

The apex domain (`govhub.online`) and `www` are both bound to the Pages project
so the apex → www redirect resolves.

## AI crawler activity

Cloudflare's dashboard reports which AI crawlers fetch the site and how often:
**AI Crawl Control** (govhub.online zone > AI Crawl Control), with per-crawler
requests, top paths and status codes. Nothing in this repo is involved.

Until 2026-12-12 a Pages Function (`functions/_middleware.js`) ran on every
HTML page and wrote AI assistant fetches to the app database (`ai_bot_hits`,
`ai_bot_daily_counts`; strata-parse
`supabase/migrations/20261207180000_ai_bot_hits.sql`). It was removed because
it put a Function in front of every page: about 70 ms slower at the median, and
5 to 8% of pages over a second in the Ahrefs crawl of 2026-12-11, against none
before. The tables keep the rows written from 2026-12-07 to 2026-12-12. The
`SUPABASE_SERVICE_ROLE_KEY` secret in the Pages dashboard is no longer read and
can be deleted.

`public/_routes.json` now sends only `/.well-known/*` to a Function, for
GovHubBot's key directory (`/.well-known/http-message-signatures-directory`).
Every page and file is a static asset. A hand-written `_routes.json` replaces
the one Cloudflare would generate, so it must keep that path;
`npm run routes:selftest` checks it, the 100-rule limit, and that no page runs
a Function.

Also set **Settings > Runtime > Fail open**, so that if the Workers request
allowance were ever used up, pages keep being served as static files instead
of an error page.

Queries for the weekly review are in the playbook, "Weekly review". Bot names
are stored as written above (`ChatGPT-User`, not `chatgpt-user`); `host` tells
production (`www.govhub.online`) from preview deployments and the bare apex.

## Local development

```bash
npm install
npm run dev      # local dev server
npm run build    # production build to ./dist
npm run preview  # preview the production build
npm run check    # astro check (type checking)
npm run guard    # fail if unresolved {{STAT}}/{{VERIFY}} tokens ship to dist
npm run verify   # check + build + guard
```

## Automation

Two scheduled pipelines run every Monday:

- **`weekly-insights`** (09:00 UTC) refreshes the federal contracting data
  behind `/insights/` from USAspending and commits it.
- **`weekly-content`** (13:00 UTC) picks a blog topic from Search Console
  striking-distance queries, writes the post and the LinkedIn copy, and opens a
  PR for review. See [docs/weekly-content.md](docs/weekly-content.md) for setup
  and the LinkedIn provider options.

## Outreach

Two cold-email programmes, both built against the Instantly API and both
created paused with no leads until a human starts them.

- **[docs/instantly-wave1.md](docs/instantly-wave1.md)** three campaigns to
  federal contractors, segmented by bidding history.
- **[docs/instantly-influencer-outreach.md](docs/instantly-influencer-outreach.md)**
  six campaigns to the GovCon influencer, media and partner ecosystem:
  creators, podcasts, publications, proposal consultants, APEX advisors and
  associations. The goal is conversations and content, not subscriptions.

```bash
npm run influencers            # what is in the list and what is held back
npm run influencers:check      # assert the lead export guarantees hold
npm run influencers:export     # per-campaign CSVs for Instantly import
npm run influencers:campaigns  # guardrail the sequence copy, no API calls
```

## MCP setup (Cloudflare)

This repo ships an `.mcp.json` that registers five Cloudflare MCP servers
(`cloudflare-api`, `cloudflare-docs`, `cloudflare-bindings`,
`cloudflare-builds`, `cloudflare-observability`). They use OAuth, so each
teammate authorizes them once on their machine.

1. Open the repo in Claude Code so it picks up `.mcp.json`.
2. Trust the folder when prompted (this also installs the Cloudflare Skills
   plugin from the marketplace entry).
3. Run `/mcp` — the five `cloudflare-*` servers appear as "needs auth."
4. Select each one and choose **Authenticate**. A browser tab opens for the
   Cloudflare OAuth handshake. Repeat per server — they share a login, but
   each gets its own token.

On Claude Code for the web the flow is the same: `/mcp` surfaces the auth
prompt and the OAuth handshake happens in your current browser tab.
