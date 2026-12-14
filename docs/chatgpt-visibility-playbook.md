# AI Search Engine Optimization: ChatGPT

## Baseline as of Dec 7, 2026

ChatGPT sends about 9 sessions a day, almost all to /bids/ pages, and about 6% of those visitors sign up. Source: PostHog project 481080, last 90 days, sessions where the entry referring domain or utm_source contains chatgpt.

| Month | ChatGPT sessions |
|---|---|
| Sep 2026 | 13 |
| Oct 2026 | 15 |
| Nov 2026 | 273 |
| Dec 1 to 7, 2026 | 60 |

The November jump lines up with the public bid pages launch.

| Measure (90 days) | Value |
|---|---|
| Visitors from ChatGPT | about 274 |
| Clicked a signup CTA | 22 |
| Completed signup (signup_completed) | 16 |
| Clicked demo (demo_click) | 7 |
| Scheduled demo (demo_scheduled) | 1 |

Checked on Dec 7, 2026, when the PostHog dashboard was built (Phase 1B), for Sep 8 to Dec 7. Counted by person:

- 266 visitors from ChatGPT, 263 of them with a landing_view
- 21 clicked a signup CTA
- 16 completed signup
- 7 clicked demo, 9 clicks in all
- 1 demo scheduled

The 22 who clicked a signup CTA in the table above are PostHog device IDs, and one person used two. The September session count of 13 includes Sep 7. signup_cta_click only started firing on Nov 16, 2026, and signup_form_started on Nov 11, 2026, so neither covers the full 90 days.

Top landing pages from ChatGPT:

- Category and state hubs: /bids/janitorial/florida/, /bids/janitorial/massachusetts/, /bids/janitorial/north-carolina/, /bids/staffing/, /bids/it-services/florida/, /bids/construction/, /bids/accounting/
- Individual solicitations, mostly E-rate school district bids in Pennsylvania, Arizona, Texas, Kansas and Ohio
- Almost nothing lands on the blog, pricing or comparison pages

What this means: ChatGPT uses GovHub as a source of live bid data. It is not yet recommending GovHub as a bid site or as proposal software.

Already in place:

- robots.txt allows GPTBot, and OAI-SearchBot and ChatGPT-User are allowed through the wildcard group
- llms.txt is live
- Ahrefs Brand Radar report "GovHub ChatGPT visibility" (report ID 01a25180-9971-7ba3-baea-070682a07e2f), 30 prompts, ChatGPT, US, weekly

Not in place: any record of which pages ChatGPT's bots fetch. Ahrefs Bot Analytics returns no data for the project.

## Phase 1: Measurement

Phase 1 records every page ChatGPT's bots fetch, which is the closest available proxy for what people ask. ChatGPT never passes the user's question to the site, so page fetches and landing pages are the evidence.

| Piece | Status | Where it lives |
|---|---|---|
| Brand Radar report, 30 prompts | Done Dec 7, 2026 | Ahrefs |
| AI bot fetch logging | Live Dec 7, 2026 | Cloudflare Pages Function + Supabase (README, "AI bot fetch logging") |
| ChatGPT traffic dashboard | Done Dec 7, 2026 | PostHog dashboard 2470806 |

### 1A. AI bot fetch logging

> **Replaced on 2026-12-12 by Cloudflare AI Crawl Control** (govhub.online zone > AI Crawl Control: requests per AI crawler, most-requested paths, status codes). The middleware below ran a Pages Function in front of every HTML page; that made pages about 70 ms slower at the median and pushed 5 to 8% of them over a second in the Ahrefs crawl of 2026-12-11. It is removed (README, "AI crawler activity"); the `ai_bot_hits` and `ai_bot_daily_counts` tables keep the rows from 2026-12-07 to 2026-12-12. The original plan is kept below for the record.

What the bots are:

| User agent contains | What it means | Log it |
|---|---|---|
| ChatGPT-User | ChatGPT is reading the page right now to answer a person | Yes, most important |
| OAI-SearchBot | ChatGPT's search index is crawling the page | Yes |
| Perplexity-User, Claude-User | Same live-fetch behavior for other assistants | Yes |
| GPTBot, ClaudeBot, PerplexityBot | Training and bulk crawlers, high volume, low signal | Count only, do not store each hit |

Design decisions already made:

