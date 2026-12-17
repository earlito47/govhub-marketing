# SEO strategy week 2: public bid pages and hubs

The first two page templates from the Q4 2026 SEO strategy: one public page
per bid, and category by state hubs. Built 2026-10-31. The strategy's rule is
that nothing else starts until these are indexed, and that if they are not
indexed by Dec 1 the fix is technical (crawl, sitemap, internal links), not
more pages.

## What is published (owner's decision, 2026-10-31)

| Source | On public pages | Open now |
|---|---|---|
| Federal (SAM.gov) | Facts, GovHub summary, link to the notice | 5,927 |
| State and local portals | Facts, GovHub summary, link to the notice. Never the source's description text | 4,599 |
| CivicPlus city sites | Nothing. Their terms limit us to listing in the app and linking out | 0 |

Counts are open bids with a GovHub summary, and only those get a page: a page
with no text of our own is the thin templated kind the strategy says not to
index. About 2,000 more state and local bids are waiting on a summary
(enrichment queued) and get a page once they have one. Closed bids add about
1,800 pages (below).

## Pages

| Path | What | Count (2026-10-31) |
|---|---|---|
| `/bids/` | Every place and category, the next 20 deadlines | 1 |
| `/bids/{state}/`, `/bids/federal/` | Open bids in a state (federal bids with that place of performance included), or federal bids with none | 54 |
| `/bids/{category}/` | A category nationwide | 29 |
| `/bids/{category}/{state}/` | A category in a state, generated only with 5+ open bids | 240 |
| `/bids/{state or federal}/{slug}/` | One bid, open or closed within 90 days | 12,313 |

Bid pages open with GovHub's summary and the deadline in the bid's own time
zone, a free-trial button and a demo button, then the public facts (agency,
level, location, notice type, solicitation number, due date), the free-trial
gate (below), links to its category hubs, six similar open bids and a sign-up
band with a demo button. Hubs open
with the count, agency count and next deadline, list up to 200 open bids
soonest-first, then cross-link categories and states and list up to 10
recently closed bids.

## Which bid pages are indexed (2026-11-01)

Every bid keeps its page, but weak ones carry `noindex,follow` and are left out
of the sitemap (and so out of IndexNow), because Google's scaled-content policy
targets many templated pages with little original text. The rule lives in
`src/lib/bids/load.ts` (`NoindexReason`, `markIndexable`):

| Held out of search | Why | Pages (2026-11-01) |
|---|---|---|
| `dla-parts` | Defense Logistics Agency parts buys: thousands of near-identical small purchases nobody searches for by name | 3,331 |
| `shared-title` | Another bid has the same title, so the pages compete | 913 |
| `short-summary` | GovHub's summary is under 15 words | 1,312 |
| `similar-summary` (since 2026-12-17) | Another open bid from the same agency reads the same in other words: the same title (numbers aside) with half the summary's phrases shared, or three quarters shared with a close title (`nearDuplicate` in `src/lib/bids/text.ts`). Catches what `same-summary` (word for word) missed | about 266 |
| `closed` (since 2026-12-17) | The deadline has passed. Added after Google stopped showing the site on 2026-12-16 (no manual action, pages still indexed) while about half the bid pages in the sitemap were closed bids | about 18,000 |

That leaves 8,444 indexable bid pages plus the hubs. Every bid `<title>` is
unique: when two would match, the tag adds the agency and solicitation number
("Circuit Card Assemb, Navy (N0010426QYAJS) | Federal bid"). The sitemap filter
in `astro.config.mjs` skips any built page whose HTML carries a noindex tag, so
the sitemap cannot drift from the pages. To index more, loosen a rule once
Search Console shows the indexed set holding up.

## Every bid page is linked (2026-11-04)

Hubs list their first 200 open bids, so in a big place every later bid had no
internal link at all: an Ahrefs site audit on 2026-11-03 flagged 313 orphans in
the 10% of the site it crawled, and our own link graph found 2,099 indexable
bid pages with no inbound link and 2,377 with one.

- **Place hubs continue** on `/bids/{place}/page/{n}/` (52 pages on
  2026-11-04; federal has 25). Each lists the next 200 of that place's bids:
  open by deadline, then closed most recent first. Every page of a set links
  every other, so any bid is two clicks from its hub. They are indexable and in
  the sitemap.
- **Neighbours.** Each bid page links the two bids before and after it in its
  place's list ("Other Texas bids around this deadline").
- **Places too small for a hub** (fewer than 5 open bids) have their bids
  listed on `/bids/` under "Places with only a few bids".
- **`npm run check:links`** (part of `npm run verify`) fails the build if any
  sitemap page has no inbound link or cannot be reached from the homepage, or
  if any page links to govhub.com, to a `_redirects` rule, to a page that is
  not built, or to a `#fragment` that is not on the target page.