- Store hits in a Supabase table named ai_bot_hits, not in PostHog, so bot traffic never mixes with human analytics.
- Log asynchronously with waitUntil so page speed does not change.
- Scope the function to HTML page routes only. Cloudflare Pages Functions count against the Workers request quota, so static assets must be excluded with _routes.json.
- A user agent can be faked. Accept that for now. Verifying against OpenAI's published IP ranges is a later improvement, not part of this build.

Prompt for Claude Code:

```text
Read docs/chatgpt-visibility-playbook.md, section "Phase 1: Measurement", before doing anything.

Task: log AI assistant bot fetches on the GovHub marketing site (Cloudflare Pages).

Step 1, inspect and report. Do not change files yet.
- Find how the site is built and deployed: framework, output directory, whether a functions/ directory or _routes.json already exists, and whether a Worker already sits in front of the Pages site.
- Find how the site currently reaches Supabase, if at all, and which environment variables exist.
- Tell me your plan and any choices I need to make.

Step 2, after I approve the plan, build:
1. A Supabase migration creating table ai_bot_hits with columns: id (bigint identity primary key), hit_at (timestamptz default now()), bot (text), path (text), query (text null), status (int null), country (text null), referer (text null). Add an index on (bot, hit_at) and on (path). Enable RLS with no public policies so only the service role can write and read.
2. A table ai_bot_daily_counts (day date, bot text, hits int, primary key (day, bot)) for the high-volume crawlers.
3. A Pages Function middleware that:
   - matches the User-Agent, case-insensitive, against: ChatGPT-User, OAI-SearchBot, Perplexity-User, Claude-User (store each hit in ai_bot_hits) and GPTBot, ClaudeBot, PerplexityBot (increment ai_bot_daily_counts only)
   - calls next() first and never blocks or alters the response
   - writes the row inside context.waitUntil, wrapped in try/catch, so a logging failure can never break a page
   - reads the Supabase URL and service role key from environment variables, never from source
4. A _routes.json that limits the function to HTML page routes (/bids/*, /insights/*, /blog/*, /pricing/, /, and any compare pages) and excludes static assets.
5. A short README section listing the environment variables I must add in the Cloudflare Pages dashboard, with exact names.

Constraints:
- I have no local terminal. Open a pull request. Do not ask me to run commands.
- No new paid services.
- Do not touch the trial wall, page content, or robots.txt.

Step 3, verify: tell me the exact curl command you ran against the preview deployment with a ChatGPT-User user agent, and show the resulting row.
```

Done when:

- A request with a ChatGPT-User user agent to a preview URL creates one row in ai_bot_hits
- A normal browser request creates no row
- Page response time is unchanged
- After 48 hours in production, the table has real rows

Status: live in production on Dec 7, 2026. On the preview deployment:

- A ChatGPT-User request wrote one row.
- A browser request and a static file request wrote none.
- Response time did not change.

Real rows started arriving within minutes of the production deploy. The 48-hour check is still open.

### 1B. PostHog dashboard

Prompt for Claude Code (or ask Claude in chat, which has PostHog access):

```text
In PostHog project 481080, create a dashboard named "ChatGPT traffic" with these insights. Define a ChatGPT session as: entry referring domain contains "chatgpt" or "openai", or entry utm_source contains "chatgpt". Exclude internal test users.
1. Weekly ChatGPT sessions, last 6 months.
2. Top 50 entry pathnames for ChatGPT sessions, last 30 days, with sessions and unique visitors.
3. Funnel for ChatGPT sessions: landing_view, signup_cta_click, signup_form_started, signup_completed.
4. Weekly count of demo_click and demo_scheduled for ChatGPT sessions.
5. The same weekly sessions chart for Perplexity, Gemini, Claude and Copilot referrers, as one chart with a line each.
Confirm each event name exists before using it.
```

Done when: the dashboard matches the baseline numbers in this doc for the same date range.

Built on Dec 7, 2026: [ChatGPT traffic](https://us.posthog.com/project/481080/dashboard/2470806). All insights exclude internal test users.

| Insight | Notes |
|---|---|
| ChatGPT sessions per week | Last 6 months. October and November match the baseline exactly. |
| Top ChatGPT landing pages, last 30 days | Top 50 entry pages, with sessions and unique visitors |
| ChatGPT signup funnel | Last 90 days. signup_cta_click and signup_form_started are optional steps, because they began firing on Nov 16 and Nov 11. With every step required, the funnel showed 9 signups instead of 16. |
| ChatGPT demo clicks and demos scheduled per week | Last 6 months, event counts |
| Other AI assistant sessions per week | Last 6 months. Perplexity, Gemini, Claude and Copilot, by entry referring domain or entry utm_source. |

Against the baseline for Sep 8 to Dec 7, the dashboard shows:

- 16 signups, 7 people who clicked demo and 1 demo scheduled, the same as the baseline
- 21 people who clicked a signup CTA, against 22 device IDs in the baseline

What the dashboard does not count:

- Copilot inside Bing. Bing hides the referring page, so those visits look like Bing search. The Copilot line counts only copilot.microsoft.com and utm_source=copilot, so it undercounts.
- utm_source=openai. 9 sessions from Nov 23 to Dec 1 carry utm_source=openai with no ChatGPT referrer, and the definition above does not count them. Adding them would move the numbers away from the baseline.

### 1C. Brand Radar

Nothing to build. The first weekly run lands the week of Dec 14, 2026. Prompt tags are bid-search-by-state (12), bid-search-specific (5), bid-site-discovery (8) and proposal-software (5).

Open question: whether weekly custom prompts count against a Brand Radar quota on the current Ahrefs plan. Check in Ahrefs billing.

## Phase 2: Strengthen the category and state hubs

Phase 2 makes every hub page answer the question a person would ask ChatGPT, in plain text, in the first screen. These pages already earn most ChatGPT visits, so improving them compounds an existing win.

Why these two changes:

- An AirOps study of 16,851 queries found pages whose headings closely match the query were cited 41% of the time, against 29% for weak matches (source).
- Ahrefs recommends putting first-party facts in plain text on the brand's own site, and found ChatGPT citations shifting toward original sources and away from summary sites (source).

What people searching for bids type, from Google Search Console for Nov 8 to Dec 7, 2026 (non-brand queries with at least 3 impressions):

- More than 60 queries follow the shape "[state] [school district, public library, fire district or town] it services request for proposal". Each has 3 to 10 impressions, mostly at positions 3 to 12. South Carolina and Michigan appear most.
- Searchers combine a place, a buyer type and a service. Few write "in", "for" or "near".
- The hubs do not use those words yet. On Dec 7, 2026, /bids/it-services/south-carolina/ had the H1 "IT and software bids in South Carolina", which names no buyer type and does not say RFP.

Spec for each hub page (category, state, and category plus state):

| Element | Requirement | Example for /bids/janitorial/florida/ |
|---|---|---|
| H1 | States the topic in the words a person would search | Open janitorial and cleaning bids in Florida |
| First H2 | The question form, in the words searchers use, including "RFP", directly over the bid table | What janitorial and cleaning RFPs are open in Florida? |
| Facts summary | Plain HTML text directly under the H1, rendered at build time, not by client JavaScript | "42 open janitorial bids in Florida as of Dec 7, 2026. Next deadline: Dec 9. 6 posted in the last 7 days. Sources: 14 state and local agencies." |
| Buyer types | Part of the facts summary: how many of the open bids come from each type of buyer. The type is the jurisdiction each bid's source records, with the agency name splitting colleges and universities from state agencies and libraries from other special districts (src/lib/bids/buyers.ts). Shown only when at least half the open bids get a type. It counts bids, not buyers: one college can post several bids. | "Of the 8 open bids, 4 are from counties, 3 from state agencies, and 1 from a city or town." |
| Soonest deadlines | The bid table under the question H2, soonest deadline first. Its first five rows are the five bids due next, with title, agency and due date, so there is no separate list. | Linked to each bid page |
| Last updated | A real timestamp from the data build | Never a hand-edited date |
| Title tag and meta description | Match the H1 and include the live count | |
| Structured data | ItemList JSON-LD for the listed bids, dateModified on the page | |

Rules:

- Every number comes from the same data the page already lists. No estimates.
- If a hub has zero open bids, say so plainly and link to the parent category and neighboring states. Do not hide the page.
- The facts summary is public. Bid documents and source URLs stay behind the trial wall.
- Buyer types are counted from the hub's open bids, never estimated. A bid whose type the data does not settle is left out of the count, not guessed. On Dec 8, 2026 that was 26% of open state and local bids: mostly Rural Health Care requests from clinics and hospitals, Los Angeles listings, and housing and water authorities.
- Do not build a separate hub for each buyer type until the template has worked on the first 20 hubs.
- Roll out to the 20 hubs with the most ChatGPT and Google entries first, check them, then apply the template to the rest.
- Hubs that show up in Search Console but are not in the top 20 by entries, such as IT services in South Carolina and Michigan, go in the second batch. The two-week comparison needs entries, so a hub without them has no "before" number.

Status: Step 1 was done on Dec 7, 2026 and Step 2 was approved on Dec 8. The first 20 hubs are listed in src/data/bids/phase2-hubs.ts: the hubs with the most sessions that started on them from ChatGPT or Google, Nov 8 to Dec 7, 2026. /bids/landscaping/missouri/ is one of them with under 5 open bids, so it keeps the noindex every hub that small gets.

Prompt for Claude Code:

```text
Read docs/chatgpt-visibility-playbook.md, section "Phase 2: Strengthen the category and state hubs", before doing anything.

Task: update the /bids/ hub page templates (category, state, category plus state) to match the spec table in that section.

Step 1, inspect and report. Do not change files yet.
- Find the template or generator that builds hub pages and the data source it reads.
- Show me the current H1, first H2, title tag and the first 300 characters of body text for /bids/janitorial/florida/, /bids/it-services/ and /bids/it-services/south-carolina/.
- Confirm whether hub content is in the initial HTML or injected by client JavaScript. Fetch the built HTML to prove it.
- List which fields are available per bid (title, agency, due date, posted date, category, state).
- Check whether a buyer type (school district, library, fire district, city or town, county, state agency) can be read reliably from the agency name. For the bids on /bids/it-services/south-carolina/, show each agency name with the type you would give it, and how many you would leave as unknown.
- Tell me your plan.

Step 2, after I approve, build the template changes behind the first 20 hubs listed in the weekly review query output I will paste. Open a pull request with before and after HTML for two pages.

Step 3, after I approve the 20, apply to all hubs.

Constraints: no local terminal on my side, no change to the trial wall, no invented numbers, no hand-edited dates, no new dependencies unless you ask first.
```

Done when:

- curl of a hub URL returns the H1, facts summary and deadline list in raw HTML
- The count on the page equals the number of bids listed
- The Schema Markup Validator (validator.schema.org) reads the ItemList with no errors. Google's Rich Results Test only reports markup that can earn a rich result, and a list of bid pages cannot, so it shows nothing for it.
- Two weeks later, ChatGPT sessions and ChatGPT-User hits on the first 20 hubs are compared against the two weeks before
- For the same two weeks before and after, Search Console impressions and average position for queries that match the regex below are compared as a second check. These queries get almost no clicks, so clicks are not the measure.

To pull the Search Console data, use Search Console itself: Performance, then the Query filter, then Custom (regex). It is free and keeps 16 months of history. The Windsor.ai trial used for the Dec 7 pull only goes back 30 days, so do not pay for a connector to get this. Click a query and open the Pages tab to see which page ranks for it.

Regex for bid searches. The word boundaries keep "bidnet" and "bidprime" out:

```text
(?i)(\brfps?\b|\brfqs?\b|\bbids?\b|solicitation|request for (proposals?|quotes?|qualifications))
```

## Phase 3: Fix the landing experience for ChatGPT visitors

Phase 3 starts with diagnosis, because the cause of the drop-off is not yet known. A ChatGPT visitor arrives expecting the bid ChatGPT just described and meets a trial wall. Of about 274 visitors, 22 clicked a signup CTA and 16 finished.

Those two numbers do not mean that 6 people were lost after clicking. signup_cta_click only started firing on Nov 16, 2026, and 7 of the 16 signups have no recorded CTA click. Of the 21 people who clicked a CTA, 9 finished signup and 12 did not.

### Step 1: diagnose (no code)

Answer these before building anything:

1. On hub pages versus individual bid pages, what share of ChatGPT visitors click a signup CTA? The two page types likely behave differently.
2. In 15 session replays of ChatGPT visitors who left without signing up, where did they stop: before scrolling, at the trial card (bid_trial_card_seen), or in the signup form?
3. Of the 12 who clicked a CTA but did not finish signup, where did the form lose them? Events email_code_failed, signup_failed and email_code_resent each fired 3 to 4 times.
4. Is demo_scheduled tracking correctly? PostHog shows 1 in 90 days, which is lower than the demos actually booked from ChatGPT visitors. If demos book through an external calendar page, the event may not fire.
5. Do sessions that enter on an expired or archived bid convert worse? Bids archive after 60 days, and ChatGPT may keep citing them.
6. Which route to the signup form does not fire signup_cta_click? On Dec 3, 2026, after CTA tracking was live, a ChatGPT visitor started the form and signed up with no CTA click recorded.

### Step 2: pick one change based on the answers

Candidates, in the order I would test them:

| If diagnosis shows | Change to test |
|---|---|
| Visitors leave at the trial card on bid pages | Show more public detail above the wall (scope summary, due date, agency, estimated value if published), then the wall. State exactly what signup unlocks. |
| Visitors arrive on expired bids | Show "This bid closed on [date]" and list 5 open bids in the same category and state, with one signup CTA. |
| Visitors reach the form and fail on the email code | Fix the code step before anything else. This affects every channel. |
| Hub visitors browse but never click | Add an email alert CTA for that exact category and state: "Get new janitorial bids in Florida by email." |
| Demo clicks do not turn into bookings | Fix tracking first, then shorten the path from click to calendar. |

### Step 3: run it as a PostHog experiment

Limit it to ChatGPT sessions, with signup_completed as the primary metric. At 9 sessions a day, a test needs about 4 to 6 weeks to read, so test one large change, not several small ones.

Prompt for Claude Code (diagnosis):

```text
Read docs/chatgpt-visibility-playbook.md, section "Phase 3", before doing anything.

Task: diagnosis only. Do not change product code.
1. In the marketing site repo, find where bid pages decide what is shown above and below the trial wall, and what happens when a bid is expired or archived. Report the current behavior with file references.
2. Find where demo_click and demo_scheduled are fired. Report whether demo_scheduled can fire when booking happens on an external calendar page.
3. Find the signup code flow and list every condition that fires email_code_failed or signup_failed. List every link or button that leads to the signup form, and whether each fires signup_cta_click.
4. Write your findings to docs/chatgpt-landing-diagnosis.md. Recommend one change from the Phase 3 table and explain why. Do not build it until I approve.
```

Questions 1, 2 and 5 are PostHog questions. Question 6 is answered by item 3 of the prompt. Ask Claude in chat, which can query PostHog and review replays directly.

Done when: the diagnosis doc exists, one change is chosen, and the experiment is live with a written end date.

## Phase 4: Third-party mentions

Phase 4 gets GovHub named on the pages ChatGPT already cites for prompts where competitors appear and GovHub does not. It starts only after two weekly Brand Radar runs exist, no earlier than Dec 21, 2026.

Gate: do not start until you can name, from Brand Radar data, at least 5 prompts where a competitor is mentioned and GovHub is not, and the pages cited for each.

### Step 1: build the target list

For the bid-site-discovery and proposal-software prompt tags, pull from Brand Radar:

- Which competitors are mentioned per prompt
- Which domains and pages are cited per prompt
- Which of those pages do not mention GovHub

### Step 2: sort each cited page into a type and act on it

| Page type | Action |
|---|---|
| "Best government bid sites" and "alternatives to" listicles | Email the author with a short, factual pitch: what GovHub covers, free tier, pricing, one differentiator. Offer a trial account. |
| APEX Accelerator, SBDC and chamber resource pages | Ask to be added to the bid sources list. The existing 200-contact list already has APEX contacts. |
| Software directories (G2, Capterra and similar) | Create or complete the GovHub profile. Ask real users for reviews. |
| GovCon newsletters and podcasts | Pitch a data story from GovHub Insights, not the product. |
| Competitor-owned pages | Skip. Publish GovHub's own comparison page for that query instead. |

### Step 3: feed targets into the existing backlink loop

Research Monday, send Tuesday, follow up Friday. No new process.

### Step 4: publish original data others can cite

ChatGPT citations are moving toward original sources. GovHub Insights already produces this: open bid counts by category and state, weekly new-bid totals, expiring contracts. One short monthly data post gives writers a reason to link.

Rules:

- No fake reviews, no planted "unbiased" forum comments, no paying for a mention that is not disclosed as sponsored.
- Paid placement on a real listicle is acceptable only if the page is already cited by ChatGPT for a tracked prompt, and only within the existing $500 to $1,000 monthly budget.
- Every pitch states facts that are true today: bid count, source count, pricing.

Prompt for Claude (chat, not Claude Code, because it needs Ahrefs and Gmail):

```text
Using the Ahrefs Brand Radar report "GovHub ChatGPT visibility" (report ID 01a25180-9971-7ba3-baea-070682a07e2f): for the tags bid-site-discovery and proposal-software, list each prompt, which competitors were mentioned, whether GovHub was mentioned, and the cited pages. Then give me a target list of cited pages that do not mention GovHub, sorted by how many tracked prompts cite them, with the page type from Phase 4 of my playbook and a suggested action. Do not draft or send any email until I pick the targets.
```

Done when: 10 targets are in the outreach tracker with a type and an owner action, and the first batch of pitches has gone out through the Tuesday send.

## Weekly review

The Monday review takes about 20 minutes and answers three questions: is ChatGPT traffic growing, which pages is ChatGPT reading, and which prompts mention GovHub.

| Check | Source | Decision it drives |
|---|---|---|
| ChatGPT sessions and signups, this week against last | PostHog "ChatGPT traffic" dashboard | Whether the last change helped |
| Top 20 pages fetched by ChatGPT-User | Cloudflare AI Crawl Control (ChatGPT-User, most-requested paths) | Which hubs get the Phase 2 template next |
| Pages fetched often but with few human visits | Both, joined by path | ChatGPT reads the page but does not link it or people do not click. Check the facts summary and title. |
| Prompts where GovHub is mentioned, by tag | Ahrefs Brand Radar | Phase 4 targets |
| New categories or states appearing in fetches | Cloudflare AI Crawl Control | Add matching prompts to Brand Radar |

PostHog query: ChatGPT landing pages, last 30 days

```sql
SELECT $entry_pathname AS landing,
       count() AS sessions,
       uniq(distinct_id) AS visitors
FROM sessions
WHERE $start_timestamp > now() - INTERVAL 30 DAY
  AND ($entry_referring_domain ILIKE '%chatgpt%'
       OR $entry_referring_domain ILIKE '%openai%'
       OR $entry_utm_source ILIKE '%chatgpt%')
GROUP BY landing
ORDER BY sessions DESC
LIMIT 50
```

AI crawler fetches by bot and by path: Cloudflare AI Crawl Control (no query needed). The Supabase `ai_bot_hits` table only covers 2026-12-07 to 2026-12-12, when the logging middleware ran.

Monthly: replace the 5 weakest Brand Radar prompts with wording drawn from the categories and states that show up most in Cloudflare AI Crawl Control's ChatGPT-User paths. Keep the total at 30.

Prompt for the weekly review (Claude in chat):

```text
Run my weekly ChatGPT visibility review from the playbook: PostHog ChatGPT sessions and signups this week against last, top 20 ChatGPT-User paths from Cloudflare AI Crawl Control (I will paste them), and Brand Radar mentions by prompt tag for report 01a25180-9971-7ba3-baea-070682a07e2f. Tell me what changed, what it means for the current phase, and one action for this week. Flag anything I am doing that is outside the current phase.
```

## Do not do

These came up in the YouTube transcripts reviewed on Dec 7, 2026. Each one is a distraction from the four phases.

| Idea | Why it is off the list |
|---|---|
| Add an OKF bundle or plugin | Google Cloud published OKF as a format for sharing organizational knowledge with agents and tools. Nothing found shows it earns ChatGPT citations. llms.txt is already live. |
| Buy Arvow or another AI SEO suite | Two of the five videos were pitches for it. The content pipeline, Ahrefs and PostHog already cover tracking and publishing. |
| Seed Reddit threads | Ahrefs measured an 88% drop in ChatGPT's Reddit citations from March to September 2026. Planted comments also risk the brand. |
| Change "last updated" dates without changing content | Dates on GovHub pages come from the data build. Faking freshness undermines the one thing ChatGPT trusts the site for. |
| Paid press-wire blasts | The claims behind them in the PR talk had no sources. |
| Signup question about the ChatGPT prompt | Decided against. Bot fetch logging covers the need. |
| Tracking more engines in Brand Radar | ChatGPT sends about 90% of AI referral sessions. Add Gemini or Perplexity only if their sessions pass 50 a month. The dashboard chart "Other AI assistant sessions per week" shows this. |

## Sources

- Ahrefs: How ChatGPT Does Query Fan-Out, fetched Dec 7, 2026
- AirOps: The Fan-Out Effect, summary read from search results, full report not opened
- Search Engine Journal: Google Cloud Announces the Open Knowledge Format, summary read from search results
- govhub.online/robots.txt and govhub.online/llms.txt, fetched Dec 7, 2026
- PostHog project 481080, queried Dec 7, 2026, and its dashboard "ChatGPT traffic" (2470806), built Dec 7, 2026
- Ahrefs project 10069251 (govhub.online), Brand Radar and Bot Analytics, queried Dec 7, 2026
- Google Search Console for govhub.online, Nov 8 to Dec 7, 2026, non-brand queries with at least 3 impressions, pulled Dec 7, 2026 through Windsor.ai, with the query patterns applied by hand