Result on 2026-11-04: 0 orphans, 0 unreachable, 14 sitemap pages with exactly
one inbound link (two-page sets' page 2, and one territory bid).

**Categories** (`src/lib/bids/categories.ts`) come from the strategy's keyword
clusters and the segments signing up: the bid's primary NAICS code (published,
or the model's top guess) plus keywords in the title. E-Rate requests are
always telecom. `npm run bids:selftest` pins the rules.

## The free-trial gate (owner's call, 2026-10-31; set-aside and NAICS made public 2026-11-01)

Signed-out visitors get what a search result needs, and the rest fades into a
trial card, the way Reddit and Instagram treat people without an account.

| Public on the page | Behind the trial |
|---|---|
| GovHub's summary, agency, level, location, notice type, solicitation number, set-aside, NAICS code, due date | Full description from the agency, the documents (with their count), estimated value, posted date, the title as posted |

Set-aside and NAICS moved out of the gate on 2026-11-01: they decide whether a
contractor can bid at all, and they are what makes one bid page different from
the next in search. Federal NAICS codes are the agency's (503 of 530 sampled);
state and local codes are GovHub's match from the notice (0 of 470 sampled were
published), so those pages label the code "GovHub's match" and show only the
top one. Codes with an Insights page link to `/insights/naics/{code}/`.

- **The gated values are not in the HTML.** The blurred rows are placeholders
  listing only what this bid really has ("4 documents"), so the gate never
  promises something the app will not show, and nothing is shown to Google
  that is hidden from people. `public_bid_listings()` returns only whether a
  description exists and how many documents there are, never their content.
- **The gate is part of the page,** not an overlay on load. Google penalizes
  pop-ups that cover the content of a mobile page a searcher lands on.
- **Every button lands on the bid.** "Start free trial to see full details" and
  "Fill out this bid's forms with GovHub" go to
  `app.govhub.online/signup?gh_cta=<button>&next=/v2/opportunities?id=<bid>`.
  strata-parse `src/lib/return-to.ts` keeps `next` through email verification
  and onboarding, so the new user opens on the bid with its full details and the
  "Analyze this RFP" button. A closed bid's buttons go to the feed instead,
  because the app shows open bids only. `gh_cta` (bid_top, bid_gate, bid_forms,
  bid_band, bids_hub, bids_index) says which button converted without touching
  campaign attribution.
- **"Book a demo"** is on every bid page (top and gate) and every hub. Any link
  to Calendly now opens the popup in place with the visitor's UTMs, and fires
  `demo_click` with its button as `cta`; `demo_scheduled` carries the same `cta`.
- **The source is never a call to action.** It is a plain "Source:" link in the
  last line of the page.

**Closed bids** stay up for 90 days after the nightly archive marks them: a
closed banner, similar open bids, and trial buttons that point at the open
feed. A small script flips
Open to Closed as soon as the deadline passes between builds. After 90 days the
page is gone at the next build.

## How the data gets here

```
strata-parse: public_bid_listings()   security definer, granted to anon,
              (migration 20261031120000)  public columns only, 1000 rows a call
        │
        ▼  read at build time with the publishable key (src/config.ts)
govhub-marketing: src/lib/bids/load.ts  → pages under src/pages/bids/
```

- **Freshness:** bids refresh whenever the site builds. Today that is every
  push to `main`, which the daily vendor-publish run and the Monday Insights run
  already make daily. Hub pages say "checked {build date}", never more.
- **Fail closed:** a fetch error, or fewer than 1,000 rows, fails the build, and
  Cloudflare keeps the last good deploy live. Every build (Cloudflare,
  `verify` CI, IndexNow, the weekly-content gate) now reads the database.
- **Offline:** `BIDS_SNAPSHOT=<file.json> npm run build` builds from a file in
  the function's row shape instead.
- **Order to ship:** strata-parse first (the migration and the `?next=`
  support), then this branch. Until the migration is live every build here fails
  with "public_bid_listings HTTP 404"; until the app change is live, trial
  buttons still work but land on the dashboard instead of the bid.

**Size and the page cap:** eligible bids grew from 12,313 to 15,102 overnight
on 2026-10-31 as sources were added. Cloudflare Pages allows 20,000 files per
deploy on the free plan, and a deploy over the limit fails outright, so
`MAX_BID_PAGES` in `src/lib/bids/load.ts` caps bid pages at 14,000: every open
bid first, then the most recently closed. On 2026-10-31 that is 12,900 open plus
1,100 closed, 16,194 files in all (about 3,800 to spare), built in about 105
seconds. When open bids alone approach the cap, the options are a paid
Cloudflare plan with a higher file limit, or dropping bids with no due date
first.

**IndexNow** now submits in batches of 10,000 (its per-request limit). It still
resubmits every sitemap URL on each push; submitting only new or changed URLs is
a later improvement.

## Checks after it ships

1. Search Console: Sitemaps should show about 9,400 discovered URLs within a
   few days (8,444 bid pages plus hubs and the rest of the site), then Pages → "Indexed" climbing for `/bids/`. If they sit at
   "Discovered, currently not indexed", the fix is more internal links, not
   more pages. Paths in today: the header nav ("Bids") and footer on every page,
   the 51 Insights state pages (to their state's bids) and the Insights NAICS
   pages (to the matching category), plus the hubs themselves.
2. GSC query report filtered to page contains `/bids/`: first impressions.
3. PostHog: `landing_view` with `page_path` starting `/bids/`, and
   `signup_completed` with a first-touch landing page under `/bids/`.
4. The funnel the gate is for: app `$pageview` on `/signup` whose URL carries
   `gh_cta=bid_*` (trial clicks from bid pages, by button), `demo_click` with a
   `bid_*` or `bids_*` `cta`, and new users who reach
   `/v2/opportunities?id=` straight after onboarding.
5. The baseline for these folders is zero (see
   [seo-baseline-2026-10.md](seo-baseline-2026-10.md)), so anything here is new.
