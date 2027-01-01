# Signal personalization: measured coverage and whether it is worth running

**Measured 2026-09-22.** Every number here came from a live run against the real
data, not an estimate. Where a number is an extrapolation it says so and gives
the sample it came from.

The question this answers: with 24,000 contacts, how many can actually receive a
personalized email rather than a generic one, and is the machinery worth the
trouble?

---

## 1. The funnel: 24,000 contacts are not 24,000 prospects

| Stage | Count | Lost |
|---|---:|---:|
| Raw contacts in `prospect_pool` | 24,000 | |
| ...with an email address | 20,552 | −3,448 |
| ...deliverable (`mv_result = ok`) | 14,868 | −5,684 |
| ...never contacted in a prior wave | 13,068 | −1,800 |
| ...matching the gate ($50K–5M obligations, ≤2 new awards) | 7,506 | −5,562 |
| ...loaded and unsuppressed in `outreach.companies` | **7,326** | −180 |

**The audience gate was widened on 2026-09-22, from $100K–1M with 1–2 awards to
$50K–5M with at most 2.** The live universe went from 2,385 to 7,326.

The widening was measured before it was made. A2's NAICS coverage is flat
across every obligation band — 57% under $50K, 65% in the old band, 68% above
$10M — so the old gate was never buying personalization quality. What the new
ceiling protects is the *message*: above $5M or more than 2 awards a year,
firms average 1.7 to 3.2 awards and plainly do have capture staff, so "you have
no proposal team" would be addressing someone who is not there.

| Obligation band | Contacts | A2 coverage |
|---|---:|---:|
| under $50K | 1,378 | 57.4% |
| $50K–100K | 726 | 62.7% |
| $100K–1M (old band) | 3,838 | 65.1% |
| $1M–2.5M | 2,031 | 67.6% |
| $2.5M–5M | 1,502 | 66.3% |
| $5M–10M | 1,224 | 66.7% |
| over $10M | 2,369 | 68.2% |

Every coverage figure that follows is against the 7,326 now loaded.

---

## 2. Coverage per angle, measured

| Angle | Signal | Coverage | How measured | External dependency |
|---|---|---:|---|---|
| **A2** Matched RFP | live solicitation in your NAICS closing in 8–21 days | **66.1%** (4,844 / 7,326) | full census, every company against all 83,926 records | **none** — free public CSV, no key, no quota |
| **A4** Competitor won | award ≤45 days old in your NAICS + state | 44.4% standalone (79 / 178) | sample, ±7pp | USASpending API, no key |
| **A1** Recompete | your own contract ending 60–150 days out | 15.6% (28 / 179) | sample, 95% CI 11–22% | USASpending API, no key |
| **A5** Generic | none | remainder | | none |

**A3 (SAM registration expiring) was removed on 2026-09-22.** Both keys fail:

```
SAM_API_KEY      → 401  {"code":"900901","message":"Invalid Credentials"}
SAM_GOV_API_KEY  → 429  {"code":"900804","message":"Message throttled out"}
```

`SAM_GOV_API_KEY` is valid but its daily quota is spent on the user-facing
`company-lookup` feature, which has first claim. The angle sat at 0% coverage
while holding 10 of the 45 daily send slots and two mailboxes open for mail it
could never generate. Its cap and its mailboxes went to A2. Restoring it needs
a third SAM key dedicated to outreach; the code comment in `job_assign` lists
exactly what to put back.

### A2 is the one that carries the system

One streaming pass over SAM's daily Contract Opportunities extract (236 MB,
83,926 records) matched 4,844 of 7,326 companies. No API key, no quota, no
per-company call — the whole universe is covered in a single run.

It is also genuinely personalized rather than nominally so: at the old size,
172 distinct solicitations were cited across 1,577 companies, a mean of 9.2
each. Two companies get the same RFP named only when they are direct
competitors in the same NAICS, where the claim is equally true of both.

**Caveat — A2's stock is a flow, not a reservoir.** At the last reading, 954 of
1,577 eligible companies were keyed to solicitations closing within three days
of leaving the 8-day buffer. The stock is refilled nightly from new postings,
but any single figure is that day's reading, not a balance.

## 3. Projected steady-state mix

The assigner's priority is A1 > A2 > A4 > A5, so what matters per angle is its
*marginal* contribution after the ones above it, not its standalone rate.

**A4 overlaps A2 heavily.** Of the companies A4 finds an award for, 87% also
have a matched RFP, against 51% of the ones it finds nothing for — both angles
key off the same active NAICS, so they reach the same firms. A1 shows no such
correlation (69% of its hits carry an A2 signal against 71% of its misses).

A4's rate *within the A2 remainder* is now measured directly rather than
derived: **165 hits in 436 scanned, 37.8%**. An earlier version of this
document put it at 17.5%, computed from a 2×2 overlap table whose relevant cell
held ten observations; that figure was noise and is withdrawn. (The 436 come
from the first ~120 NAICS+state pairs in id order, and larger pairs are
over-represented, so treat 37.8% as the optimistic end of a 25–40% range.)

| Angle | Standalone rate | Marginal after higher priority | Share |
|---|---:|---:|---:|
| A1 Recompete | 15.6% | 1,143 | 16% |
| A2 Matched RFP | 66.1% | 4,087 | 56% |
| A4 Competitor won | 44.4% | 792 | 11% |
| A5 Generic | — | 1,304 | 18% |
| **Personalized** | | **6,022** | **82%** |

Half of the A2-eligible are coin-flipped into A5 with `holdout = true` — that
is the experiment, and it is why the live A2 share reads lower than 56% until
the test concludes. A preview run over 2,000 companies gave 670 A2 and 609
holdouts, a clean 50/50 of the 1,279 eligible, with **0 gate fallbacks**: every
render passed the truthfulness gate.

---

## 4. Coverage is not the constraint. Sending capacity is.

Daily caps after A3's removal: A1 10, A2 20, A4 10, A5 15 — **55/day**. Against
7,326 companies that is **133 working days, about 6 months**.

A2 alone has ~4,800 companies ready against a cap of 20/day: **240 days of
backlog from one angle**. Total signal coverage exceeds sending capacity by
roughly 100×.

So the question is not "do we have enough coverage". It is "which angle gets
the 55 daily slots", which is exactly what the A2-versus-holdout test measures.
If volume is the goal, the lever is mailbox capacity and sending caps, not
signal supply — and deliverability, not arithmetic, sets that ceiling.

---

## 5. Scanner throughput

| Job | Per run | Full pass at 1 run/day |
|---|---:|---:|
| A2 opportunities | all 7,326 (one streamed pass) | 1 day |
| A4 awards | ~60 API calls / ~377 companies | ~24 days |
| A1 recompetes | ~59 companies | ~124 days |

**A1's cron was weekly**, which at ~59 companies a run is 124 *weeks* for this
universe — the angle would never have reached most of the audience. It is daily
now, which matches its own 10/day send cap: 59 scans at 15.6% yields ~9 signals
a day.

**A4 now only scans companies A2 did not reach.** A signal for an A2-covered
company is one the assigner will never read, since A2 outranks A4. In the run
that proved this out, 4,599 companies were skipped on that basis and 377
scanned. One correction to an earlier claim: this does *not* cut the API call
count much — pairs are keyed NAICS+state and a pair survives if any member is
uncovered, so the pair count only fell from 1,506 to 1,448. What it changes is
that every signal produced is now incremental reach rather than dead weight,
and each call serves 6.3 uncovered companies instead of 3.2 mixed ones.

---

## 6. Recommendation

1. **Run it.** A2 alone justifies the system: 66% coverage, no key, no quota,
   one run, 240 days of backlog against its own send cap.
2. **Do not make the emails more generic.** A5 already *is* the generic arm and
   half the A2-eligible population is routed to it as a controlled holdout.
   Making the personalized angles generic deletes the experiment before it
   returns a result.
3. **A3 is removed.** It needs its own SAM key. Its slots went to A2.
4. **Keep A1 despite the 16%.** It is uncorrelated with A2, so all ~1,143
   companies are reach A2 would not have delivered, and it only has to fill 10
   slots a day.
5. **Keep A4 too.** At 37.8% of the A2 remainder it contributes ~792 companies,
   11% of reach — enough to be worth its ~1,448 API calls. An earlier version
   of this document recommended demoting it to a copy test on the strength of a
   17.5% estimate; that estimate was wrong.
6. **The audience gate is widened** to $50K–5M with ≤2 awards, 2,385 → 7,326.
   Further widening is available (no dollar gate at all reaches 11,993) but
   costs message accuracy: past 2 awards a year the "no proposal staff" premise
   stops being true.

---

## 7. What measuring this turned up

Chasing a 28%-versus-68% contradiction, and then widening the audience, surfaced
nine defects. Not one of them threw an error where anybody would see it.

**Silent data loss**
- **PostgREST `max_rows` truncation, five places.** The opportunities NAICS
  index was built from the first 1,000 of 2,385 companies — the entire
  28%-versus-66% gap. `job_assign` would have reported "nothing unassigned"
  while 1,385 companies sat untouched, the moment 1,000 were assigned.
- **The A1 and A4 scanners never advanced.** Their only memory of "done" was
  "carries a live signal", so a company scanned and found to have nothing came
  back in the next batch forever. At a 15.6% hit rate the cursor moved 16
  companies a run instead of 119 — about 200 nights to walk the universe.
- **`outreach-recompetes` ran weekly**, which is 124 weeks per pass at this
  size.

**Writes that half-succeeded**
- **An unbounded 1,556-id `.in()` delete** — a 57 KB request line — killed the
  worker. Chunking fixed it at 2,385; at 7,326 the chunked version wrote all
  3,972 rows and *then* died returning, half-committing and reporting nothing.
  Both are gone: the write is one set-based RPC.
- **The signal refresh deleted rows an assignment pointed at**, correctly
  rejected by `assignments_signal_id_fkey`.
- **`job_assign` treated every assignment as final**, so a company whose signal
  went stale between assign and push was burned permanently. At 500 assignments
  a day against a 55/day send rate that would have quietly eaten the audience.
- **`?preview=1` deleted rows** before reaching the preview check.

**Wrong in front of the reader**
- **Every first name was in capitals.** 2,383 of 2,385. Every email would have
  opened "Hi PHONG," about "ADVANCED SOLUTIONS LIFE SCIENCES, LLC" — the most
  visible text in the message, reading as an obvious mail merge, in a system
  built to not look like one.
- **A4's plausibility ceiling was a flat $5M**, right for a $100K–1M universe
  and wrong at both ends of a $50K–5M one. It is ten times the reader's own
  obligations now, checked per reader rather than per pair.

All fixed, deployed, and verified by re-running. Two numbers published earlier
in this document were also wrong and have been withdrawn above: A4's marginal
rate (17.5%, from a ten-observation cell; directly measured at 37.8% on 436)
and a claim that restricting A4's scan cuts two thirds of its API calls (it
cuts 4%; what it cuts is wasted output).

---

## 8. Verification log, 2026-09-22

| Check | Result |
|---|---|
| Live universe | 7,326 |
| Suppression leaks vs every contacted lead, case-insensitive | **0** |
| Unsuppressed rows matching a suppressed row by email case | **0** |
| Rows missing uei / naics / state / first_name | **0** |
| A2 census at the new size | 4,844 / 7,326 = 66.1% |
| Opportunities run accounting | 4,844 matched − 872 already assigned = 3,972 written, 3,972 replaced |
| Assign preview over 2,000 | 670 A2 + 609 holdouts, 0 gate fallbacks |
| Name rendering | "Knexus Research LLC", "Madison Avenue Support Services, Inc" |
| Assign run, 300 companies | A1 4, A2 89, A4 18, A5 189, 99 holdouts, 0 gate fallbacks |
| Push dry run | 211 candidates, 29 to outbox, 0 stale / 0 suppressed / 0 incomplete / 0 failed |
| `dry_run` | **false** since 2026-09-22 — the programme is live |
| Campaigns | A1, A2, A4, A5 Active, start 2026-09-23, 09:00-16:00 America/Detroit |
| First push | 49 leads, 0 failed, verified against the live API |
| A2 live arm split | 11 base / 9 speed |

Manual approval was turned off on go-live: the owner chose volume at scale,
and the premise check every A2 row has to pass (a real solicitation whose
NAICS matches this company) is enforced by job_assign's gate rather than by a
human. `outreach-push` also had no cron entry, so leads only entered Instantly
when triggered by hand; it now runs weekday mornings at 06:00 UTC, an hour
after assign and seven hours before the sending window opens.

**A note on one thing that did not go wrong.** The first live push looked, for
about a minute, like it had written 20 A2 leads with every variable blank --
"Hi Abel, undefined posted undefined". All four campaigns were paused and
`dry_run` reverted on the strength of it. The leads were correct; the checker
was reading `custom_variables`, which is the field job_push WRITES, while
Instantly returns them under `payload` on read. Nothing had been sent. The
verification is a committed tool now (`scripts/outreach-tests/verify-live-leads.mjs`
in strata-parse) with that asymmetry documented at the top of it.

---

## 9. Day 1 — 2026-09-23

First live sending day. Window 09:00–16:00 America/Detroit.

| Angle | Contacted | Sent | Bounced | Human replies | Positive |
|---|---:|---:|---:|---:|---:|
| A1 Recompete | 4 | 4 | 0 | 1 | 0 |
| A2 Matched RFP | 20 | 20 | 0 | 0 | 0 |
| A4 Competitor won | 10 | 10 | 0 | 0 | 0 |
| A5 Generic | 15 | 15 | 0 | 0 | 0 |
| **Total** | **49** | **49** | **0** | **1** | **0** |

Rates are over **contacted**, per the week-1 convention. Reply rate 2.0%
(1/49) against wave 1's 2.12% overall and 5.0% for its closest segment — a
difference of one reply either way would move it by two points, so the two are
indistinguishable and neither number means anything yet.

**This is a smoke test, not a result.** It answers three questions: did it
send (yes, 49 for 49), did it bounce (no, 0.00% against a 2% gate and wave 1's
0.64%), and did anything reply at all (yes, once). It cannot say anything
about which angle or which A2 arm works. Detecting a doubling of reply rate
needs roughly 440 contacts per arm — about 45 working days at these caps — and
today put 11 in one A2 arm and 9 in the other.

### The one reply

A1, to a Maryland firm with $576K in obligations whose VA contract ends in
December. The reply was **"No."** — negative, and the person's answer rather
than the company's, which is why `stop_for_company` is false.

Worth separating from wave 1's negatives: this one **did not dispute the
premise**. Wave 1's campaign C drew "NO" from people whose stated premise was
wrong about them, and reply rate there tracked premise accuracy rather than
tone. A terse "No." to an accurate, checkable claim about the reader's own
contract is a different thing — a no to the offer, not a correction.

### Personalization verified in delivered mail

Both A2 arms, read back from the sent feed rather than from the templates:

> **Speed** — "Hi Acksa, DoD posted HR001126S0016 and on paper Defense
> Consulting And Technology LLC clears the bar on NAICS 541715. It closes
> Oct 2. Putting a full response together is usually a week or more of nights
> and weekends… We turn the first draft around in about an hour."

> **Base** — "Hi Clayton, DoD posted W912ER26RA017 and on paper Advantage
> Paving & Excavating Inc clears the bar on NAICS 237310. It closes Oct 5.
> There are a couple of things in it that typically get small firm bids tossed
> before evaluation."

Real solicitation numbers, real NAICS matches, real close dates, correct
casing, signature and opt-out intact, zero unrendered tokens across all 94
live leads.

### Two caps, not one

94 leads exist but 49 were contacted, because `daily_max_leads` gates entry to
each Instantly campaign independently of `job_push`'s own caps, and every
campaign hit its gate exactly. The two are near-balanced, which keeps the queue
flat — but raising volume means raising **both**, and raising `daily_caps`
alone would do nothing.

### Fixed on the day

- **A1 was structurally dead.** `job_assign` and the recompete scanner both
  walk the universe in email order, and assign moves 150/day against the
  scanner's 60 — so the scanner is permanently behind and every hit belongs to
  a company already assigned. On launch morning that was 239 of 239. It found
  20 real recompetes and wrote none. The scanners now skip assigned companies;
  the re-run wrote 14 of 14. A1's four sends today were the last of the old
  stock, and it refills tomorrow.
- **`job_health` could not remember.** pg_net keeps responses ~5.5 hours, so by
  evening every job from the small hours read "NO RESPONSE (overdue)" —
  including five verified 200 at 06:35. Outcomes are now copied into
  `outreach.job_run` by a harvester every ten minutes. This also repairs the
  metrics job's incremental email read, which had fallen back to the epoch for
  the same reason.

---

## 10. Running log

Cumulative, rates over **contacted**. One line a day; anything that needed a
decision gets its own note below the table.

| Day | Date | Contacted | Sent | Bounced | Human replies | Positive |
|---|---|---:|---:|---:|---:|---:|
| 1 | 2026-09-23 | 49 | 49 | 0 | 1 | 0 |
| 2 | 2026-09-24 | 104 | 104 | 0 | 2 | 0 |
| 3 | 2026-09-25 | 155 | 175 | 0 | 2 | **1** |
| 4 | 2026-09-28 | 211 | 386 | 2 | 6 | **2** |
| 5 | 2026-09-29 | 310 | 485 | 5 | 6 | **2** |
| 6 | 2026-09-30 | 495 | 727 | 8 | 7 | **2** |
| 7 | 2026-10-01 | 725 | 980 | 9 | 11 | **4** |
| 8 | 2026-10-02 | 896 | 1,351 | 12 | 15 | **5** |

Per angle at end of day 2 — A1 14, A2 40, A4 20, A5 30. Every campaign hit its
`daily_max_leads` exactly both days, so throughput is cap-bound, not
supply-bound. Bounce rate 0.00% against the 2% gate.

**Reply 2 (day 2, A5, holdout).** A Maryland sole proprietor, to the generic
debrief email: *"No."* It matters which arm this is — the lead is A2-eligible
and was coin-flipped into the holdout, so it belongs to the
A2-versus-generic comparison rather than to true-generic A5. Like reply 1 it
disputes nothing: A5 asks a question rather than asserting anything about the
reader, so there is no premise to be wrong about.

Both replies so far are negative and neither is a correction. Wave 1's pattern
was that reply rate tracked premise accuracy; two "No"s to accurate or
premise-free copy is a different signal from campaign C's "NO"s to wrong ones,
and it is far too early to read either way.

### A2 base vs speed

31 base / 29 speed pushed, 40 contacted so far. Against the ~440 per arm needed
to detect a doubling, that is **about 4%**. Nothing is readable and no
comparison should be attempted yet.

### Open: A1 runway

1.2 days (6 queued + 6 unassigned supply against a cap of 10). Two extra
scanner runs were added at 01:00 and 08:00 UTC and have not fired yet — their
first runs are the morning of the 25th. If A1 is still under two days after
that, the scanner budget is the constraint, not the schedule.


### Day 3 — the first positive reply, and a classifier that was inflating the count

**First positive in the programme**, A2 **speed** arm, to a DoD solicitation:

> *"Thanks for reaching out but not sure what is this all about nor how you
> help. What is your cost to do this reply? Please advise. I have a hectic day
> but I can try to have a call with you if this is of interest."*
> — CEO, a California firm, on SPE4A626U4340

Wave 1 got 0 positives on 471 contacts. This is 1 on 155. **It is one reply and
it settles nothing** about base versus speed: at these counts a single reply
moves an arm's rate by two points. Recorded because it is the first evidence
that any of this copy can produce interest at all, not as a result.

It is also a live question from a named CEO asking about price and offering a
call. Fulfilment was deliberately deferred; this is what that decision now
looks like in practice.

**The classifier was counting a machine as a person.** Three autoresponders
arrived on A2. Two announced themselves in the subject and were caught. The
third came back as `Re: DoD` and read *"I am no longer involved in day-to-day
operations at Lexset. Please reach out to Francis Bitonti."* — a delegation
autoresponder, written by a person once and now sent by a machine to everyone.
One in four A2 replies that day, on the metric the programme is judged on.

Fixed with body-level matching over the sender's own words only (the quoted
original sits below the reply, so matching the whole text classifies our own
copy). The patterns are narrow on purpose: *"not interested"* and *"we already
have a proposal team"* are human decisions and still count as human replies.
Eight real cases now under test, including two rejections that must not be
reclassified.

### Day 3 — the A1 scanner, and two wrong diagnoses

Throughput had collapsed from 40 companies a run to 8. I blamed cold-start
latency, then time of day, and scheduled two extra runs off-peak on the
strength of the second theory. Those runs scanned eight and nine.

Timing the real query across twelve live UEIs settled it: **three of the first
seven hung past thirty seconds** while the other four returned in 160ms, 295ms,
2.2s and 2.3s. It is per-UEI — certain `recipient_search_text` values send the
query down a slow path server-side and never come back.

So the five-second timeout added the day before was right about the ceiling and
wrong about the retry: a hanging UEI cost 5s x 3 attempts plus backoff, and
adding the timeout made throughput **worse**. The tell was in the job's own
output for a full day before I read it — `api_calls` had dropped *below*
companies scanned, which can only mean calls were failing rather than slowing.

Timeouts are no longer retried. Measured after: **50 scanned, 12 signals, 33
api_calls** — 17 of 50 UEIs hung, a 34% rate matching the sample, and above the
original 40.

A1 runway is still only 1.4 days (2 queued + 12 supply against a cap of 10),
but supply is now being produced faster than the cap consumes it, which it was
not before.

### Day 4 — 2026-09-28

The log jumps from Friday to Monday because it should: `outreach-push` runs
`0 6 * * 1-5`, so the weekend sent nothing. Day 4 is the fourth *sending* day.

| Angle | Leads | Contacted | Sent | Bounced | Human replies | Positive |
|---|---:|---:|---:|---:|---:|---:|
| A1 Recompete | 34 | 34 | 57 | 0 | 2 | 0 |
| A2 Matched RFP | 100 | 79 | 157 | 1 | 2 | **1** |
| A4 Competitor won | 46 | 38 | 68 | 0 | 1 | **1** |
| A5 Generic | 75 | 60 | 104 | 1 | 1 | 0 |
| **Total** | **255** | **211** | **386** | **2** | **6** | **2** |

Bounce rate **0.95%** (2 / 211) against the 2% gate. 386 emails on 211 people is
1.83 each: the follow-up steps are now most of the volume, which is where the
second positive came from.

44 of the 255 pushed leads have not been emailed yet — `daily_max_leads` admits
them tomorrow. Contacted, not pushed, is the denominator for every rate here.

**What the six human replies actually say.** Four are a bare "No" — two on A1,
one on A5, one on A2. Two are interested. That is the honest shape of the
result: 1.9% say no in one word, 0.95% ask a question. Three more replies came
from machines and are correctly excluded.

### Day 4 — the second positive, on A4

> *"What solution do you provide?"*
> — Dependable On-Site Scan & Shred, Inc., Georgia

It arrived on a **follow-up step**, not the first email, which is the first
evidence that the sequence past step 1 earns anything. One reply settles
nothing, but A4 now has 1 positive on 38 contacted and A2 has 1 on 79.

Both positives are questions about what we do and what it costs. Fulfilment was
deliberately deferred; two named people are now waiting on an answer.

**The classifier fix holds in production.** The Lexset delegation autoresponder
that was counted as a human reply on day 3 now reads `human_reply: false` in
`outreach.outcomes`, and the two genuine one-word rejections that arrived today
were *not* reclassified — which is the half of that fix that could have gone
wrong quietly.

### Day 4 — A2 was naming the reader instead of their company

`Mcguire Tamara` replied "No" this morning. The email she got said:

> on paper **Mcguire Tamara** clears the bar on NAICS 541620

2.3% of the live universe — **167 of 7,326** — carries the contact's own name in
the company field, usually surname-first. A2's fit line is the only copy in the
whole programme that names the company, so every one of those rows reads as a
mail merge artefact, addressed to the single reader able to recognise it, with
their own name backwards. The pool has plenty of shapes: `Major Amy`,
`Davidson Robert`, `Anderson Cynthia Elizabeth`, `Starr Constance R`.

Nine had been assigned. **Four were already delivered** and cannot be taken
back; one had gone stale; the four still queued were repaired in place before
the 06:00 push.

Fixed by treating a person-named company as an *absent* company name, so the
line falls back to "on paper your team clears the bar on NAICS 541620" — true of
every row, and no template change. The detector is deliberately conservative,
because a false positive throws away real personalization while a false negative
only leaves one odd sentence: any corporate marker wins, so "Knight Aerospace
LLC" stays a company even when the contact is Earl Knight, and both parts of the
person's name must appear, so plain "Mcguire" is left alone — it reads as a firm
the way "Bechtel" does. 21 cases under test, including all nine live rows.

This is the kind of defect the coverage numbers cannot see. A2 counted all nine
as personalized, and by its own definition it was right.

### Day 4 — the opportunities job, and a retry guard that fired for nothing

`outreach-opportunities` streams the whole SAM export in one pass and fails on
memory when it does not fit:

| Date | Primary 03:00 | Retry 03:25 |
|---|---|---|
| 09-23 | 200 | — |
| 09-24 | 200 | — |
| 09-25 | 200 | — |
| 09-26 | **546 WORKER_RESOURCE_LIMIT** | 200 |
| 09-27 | **546** | **546** |
| 09-28 | 200 | — |

**Two of six primary runs failed, and Sunday lost both attempts** — no A2 signal
refresh that day. Sending was unaffected, because the previous day's signals are
still valid until their close dates; the cost of a lost day is staleness, not an
outage. Added `outreach-opportunities-retry2` at `30 4 * * *` with a 120-minute
window, so a day needs three failures to lose its refresh. The real fix is
flushing in batches during the stream rather than holding the pass in memory,
and it is still not done.

**Testing that retry with a 24-hour window exposed a worse bug in the guard
itself.** `retry_job_if_failed` read `net._http_response` directly, and pg_net
drops those rows after about 5.5 hours — exactly the retention trap that made
`job_health` read "NO RESPONSE (overdue)" for every overnight job last week. So
a run that had *succeeded* twenty hours earlier read as "no attempt recorded",
and the guard re-fired: a full 236MB re-stream of the SAM export for nothing.

Fixed with `coalesce(jr.status_code, r.status_code)` so the guard reads the
persisted `job_run` status first and pg_net only as a fallback — migration
`outreach_retry_reads_persisted_status`. Both branches verified: a job that
succeeded inside the window returns null, an unknown job still fires.

The lesson is the same one twice. pg_net's table is a *buffer*, not a record, and
anything that decides something hours later must read the harvested copy.

### Day 4 — runway

| Angle | Queued | Unassigned supply | Daily cap | Days of sending |
|---|---:|---:|---:|---:|
| A1 Recompete | 59 | 11 | 10 | **7.0** |
| A2 Matched RFP | 259 | 4,309 | 20 | 228 |
| A4 Competitor won | 9 | 375 | 10 | 38 |
| A5 Generic | 836 | — | 15 | 56 |

A1 was at 1.4 days on Friday. Not retrying the USASpending timeouts is what
recovered it; the scanner now produces faster than the cap consumes.

A2 arms: **53 base / 47 speed** pushed, against the ~440 per arm needed to detect
a doubling of reply rate. That is **12%**. Still nothing to read.

### Day 4 — still open

- **Wave 1 migration.** ~1,205 never-contacted leads sit suppressed from the
  personalized system, ~460 of which pass the current gate. Three options were
  put up (release them, let wave 1 finish, leave it); releasing was the
  recommendation. No decision yet, so nothing has been touched.
- **Two positive replies** waiting on a fulfilment answer.
- **Batched flushing** in the opportunities job, to stop the memory failures at
  the source rather than adding retries around them.

---

## 11. 2026-09-29 — the scale-up

Four things changed on the same day: capacity, audience, copy, and the job that
feeds A2. Recorded together because they interact.

### Capacity: 12 shared mailboxes to 42 dedicated ones

The four campaigns had been running on twelve mailboxes **shared with the still
active wave 1 campaigns**, while 32 of the account's 48 warmed mailboxes were
attached to nothing at all. 480 emails a day of paid, warmed capacity idle.

Worse, each campaign's ceiling was set to exactly what its own boxes could
carry, and a 4-step sequence settles at 4x its new-lead rate:

| | Mailboxes | Capacity | Steady state at old cap |
|---|---:|---:|---:|
| A2 | 4 | 80/day | 20 x 4 = **80/day** |
| A1 | 2 | 40/day | 10 x 4 = **40/day** |
| A4 | 2 | 40/day | 10 x 4 = **40/day** |

Every campaign was provisioned to hit its wall the moment its sequence filled
out, about a week away, while sharing those boxes with wave 1.

**Nothing was moved out of a campaign, only added.** Instantly threads a lead's
follow-ups from the mailbox that sent its first email, and 266 leads were
mid-sequence; pulling a box out would have made their next "Re:" arrive from a
stranger. Each campaign gained the idle boxes on domains it already owned, plus
the unused domains.

| | Mailboxes | Capacity | New cap | Steady state |
|---|---:|---:|---:|---:|
| A2 | 16 | 320/day | 80 | 320/day |
| A5 | 12 | 240/day | 60 | 240/day |
| A4 | 8 | 160/day | 35 | 140/day |
| A1 | 6 | 120/day | 20 | 80/day |
| **Total** | **42** | **840/day** | **195** | |

**195 new contacts a day against 55.** Every mailbox set to 20/day.

The one-mailbox-per-domain rule became one-campaign-per-domain. The old rule
capped the programme at 16 mailboxes on an account of 16 domains x 3 — it spent
3x the domain budget to hold 1x the capacity. The new rule keeps the property
that matters: a burned domain takes one campaign down, not a slice of all four.

### Audience: wave 1 closed, 1,765 contacts released

All three wave 1 campaigns paused. 1,145 people were mid-sequence, so pausing
cuts them off mid-thread; that is the cost of the decision and it was taken
deliberately.

Their contacts were then released from suppression into the personalized pool —
**except anyone who replied or bounced**. 29 held on that rule, plus 6 that no
longer matched a live campaign lead and were left suppressed as the conservative
reading. The live universe went **7,326 to 9,091**, with 0 missing required
fields and 0 suppression leaks.

### Inventory: ceilings, because a deep queue is not free

The ask was 2,500 queued contacts per angle. Two of the four cannot have that,
and A2 should not:

- **A2's signals die.** A solicitation is taken 8 to 21 days from closing and
  push wants 8 days left, so an assignment is sendable for about 13 days. At
  80/day the useful queue is ~1,040. Queue 2,500 and the excess closes unsent —
  which is exactly what the **115 already-expired A2 rows** were.
- **A1 and A4 are supply-limited.** A1 signals exist for ~15% of the universe;
  A4 only gets companies A2 does not outrank. Neither reaches 2,500 at any cap.
- **A5 could**, but every company parked in generic A5 is one that can never be
  personalized later, so its generic queue is capped too.

So each angle now stops at however many days of sending its signal survives:
A2 13, A4 40, A1 60, generic A5 15. **An angle at its ceiling leaves the company
unassigned** rather than spilling it into generic copy, keeping it available
tomorrow against a fresh signal. The first live run left 1,131 companies
unassigned for exactly that reason.

The awards scanner went from 1 run a day to 4 and the recompete scanner from 3
to 6, because A1 and A4 are fed by scanners bounded by the 150s function budget
per run, so runs per day is the only lever.

**A5 was two things wearing one label**, which the first version of the ceiling
got wrong: of 1,727 rows queued there, **1,308 are A2 holdouts** — the control
arm — and only 419 are true generics. A2 sends 80/day and A5 sent 30, so the
control arm was falling further behind the test arm every day. A starved control
does not make the experiment smaller, it makes it unreadable. A5's cap went to
60 and the ceiling now counts generics only.

| End of day | Queued | Cap | Days |
|---|---:|---:|---:|
| A1 | 81 | 20 | 4.1 |
| A2 | 1,040 (at ceiling) | 80 | 13.0 |
| A4 | 159 | 35 | 4.5 |
| A5 holdout | 1,308 | 60 | — |
| A5 generic | 419 | | |

### Copy: say what the company does

The emails never said what GovHub does. They offered a "rundown", a "one pager",
"the next three in your lane". The programme's first positive reply opened *"not
sure what is this all about nor how you help"*, which is the clearest possible
verdict on that.

Every angle now carries one plain sentence: **we read the solicitation and find
the things that would get your bid disqualified before anyone scores it, and we
write the proposal itself.** A2 carries it in the server-rendered lines so both
arms of the base/speed test say it, and the 268 rows already queued were
repaired in place rather than going out with the old wording.

**The opt-out line is gone from every email**, at the owner's instruction, along
with the two guardrails that asserted it. A guardrail now fails if unsubscribe
language reappears, since Instantly can be configured to append one. The postal
address stays.

### The opportunities job was never running out of memory

It had been diagnosed wrong for a week, by me. `WORKER_RESOURCE_LIMIT` on half
its runs read as "it runs out of memory holding the matches", and the plan of
record was to flush in batches during the stream. **That would have fixed
nothing.**

Instrumenting it settled it: **heap peaks at 20 MB and does not move.** Two
identical dry runs two minutes apart, one killed and one clean, both nowhere
near a memory ceiling.

What the limit tracks is bytes pulled through **one response**. Bisecting with
the record cap, twice at each size:

| Records | Result |
|---:|---|
| 20,000 | passed, twice |
| 45,000 | passed, twice |
| 60,000 | passed, twice |
| 75,001 | passed, twice |
| 82,605 (all) | **killed, every time** |

Stopping early cancels the download, so the only thing separating a run that
lives from one that dies is the last 9% of a 222 MB file.

Fixed by reading the extract as sequential 48 MB byte ranges, each request
closed before the next opens, with one `TextDecoder` spanning all of them so a
character split across a range seam survives. **Eight consecutive full runs
since: 82,605 records, ~3 seconds, 20 MB.**

Separately, the CSV parser was **14.6x slower than it needed to be** — the inner
loop called `indexOf` four times per field, each scanning to the end of the
buffer, and a quote is rare enough that the scan for it walked the whole
remaining buffer on every plain field. 11,433 records/sec before, 167,118 after.
Not the cause, found while chasing the CPU theory that preceded the right one.

**The lesson, again:** this job has now been misdiagnosed three times, and each
time the wrong answer was plausible enough to act on. The instrumentation stays,
writing its trace to the database as it goes, so a killed run still says where
it died.

### The schema is finally in the repository

All seventeen outreach migrations had been applied straight to the project and
never committed, so five edge functions were reading tables git had never seen.
Committed as **one idempotent baseline** rather than the seventeen, because the
merge workflow re-applies migration files and several of those were written to
run once. Verified: built into an empty schema twice, diffed against production
(70/70 columns, 18/18 indexes, 5/5 functions, 20/20 constraints, zero
difference), then applied to production with a before/after fingerprint over
every object — identical.

### Day 5 — 2026-09-29, the day before the ramp actually lands

| Angle | Contacted | Sent | Bounced | Bounce % | Human replies | Positive |
|---|---:|---:|---:|---:|---:|---:|
| A1 Recompete | 44 | 67 | 2 | **4.55%** | 2 | 0 |
| A2 Matched RFP | 120 | 198 | 1 | 0.83% | 2 | **1** |
| A4 Competitor won | 56 | 86 | 1 | 1.79% | 1 | **1** |
| A5 Generic | 90 | 134 | 1 | 1.11% | 1 | 0 |
| **Total** | **310** | **485** | **5** | **1.61%** | **6** | **2** |

**The scale-up had not taken effect yet.** Assign runs at 05:00 and push at
06:00; everything in section 11 was changed around 17:00. So today sent at the
OLD 55/day, and 1.61% is a pre-ramp number. The first day at 195/day is the 30th,
which makes tomorrow's bounce reading the one that matters.

**A1 is the one to watch: 4.55%, 2 of 44.** Under the 5% pause threshold and on a
two-event sample whose confidence interval runs roughly 0.6% to 15%, so there is
nothing to act on yet. A1 crosses 50 contacts tomorrow, at which point the rule
fires on its own.

No new replies today. Zero on 55 new contacts.

Every job green except `outreach-opportunities`, which failed its 03:00 primary
and was caught by the 03:25 retry — both of which ran hours **before** the
byte-range fix was deployed, so that failure is the old bug, not a regression.

The widened scanners are already visible: recompetes wrote 28 in its new 20:00
run (its best yet) and awards wrote 49 at 21:45 against the ~25 it managed as a
single daily run. A1 supply went 11 to 28, A4 supply 216 to 240.

### Day 5 — the person-name fix had a hole in it, and mail went out through it

A sample of what actually shipped today read:

> on paper **Bruce Diamond** clears the bar on NAICS 541690

The contact is Bruce. This is the exact defect fixed the previous morning, one
day later.

The detector required **both** parts of the contact's name before it would call a
company field a person. `last_name` for this row is null — and that is not an
edge case: **4,149 of 9,091 live rows, 46%, have no last_name at all.** Every one
of them was invisible to it. Measured properly: the fix was catching 167 and
missing 110. It solved 60% of the problem and reported success.

Closed by testing on the first name alone when there is no surname: a short,
marker-free company name carrying the contact's first name. Weaker by necessity,
and it will occasionally take a real firm named after its founder — which costs a
company-name mention while still saying something true, against the cost of
telling a named person we think their own name is their company.

Nine queued rows were repaired before the 06:00 push. A recheck of the whole
queue under both rules returns zero.

**What this says about the day before.** The fix was verified against the nine
rows the detector itself had found, which is circular: it proved the detector
agreed with itself. What it never asked was how many rows the detector could not
see. The test that would have caught this is the one asked afterwards — how many
live rows have no last_name — and it takes one query.

### Day 5 — inventory

| Angle | Queued | Unassigned supply | Cap | Days |
|---|---:|---:|---:|---:|
| A1 | 81 | 28 | 20 | 4.1 |
| A2 | 1,040 (at ceiling) | 4,145 | 80 | 13.0 |
| A4 | 159 | 240 | 35 | 4.5 |
| A5 holdout | 1,308 | — | 60 | — |
| A5 generic | 419 | — | | |

A2 expired unsent: 111, down from 115 — the retry path is recycling them.

A2 arms: 62 base / 58 speed pushed. The control arm (A5 holdout) is at 51 pushed
against A2's 120, still behind, which the cap change addresses from tomorrow.
Nothing is readable at these counts and no comparison should be attempted.

### Day 6 — 2026-09-30, the first day at 195/day

**The bounce rate did not move.** 1.61% yesterday at 55 contacts a day, 1.62%
today at 195. That was the one thing worth being nervous about and it held.

| Angle | Contacted | Sent | Bounced | Bounce % | Human replies | Positive |
|---|---:|---:|---:|---:|---:|---:|
| A1 Recompete | 64 | 87 | 2 | 3.12% | 2 | 0 |
| A2 Matched RFP | 190 | 325 | 3 | 1.58% | 2 | **1** |
| A4 Competitor won | 91 | 121 | 1 | 1.10% | 1 | **1** |
| A5 Generic | 150 | 194 | 2 | 1.33% | 2 | 0 |
| **Total** | **495** | **727** | **8** | **1.62%** | **7** | **2** |

All four caps filled exactly: A2 80, A5 60, A4 35, A1 20. Nothing waiting
uncontacted in any campaign. A1's bounce rate came DOWN, 4.55% to 3.12%, as its
denominator grew — which is what a two-event sample does and why it was not
acted on.

One new reply, a polite decline on A5: *"Thanks for the outreach, but we are not
interested at this time."* Human, counted, not positive.

The new copy is live and reads as intended. An actual A2 send from today:

> Hi Chase, DoD posted FA469026Q0027 and on paper Arctic Plumbing And Heating,
> LLC clears the bar on NAICS 238220. It closes Oct 9. **We read solicitations
> for the things that get small firm bids disqualified before anyone scores
> them, then write the proposal itself.** There are a couple of those in this
> one. Want the list of what would disqualify you on this one?

### Day 6 — push was ordering by arrival instead of by deadline

A2 assignments dropped unsent went from 111 to **245**, 134 of them in one day.

Two questions mattered: were they genuinely dead, and was the ceiling wrong.
Neither. **All 245 were still open**, closing between 1 and 8 days out, and none
was dropped for being too far out. They were created between 09-22 and 09-28,
which is the backlog built while A2 sent 20 a day — so most of that number is a
one-time cost of the old rate, exactly as predicted when the ceilings went in.

But it exposed a real defect underneath. Push fetched candidates ordered by
`created_at`, with a comment explaining that "the oldest assignment is the one
whose signal is closest to expiring." That is a proxy for urgency, and the wrong
one: a row created today against a solicitation closing in 9 days is more urgent
than one created three days ago against a solicitation closing in 22. **Expiry
was a function of queue position rather than of the deadline.**

Now sorted by the signal's own deadline, soonest first. A dry run after the
change filled all four caps and dropped 21 instead of 134. That is not yet a
clean before-and-after — today's remaining queue is almost entirely one close
date, so ordering had little to chew on — and tomorrow's drop count is the real
test.

**A dry run was also never dry.** Previewing the change wrote 21 `dropped_stale`
rows and expired their signals, because the staleness and failure updates ran
regardless of the flag. The rows were genuinely unsendable so nothing was lost,
but the entire reason `dry_run` exists in this job is that it sends real mail to
real people. All three update sites are gated now.

### Day 6 — the opportunities primary, three days running

03:00 failed, 03:25 succeeded. Third consecutive day, and now on the byte-range
code that ran eight consecutive clean full passes when tested. So the failure
mode that was measured is fixed and a different one is left.

It behaves like the other thing this 546 means: **a cold worker refused at
boot**. The 03:00 call is the first invocation after nine idle hours; every
warm call succeeds. The reported durations are useless for confirming this —
`settled_at` is when the harvester noticed, so they read as exactly 600s or
300s, the polling interval.

Two changes to settle it rather than argue it:

- The trace now keeps the **last five runs** instead of one. It kept one, so the
  03:25 success overwrote the only evidence of the 03:00 failure. It also writes
  a `boot` row before any work, which makes the *absence* of rows a reading: a
  failed run with no trace never executed.
- A cheap warmup call at 02:58 (a request with no `?job=`, which returns the
  usage error without touching SAM or the database) boots the worker two minutes
  ahead. If the primary stops failing, cold start was the cause.

Retry moved 03:25 to 03:08, because the job takes three seconds now, not
minutes.

### Day 6 — inventory and the experiment

| Angle | Queued | Supply | Cap | Days |
|---|---:|---:|---:|---:|
| A1 | 101 | 125 | 20 | 11.3 |
| A2 | 815 | 4,108 | 80 | 10.2 |
| A4 | 172 | 301 | 35 | 13.5 |
| A5 holdout | 1,277 | — | 60 | — |
| A5 generic | 401 | — | | |

A1 supply went 28 to 125 and A4 216 to 301 — the widened scanners working. A1
was at 4.1 days yesterday and is at 11.3 today.

A2 arms: **105 base / 85 speed** pushed. Against a fair coin over 190 that gap
is noise.

**The control arm is still behind and that now sets the timetable.** The holdout
lives in A5 and has 82 pushed against A2's 190 contacted. A5's cap of 60 is
shared with generics, so holdouts accrue at roughly 35 a day against A2's 80,
and A5 is already at its mailbox ceiling (12 boxes x 20 = 240 = 60 x 4). The
test arm reaches the ~440 it needs in about three days; the control needs about
ten. **The experiment finishes when the slower arm does, so nothing should be
read from it before roughly 10 October.**

### Day 7 — 2026-10-01, two more positives and the bounce rate falling

| Angle | Contacted | Sent | Bounced | Bounce % | Human replies | Positive |
|---|---:|---:|---:|---:|---:|---:|
| A1 Recompete | 85 | 114 | 2 | 2.35% | 4 | **1** |
| A2 Matched RFP | 285 | 441 | 3 | 1.05% | 4 | **2** |
| A4 Competitor won | 130 | 157 | 2 | 1.54% | 2 | **1** |
| A5 Generic | 225 | 268 | 2 | 0.89% | 1 | 0 |
| **Total** | **725** | **980** | **9** | **1.24%** | **11** | **4** |

**Bounce rate is falling as volume rises**: 1.61% at 55/day, 1.62% at 195/day,
**1.24%** today. A1 came down again, 4.55% to 3.12% to 2.35%.

**Two new positives, both on copy that says what we do.** Day one of the plain
English version reaching inboxes at scale:

> **"Yes, please"**
> — George, 310 Buncombe LLC, South Carolina, on USDA 57-6395-25-006 (A2)

> **"Sure"**
> — Dave Henderson, President, The Stronghold Group LLC, Pennsylvania (A1)

That is the first unambiguous yes the programme has had, and the first positive
on A1. Four positives now, on 725 contacted. Two replies is still two replies
and the copy change is not proven by them, but both arrived on the first day the
new wording was out at volume.

**Both predictions from yesterday held.** The 03:00 opportunities primary
succeeded for the first time in four days, with no retry needed — so the
02:58 warmup call settles it: the residual failure was a cold worker refused at
boot, not a resource ceiling. And the A1 and A4 scanners kept supply ahead of
their caps.

### Day 7 — A2 was queueing hundreds of rows against a single close date

A2 rows dropped unsent went 245 to **682**. Yesterday's reading was that push
sent them in the wrong ORDER. That was true, and it was not the cause.

| Closes | Days out | Ready | Dropped | Pushed | Sendable before it closes |
|---|---:|---:|---:|---:|---:|
| 2026-10-02 | 1 | 0 | 63 | 27 | 0 |
| 2026-10-05 | 4 | 0 | 60 | 15 | 0 |
| 2026-10-08 | 7 | 0 | 64 | 17 | 0 |
| **2026-10-09** | **8** | 9 | **433** | 25 | **0** |
| 2026-10-12 | 11 | 115 | 0 | 97 | 240 |
| 2026-10-13 | 12 | 143 | 0 | 16 | 320 |

**467 A2 rows closed on the same day.** At 80 a day with the 8-day floor the
sequence needs, at most 80 could ever be sent before 10-09. The other 433 were
arithmetic the moment they were assigned, and they died together the morning the
date crossed the floor. No send order rescues 467 rows sharing one deadline.

The flat 13-day ceiling assumed close dates spread evenly over those 13 days.
They do not: the opportunities job takes the **closest-deadline** solicitation
per company, and federal notices cluster on a handful of dates, so the queue
arrives in lumps.

Admission is now budgeted **per date**: for a solicitation closing on C the
sending days available are (C − today − 8), every queued row closing on or
before C competes for them, and a row is admitted only while that cumulative
count is under the budget. A preview over 1,200 companies refuses **863** on
this rule and admits 116 — still above the 80 a day A2 sends. Refused companies
are left unassigned and keep their turn.

One consolation: `dropped_stale` is retryable, so those 682 companies return to
the pool rather than being burned. The cost was wasted renders and a queue that
looked deeper than it was.

### Day 7 — three things reading the replies turned up

Counts would have shown none of these.

**A "Stop" from a named person, on A4.** The programme carries no opt-out line
by the owner's decision, which makes honouring the requests that arrive anyway
more important rather than less. Suppressed at the person level, which is the
standing rule here.

**The person-name fix never reached `{{companyName}}`.** Brenda Unrein was asked
what would get "Brenda Unrein's" recompete bid tossed, and answered "No, thank
you". The fix two days ago reached A2's `fit_line` because that is the only copy
`job_assign` renders; A1's first email uses Instantly's own `{{companyName}}`
built-in, filled from the lead `job_push` creates, which nothing in assign could
touch. A token census found it — and the earlier census had missed it, because
it grepped for lowercase `{{snake_case}}` and so skipped every camelCase
built-in. Now fixed on the lead payload, which covers every template use at
once. 277 of 9,091 live rows are in this shape.

**An address-change notice counted as a human reply.** *"My email account will
now be ... please update your files accordingly"* — written by a person once,
now sent by a machine to everyone. Exactly the Lexset shape from a week ago.
Three patterns added; the classifier test now carries twelve real replies,
including both of today's positives and the one-word "Stop", none of which may
be reclassified as machine. Today's count was corrected: 11 human, not 12.

### Day 7 — inventory

| Angle | Queued | Supply | Cap | Days |
|---|---:|---:|---:|---:|
| A1 | 141 | 43 | 20 | 7.1 |
| A2 | 529 | 3,588 | 80 | 6.6 |
| A4 | 188 | 296 | 35 | 5.4 |
| A5 holdout | 1,507 | — | 60 | — |
| A5 generic | 400 | — | | |

The A2 queue is within its per-date budget on every date for the first time,
which is what the new rule is for. Arms: the control arm now has 1,507 queued
against A2's 529, so the holdout is no longer the starved side of the
experiment — but it is still the slower one to *send*, and nothing should be
read from base-vs-generic before about 10 October.

### Day 8 — 2026-10-02, the date budget held

| Angle | Contacted | Sent | Bounced | Bounce % | Human replies | Positive |
|---|---:|---:|---:|---:|---:|---:|
| A1 Recompete | 98 | 148 | 3 | 3.06% | 4 | 1 |
| A2 Matched RFP | 331 | 570 | 4 | 1.21% | 6 | 2 |
| A4 Competitor won | 168 | 231 | 2 | 1.19% | 2 | 1 |
| A5 Generic | 299 | 402 | 3 | 1.00% | 3 | **1** |
| **Total** | **896** | **1,351** | **12** | **1.34%** | **15** | **5** |

**Zero new A2 drops.** The per-date budget did what it was built for. Every
close date is now inside its sending budget:

| Closes | Days out | Ready | Sendable before it closes |
|---|---:|---:|---:|
| 2026-10-12 | 10 | 52 | 160 |
| 2026-10-13 | 11 | 143 | 240 (cumulative 195) |
| 2026-10-14 | 12 | 94 | 320 (cumulative 289) |
| 2026-10-15 | 13 | 69 | 400 (cumulative 358) |
| 2026-10-16 | 14 | 65 | 480 (cumulative 423) |

And push's own staleness count tracks it: **134 dropped on 09-30, 21 on 10-01,
3 today**. The expired total went DOWN, 682 to 671, as retried companies were
re-assigned against fresh solicitations.

The dry run used to check this was also confirmed read-only — the expired count
was identical before and after, which is what yesterday's fix was for.

### Day 8 — the fifth positive is on the control arm

> **"Yes, please send."**
> — Anthony, Williams Roofing & Construction Inc, Florida

That is **A5, and specifically a holdout**: an A2-eligible company that lost the
coin flip and got the generic debrief email instead of its own matched
solicitation. It said yes anyway.

That is worth more than another A2 positive would have been, because it is the
first evidence bearing on the question the holdout exists to answer. The three
cells as they stand:

| Cell | Contacted | Human replies | Positive | Contacts to 440 |
|---|---:|---:|---:|---:|
| A2 personalized (test) | 347 | 4 | 2 | 93 |
| A5 holdout (control, same population) | 150 | 2 | 1 | 290 |
| A5 generic (no signal population) | 120 | 1 | 0 | 320 |

0.58% positive on the test arm against 0.67% on the control. **That is three
replies in total and means nothing**, but it is a useful corrective: nothing in
the data so far says personalization is winning, and the programme should not
assume it will.

Seven out-of-office autoresponders arrived (Friday afternoon), every one
correctly classified as machine — the classifier work holding up under the first
real volume of them. One human decline on A2: *"We have our internal team that
does this."*

### Day 8 — the control arm now gets A5's whole budget

A5's 60 a day was split between the holdout and true generics, so the control
accrued at roughly 30 against the test arm's 80: A2 was 93 contacts from a
readable sample and its own control was 290 away. An experiment finishes when
its slower arm does, so that gap was the schedule.

Generics are the least valuable sends here — no signal, no deadline, nothing
expiring if they wait — so they now yield. A dry run after the change gives all
60 A5 slots to holdouts and none to generics, which puts the control about five
days from readable rather than ten. The generic queue is capped at 900 anyway
and nothing under it can go stale.

### Day 8 — inventory

| Angle | Queued | Supply | Cap | Days |
|---|---:|---:|---:|---:|
| A1 | 152 | 108 | 20 | 7.6 |
| A2 | 485 | 3,540 | 80 | 6.1 |
| A4 | 209 | 317 | 35 | 6.0 |
| A5 holdout | 1,511 | — | 60 | — |
| A5 generic | 424 | — | | |

A2's queue is deliberately shallower now — the date budget refuses what cannot
be sent in time, so 6.1 days of queue is 6.1 days of *sendable* queue rather
than a number inflated by rows that were going to die. Bounce rate 1.34%,
eighth day under the gate.

### Day 9 (2026-10-06) — the queue said sent, Instantly said somewhere else

The chart and the campaigns disagreed, and the chart was wrong. Queue against
what the four campaigns actually hold, before the repair:

| Angle | Rows marked pushed | Leads in the campaign | Missing |
|---|---:|---:|---:|
| A1 | 124 | 86 | 38 |
| A2 | 422 | 357 | 65 |
| A4 | 194 | 179 | 15 |
| A5 | 330 | 330 | 0 |

Every one of the 118 was a wave 1 contact released into the angle pool on
10-01, and every one of them was still sitting in a **paused wave 1 campaign**,
where nothing is sending. Fetching the stored lead ids says so directly: 83 in
wave 1 A, 22 in B, 44 in C, none of them with a reply.

The cause is one flag doing exactly what it says. `job_push` sends
`skip_if_in_workspace: true`, and Instantly does not error on a duplicate — it
answers **200 with the lead that already exists**, carrying the id of the
campaign that lead is already in. The push stored that id, marked the row
pushed and moved on. The flag was right while wave 1 was live, because the one
thing that must not happen is two campaigns mailing the same person. It became
the thing blocking those contacts the moment wave 1 was closed and its people
were released.

Two things were wrong at once and only one of them was the flag:

- **Reported.** A row recorded as pushed with no email behind it. Three days of
  inventory and runway numbers were overstated by 118.
- **Unsent.** 593 more queued rows — 18% of the whole queue, A1 116, A2 76,
  A4 51, A5 350 — share an email with a lead still parked in a paused wave 1
  campaign, and would have gone the same way over the coming fortnight.

Repaired: all 118 moved into their angle campaigns (Instantly's move is a
background job per source/target pair; nine jobs, confirmed landed). Queue and
campaigns now agree exactly at 124/422/194/330. `job_push` now checks the
landing campaign instead of assuming it: a lead that did not land here is not a
push, it is moved when the campaign holding it is paused, and left ready and
counted when that campaign is active.

**The lesson is the one from the person-name fix, in a different place.** A 200
is not evidence that the thing you asked for happened. Both times the check
that would have caught it was cheap and both times it was skipped because the
API said OK.

### Day 9 — one solicitation took 52 of 80 A2 emails

Yesterday's A2 batch, by solicitation:

| Solicitation | Emails |
|---|---:|
| 15JPSS26R00000038 — ICITAP/OPDAT Worldwide Support Services | 52 |
| W9128F26QA099 | 14 |
| 47PD5526Q0052 — IRS Intrusion Detection System, C. Clifton Young Fed. Bldg. | 6 |
| 19BE2026Q0620 — NEC Rail Waterproofing Membrane Repair | 2 |
| W519TC26RA054 — EAGLE Fort Riley KS | 1 |

The deadline sort caused it, by working: a cohort shares a close date, so it
leaves together. Nothing in those 52 emails was untrue and no reader saw
another, but 52 consulting firms in one NAICS asked about one RFP on one
morning is a blast with a merge field in it, and the first two of them to
compare notes can see that. It also concentrates the premise risk — one
cancelled solicitation would be 52 wrong emails rather than a handful.

A flat per-solicitation cap would have paced rows past the 8-day floor and
turned concentration into drops, which is strictly worse. So the rate is the
slowest one that still clears: **cohort size over sending days left, rounded
up**, and no cap at all on the last day. Measured on today's queue the summed
allowance is 148 against a cap of 85, so the spread is free — the dry run still
fills all 85 and the largest solicitation falls from 52 of 80 to 11 of 85.

`sendingDaysUntil` moved to `_shared` for it. The budget `job_assign` sizes and
the pace `job_push` runs have to agree about what a day is, or the budget
promises seats the pace never fills.

### Day 9 — A2's lead count, which is a send-capacity number and nothing else

A2 has no supply problem. 3,500 companies hold a live matched solicitation
right now; 800 of them have ever been assigned to A2. Yesterday's assign run
refused **923** of them with `a2_left_close_date_full` — the close-date budget
saying there is no sending day left before those solicitations close.

The whole chain, in the only unit that matters:

| Stage | A2 |
|---|---:|
| Live matched solicitations (companies) | 3,500 |
| Max queue the date budget will hold (13 days x 85) | 1,105 |
| Queued now | 378 |
| Sends per day | 85 |
| Refused yesterday for want of a sending day | 923 |

85/day is 17 mailboxes x 20 emails / 4 sequence steps. Every lever is a
capacity lever:

| Lever | A2 leads/day | Change |
|---|---:|---|
| Now | 85 | 17 mailboxes x 20 |
| Per-mailbox 20 -> 30 | 127 | +50%, no new domains |
| A5's 12 mailboxes to A2 (after the holdout reads) | 145 | +71% |
| Both | 217 | +155% |

### Day 9 — the awards scanner has finished its walk

Three of the four awards runs returned `naics_state_pairs: 0` and did no work.
Not a failure: the scanner has walked every pair it is allowed to see. Measured
directly — of 11,013 non-suppressed companies, 5,738 are unassigned, 1,354 of
those are not already covered by A2, and **0** of those 1,354 are scannable
(248 hold a live award signal, 1,352 were scanned inside the 21-day recheck
window). Stamps start expiring 10-13 at ~40/day and in volume 10-21 to 10-26
(1,088 over six days), so the runs resume on their own. A4 has 436 queued, 12
days at 35/day, which outlasts the gap.

Worth naming rather than acting on: A4's eligible set is small *because A2
claims 4,384 of the 5,738 unassigned companies*, and A2 can mail 85 a day. The
rule that A2 outranks A4 was measured and correct — 87% of the companies A4
finds an award for already hold an A2 signal, so the call bought a signal the
assigner would never read. It assumed A2 had the capacity to use them. With 923
refused a day for want of a sending day, thousands of companies are reserved
for an angle that cannot reach them and withheld from one that could.

### Day 9 — inventory and replies

| Angle | Queued | Cap | Sending days of queue |
|---|---:|---:|---:|
| A1 | 335 | 20 | 16.8 |
| A2 | 378 | 85 | 4.4 |
| A4 | 436 | 35 | 12.5 |
| A5 holdout | 1,606 | 60 | — |
| A5 generic | 571 | | — |

Bounce 1.34% (15 of 1,119 contacted), ninth day under the 2% gate; no angle
over 2.8%. Replies 32 total, 16 human, 6 positive. New yesterday: one positive
on A2 (*"Sure."*), one human decline (*"This opportunity does not match our
product line"*), and one real answer on an A5 holdout worth reading — *"I lost
the last bid because I was higher on my quote than others and also the gov is
asking for too much ridiculous information on employees and their
qualifications"* — a generic email with no signal in it getting the exact pain
point the programme is built on.

A fourth autoresponder shape got through as a human reply: an out-of-office in
the future tense (*"I will be on leave beginning Sept. 29 and will be returning
on Oct. 13"*). Row reclassified, A4's human count 3 -> 2, three patterns added,
and a case added for a human who happens to say "returning" so the fix cannot
go too far.

25% of queued A2 rows (96 of 378) still render `sol_short` as the bare
solicitation number, because `solHeadline` rejects their title. That is the
"too computerized" look, at a quarter of the batch rather than all of it.

### Day 9 — why A2 does not hold the whole pool, and what 25/mailbox buys

The pool number on the chart is real: **7,393** companies hold a live matched
solicitation today, 5,042 of them with the 8 days the sequence needs. The
campaign holds 422. The gap is not a loading problem and loading them would not
send one more email.

**A lead in Instantly is a scheduled send, not a stored contact.** Instantly
meters by mailbox. 20 mailboxes x 25 emails is 500 a day; a 4-step sequence
settles at 500/4 = 125 new leads a day whether the campaign holds 500 leads or
7,393. The only difference is that 7,000 would sit in it uncontacted.

**And they would go stale in the campaign.** A2's email names a solicitation
and its close date. It is true the day it is sent and false after the
solicitation closes, and the 4-step sequence needs 8 days to run, so a lead
loaded today and reached in 40 days ships a dead RFP. That is what sank wave
1's campaign C. The queue is therefore sized to what can be sent in time, which
is what `a2_left_close_date_full` counts: 1,508 companies refused in today's
preview, every one of them because its close date is already fully booked.

So the pool is a flow, not a backlog. The opportunities job writes ~4,100
matched solicitations a day; at 125/day A2 reaches about 2,750 a month. It will
never contain the pool — it will always be rate-limited, and the rate is
mailboxes.

Applied today, owner's call, 25 stated as the ceiling:

| | Before | After |
|---|---:|---:|
| Per mailbox, emails/day | 20 | 25 |
| A2 mailboxes | 17 | 20 |
| A2 emails/day | 340 | 500 |
| **A2 new leads/day** | **85** | **125** |
| A1 / A4 / A5 new leads/day | 20 / 35 / 60 | 37 / 45 / 75 |

A2's preview under the new cap queues 237 rather than 83, taking the queue to
615. A4 is held at 45 rather than the 50 its boxes carry, because its scanner
does not refill until 10-13.

What it would actually take to hold 7,393 sendable leads inside the 13-day
queue window: 569 sends a day, 2,276 emails a day, **92 mailboxes** — 72 more
than now, roughly 24 more domains. That is the price of the ask, and it is a
domain-buying decision rather than a software one.

The one-campaign-per-domain guardrail earned its keep on this change: putting
the two idle bidwithgovhub boxes on A2 split that domain across A2 and A4, and
the check refused to sync until A4's box on it followed. A blacklisted domain
has to be able to take down one campaign, not two.

### Day 9 — the close window was below the cap

Raising A2 to 125 sends a day did not get 125 sends. The dry run filled **106**,
and the missing 19 were not a supply problem: **92 of the 378 queued A2 rows
close more than 21 days out**, and `A2_close_max_days` was 21. At 85 a day that
ceiling never bound, because the queue always held more rows inside the window
than a day could send. At 125 it binds hard.

Measured both ways on the same queue:

| `A2_close_max_days` | A2 sends today | Held for being early |
|---|---:|---:|
| 21 | 106 | 92 |
| 30 | 122 | 0 |

Widened to 30. `QUEUE_DAYS.A2` follows from 13 to 22 — the 13 was 21 minus the
8-day floor, the widest a cohort's seats could be under the old window, and
left alone it becomes the new silent cap. Assign's preview now queues 344 A2
rather than 237, with `a2_left_close_date_full` down from 1,508 to 1,272.

**The cost is urgency, and it is the thing to watch.** The sequence runs about
12 days, so the last step now lands 18 days before the close rather than 9, and
step 1 says "closes in a month" where it said "three weeks". A2 carries the
best reply evidence in the programme. If the reply rate moves, this is the
first thing to put back, and it reverts with one row in
`outreach.config.freshness_buffers` — no deploy.

**A latent bug surfaced while measuring this.** `freshEnough` returned a
boolean and the caller writes `dropped_stale` on a false, so a row whose
solicitation closed too FAR out was expired *for being early* — discarded, with
its signal marked expired, when a week's wait would have made it ideal. It had
cost nothing yet purely by luck: candidates sort deadline-first, so far-out
rows sit at the back and get skipped over the daily cap before the check ever
sees them. The first day A2's queue fell below its cap, all 92 would have gone.
Three answers now — ok, stale, early — and `held_close_date_too_far_out` is
what showed the window was the binding constraint in the first place.

### Day 9 — the 30-day sending ceiling, for the record

30 calendar days from 10-06 is **22 sending days** (job_push runs weekdays).
Mailboxes today: A1 6, A2 20, A4 8, A5 12. A 4-step sequence settles at a
quarter of the mailbox email capacity.

At **20 emails/mailbox/day**:

| Angle | Boxes | Emails/day | New leads/day | 30-day emails | 30-day contacts |
|---|---:|---:|---:|---:|---:|
| A2 matched RFP | 20 | 400 | 100 | 8,800 | 2,200 |
| A4 competitor won | 8 | 160 | 40 | 3,520 | 880 |
| A1 recompete | 6 | 120 | 30 | 2,640 | 660 |
| **A2 + A4** | 28 | 560 | 140 | **12,320** | **3,080** |

At **25 emails/mailbox/day** (what is live as of 10-06):

| Angle | Boxes | Emails/day | New leads/day | 30-day emails | 30-day contacts |
|---|---:|---:|---:|---:|---:|
| A2 | 20 | 500 | 125 | 11,000 | 2,750 |
| A4 | 8 | 200 | 50 (capped 45) | 4,400 | 990 |
| A1 | 6 | 150 | 37 | 3,300 | 814 |
| **A2 + A4** | 28 | 700 | 170 | **15,400** | **3,740** |

A1 is the recompete angle, not A4. A4 is "a competitor near you just won".

### Day 10 (10-06 sending) — the first day on the new capacity, and push could not finish

Both push runs returned **504 IDLE_TIMEOUT**. The cap raise took the day's work
from 195 leads to 282, and the duplicate-move path added the same day sleeps
2.5s per hit against ~593 queued rows that collide with wave 1. Edge Functions
cut a request off at 150s idle and this job streams nothing until the end, so
06:00 died after 80 leads and the 06:25 retry after 178.

The 504 hid three separate failures, because the summary never returned:

| | Cap | Pushed 10-06 |
|---|---:|---:|
| A2 | 125 | **201** |
| A4 | 45 | 49 |
| A1 | 37 | **8** |
| A5 | 75 | **0** |

- **A second run spent a second full cap.** The retry started from scratch, so
  A2 took 201 against a day the close-date budget had sized for 125. The cap is
  a daily budget, so a run now reads what the day already pushed and takes only
  what is left. That is also what makes the new continuation crons safe.
- **The sort order became a starvation order.** Candidates sort deadline-first
  and A5 carries no deadline, so it sits at the very back: A5 got nothing and
  A1 got 8 of 37. A5 holds the control arm of the only experiment this
  programme exists to run, so the control lost a day to a timeout. Each angle
  now keeps its own deadline-sorted queue and the run takes one row from each in
  turn.
- **A run that cannot finish now says so** — a 115s budget reported as
  `stopped_on_time_budget`, rather than a 504 that says nothing. Two
  unconditional continuation crons at 06:50 and 07:15 finish the day's budget;
  `retry_job_if_failed` could not, because a run that stops early returns 200.

Cheaper per lead too: the move is no longer confirmed inline (the next run
confirms it for free — Instantly answers with the lead already in our campaign
and the landing check passes) and the inter-lead sleep goes 350ms to 200ms,
which alone was 99s of the budget spent waiting.

**TWO CONTACTS WERE BEING EMAILED WITH NO RECORD.** The campaigns held 133 and
624 against 132 and 623 in the queue. Both extras were created in Instantly at
06:03 — the minute the first run died — so the kill landed between the Instantly
write and the Supabase write. One of them, a wave 1 lead moved into A1, was
contacted at 13:08 with nothing in our database saying so: invisible to
metrics, to suppression and to reply handling. Both repaired.

The window is real but it closes itself: the rows were still `ready`, so the
next run posts them again, Instantly answers with the lead already in our
campaign, and yesterday's landing check marks them pushed without sending
twice. The fix for the cause is the time budget; the landing check is what
makes the leftovers harmless.

### Day 10 — what went right

**The pacing held.** Today's 202 A2 emails spread over 60 solicitations, the
largest taking 26. Monday's 80 took 52 from one. 13% against 65%.

**Assign filled the new ceiling.** 595 written (A2 257, A5 297), A2's queue to
635, and `a2_left_close_date_full` down to **605** from 1,508 before the window
widened — the refusals are now a third of what they were.

**Bounce 1.11%**, 17 of 1,536 contacted, tenth day under the gate and the
lowest reading yet. A1 1.69%, A2 0.94%, A4 1.72%, A5 0.69%.

### Day 10 — replies, and a fifth autoresponder shape

Six replies. One new positive on A2 — *"Yes, I would be interested."* — which
makes **seven** awaiting a fulfilment answer, the oldest from 09-25. Two real
declines worth reading, both naming price rather than process: *"It always comes
down to price. We are always compliant and do it in house."* (A1) and *"I don't
see this solicitation has anything to do with what we could offer."* (A2).

A delegation notice counted as a human reply: *"For all business matters, please
reach out to Jordan Martin at jordan@titantechinc.org"* plus a signature. The
existing delegation pattern wants a trailing "instead", "in my absence" or "for
urgent" and this had none. Naming someone else's address IS the redirect, so
the address is the tell. Row reclassified, A4's human count 3 to 2.

The lookahead on that pattern is the whole distinction, and the test for it
failed on the first cut: *"email me at dave@..."* is a human answering and
handing over a better address, not a redirect.

### Day 10 — 112 joint ventures were going out as "Jv"

Found by reading five of today's fit lines rather than by any counter: *"on
paper Eb-Mei One, Jv clears the bar on NAICS 238210"*. JV is a genuine
initialism and it was missing from both title-case lists, so `initcap` lowered
it at load and the name was persisted that way. 112 companies, 52 of them
queued or already sent. Repaired: the names, the copy already rendered from
them, and the 22 live Instantly payloads so the remaining sequence steps render
it too.

Not fixed, and not fixable from a word list: the same names carry arbitrary
acronyms `initcap` also lowered — "Aci-Ac", "Aims-Usgp", "Aici-Archirodon".
That is the case `solHeadline` already refuses to guess at, and the original
casing is gone from the database for these rows. 21% of queued A2 rows still
render the bare solicitation number (88 of 410), down from 25%.

### Day 10 — inventory

| Angle | Queued | Cap | Sending days of queue |
|---|---:|---:|---:|
| A1 | 355 | 37 | 9.6 |
| A2 | 410 | 125 | 3.3 |
| A4 | 399 | 45 | 8.9 |
| A5 holdout | 1,824 | 75 | — |
| A5 generic | 650 | | — |

A2 at 3.3 days is the shallowest it has been, and that is the capacity raise
working rather than a supply problem: assign queued 257 A2 rows today against
125 sent. The experiment still reads on its slower side — the A5 holdout
control sits at 210 contacted against A2's 624, and today's zero cost it a day.

### Day 11 (10-07 sending) — push landed exactly on budget, and broke two other things

The timeout fix worked, precisely. Three runs, all 200, and every angle finished
on its cap:

| | 06:00 | 06:50 | 07:15 | Total | Cap |
|---|---:|---:|---:|---:|---:|
| A1 | 8 | 24 | 5 | **37** | 37 |
| A2 | — | 60 | 65 | **125** | 125 |
| A4 | 13 | 32 | — | **45** | 45 |
| A5 | 16 | 59 | — | **75** | 75 |

Two runs stopped on the time budget and said so; the third finished early. The
06:25 retry correctly did not fire, because nothing failed. `a2_left_close_date_full`
fell again, to **419** from 605 and from 1,508 before the window widened.

Then both of yesterday's own fixes turned out to have the same flaw in a new
place: **per-run state where the day is the unit.**

**A MOVED LEAD IS LIVE IMMEDIATELY.** I stopped confirming the
retired-campaign move inline, reasoning the next run would confirm it for free.
That ignored what a move does. It lands within seconds, the lead is then in a
LIVE campaign, and Instantly emails it at once. **31 contacts went through a
sequence on 10-07 while their rows still said `ready`** — every one already
contacted when I checked, none with an outcomes row, so invisible to metrics
and to reply attribution, and healed only by the next morning's run. The
campaigns held 175/773/290 against 170/749/288 in the queue; that gap was the
whole of it.

Fixed by confirming at the *end of the same run* rather than inline or next
run: the move goes on a list walked after the main loop, by which point the
earliest are minutes old and the latest seconds old — all the settling a
background job needs, at one GET per duplicate instead of a 2.5s sleep. The
loop gives up 20s of its budget for that pass. A queued move now also spends
the angle's budget and the solicitation's allowance at the moment it is queued,
because the move is the irreversible act.

**THE SOLICITATION PACE RESET EVERY RUN.** push runs three times a morning and
`solSentToday` was run-local, so each run recomputed the cohort, started its
counter at zero and spent a fresh allowance. 49 of the day's 149 A2 emails went
to one solicitation — W50S8A27BA001, a 70-row cohort with 3 sending days left
and an allowance of 24, spent twice over. The day's sends per solicitation are
now read from the database alongside the angle totals, and the cohort includes
them, so the allowance is the same number at 06:00 and at 07:15.

The pace test now simulates three runs over one cohort: seeded from the day it
spends its allowance once, unseeded three times.

**And the cap was overshot after all** — A2 sent 149, not 125 — because the 24
moved leads were never counted against it. Both halves of that are now closed.

### Day 11 — the lesson, stated plainly

Three days running, the bug has been the same shape: a number that was correct
when one run owned the day, and wrong once the day had several runs or several
paths into it. The daily cap, the solicitation pace, and the push record all
broke that way. Anything that spends a budget now reads what the day has
already spent out of the database rather than assuming it starts at zero.

### Day 11 — replies, and five suppressions

Eleven replies, eight of them machine and all eight correctly classified — the
first clean day for the classifier since the shapes started arriving.

Three human declines, two of them naming price or scope rather than process:
*"We are not quoting these types of contract"* (A1) and *"No, thanks"* (A2).
And **two explicit stops**: *"Stop emailing me."* (A2) and *"Stop"* (A5).

All five suppressed at the person level, which is the standing rule — a no is
that person's answer, not their employer's — and each of the five is the only
row for its company, so nothing company-wide happened. Their sequences were
already halted: `stop_on_reply` is on for all four campaigns and
`stop_on_auto_reply` is off, which is the right pair of settings and worth
recording, because it means an autoresponder does not end a sequence but a
real reply does.

No new positives. **Seven are still waiting on a fulfilment answer**, the
oldest from 09-25.

### Day 11 — the rest

**Bounce 1.10%**, 21 of 1,915 contacted, eleventh day under the gate. A1 1.35%,
A2 1.00%, A4 1.42%, A5 0.93%.

| Angle | Queued | Cap | Sending days of queue |
|---|---:|---:|---:|
| A1 | 380 | 37 | 10.3 |
| A2 | 523 | 125 | 4.2 |
| A4 | 391 | 45 | 8.7 |
| A5 holdout | 2,049 | 75 | — |
| A5 generic | 739 | | — |

The awards scanner produced again on its own: 32 written at 03:45 as the first
scan stamps aged past the 21-day window, exactly as the 10-13 estimate said it
would start. Bare solicitation numbers down to 16% of queued A2 rows (82 of
523) from 21%.

The holdout control is moving now that A5 is no longer starved: 285 contacted
against A2's 773. Still the slower side, still short of the ~440 per arm a
readable answer needs.

### Day 12 (10-08 sending) — the machinery is right, and the emails were still broken

Everything a counter can see was green. Every job 2xx. Push ran three times and
every angle landed exactly on its cap — A1 37, A2 125, A4 45, A5 75. All 58
retired-campaign moves were queued, confirmed and recorded in the same run,
`moves_left_for_next_run` 0 on all three runs, and `blocked_duplicate_elsewhere`
0. Queue and campaigns agreed exactly in both directions: 212/898/335/480, zero
unclaimed, zero missing — yesterday's 31 became none. Bounce **0.94%**, first
day under 1%, twelfth under the gate.

Then a reply said this:

> What is this regarding?
> On Thu, Oct 8, 2026 at 9:04 AM Earl Knight wrote:
> > **Brandon, closes .**

**A MOVE CARRIES THE LEAD, NOT THE RENDER.** `/leads/move` changes which
campaign a lead sits in and nothing else, so a moved wave 1 lead arrived in A2
still holding its wave 1 custom variables — `segment`, `new_awards`,
`last_award_date` — and none of A2's. Instantly then rendered the sequence
against variables that do not exist. The close date was blank because the lead
had no `sol_close_date` at all.

Audited every lead in all four campaigns against `REQUIRED`:

| Cause | Leads | Missing |
|---|---:|---|
| Moved wave 1 leads (A1 81, A2 164, A4 27) | 272 | every variable the angle needs |
| A2 leads pushed before 10-03 | 291 | `sol_line`, `sol_short` only |
| **Total, all already contacted** | **563** | |

The second group is a different mistake with the same consequence: `sol_line`
and `sol_short` were added on 10-03 when the owner asked for the solicitation
title, the A2 steps were changed to use them, and the 291 leads already in
flight were never backfilled. Their steps 2 and 3 have been going out with the
title slot empty ever since.

Repaired in two halves. The queue side is done: the 347 whose stored render
also lacked the two keys were recomputed with the **shipped** `solHeadline`
rather than a reimplementation, so they hold exactly what `job_assign` would
have written — 289 a real title, 58 the bare number, which is the documented
75% hit rate — and no pushed A2 row is missing `sol_line` any more. The
Instantly side took two passes — 563 PATCHes at the 20-request-a-minute rate
limit is about half an hour, and the first background job was stopped at a
28-minute cap I had set myself rather than the two hours allowed, after 470 of
them. Re-auditing rather than resuming from a log position found exactly 93
left (A2 66, A4 27); those patched clean. **Final audit: 1,925 leads across the
four campaigns, 0 missing a key from `REQUIRED`.** `job_push` sends the payload
on a confirmed move as well as on a create, so nothing new joins the set.

**The gate was only guarding one of the two ways in.** Rule 0.7 — no blank
variable reaches a reader — is asserted in `job_assign` and again in
`job_push`, and both assertions are on the create path. The move path was added
on 10-06 and bypassed both. Every angle variable in the programme was
guaranteed by a check that a new code path simply walked around.

### Day 12 — the measurement that was nearly wrong

The first audit reported 212 of 212 A1 leads broken, which was obviously false
— A1 has been getting replies that quote its copy. The script was checking a
`REQUIRED` map I had typed from memory, and A1's real keys are `agency_short`
and `contract_end_month`, not `fit_line`. Read off `_shared/outreach.ts`, the
count was 81. **694 would have been reported as broken on a guessed key list.**

### Day 12 — concentration, which is working correctly now

46 of today's 125 A2 emails named one solicitation, and that is the pace doing
its job rather than failing: ARPA-H-SOL-26-163 has 92 unsent rows and closes
10-18, so with the 8-day floor it had **two sending days** left. 92 over 2 is
46. The other 46 go tomorrow.

The pace can spread a cohort across the days it has; it cannot create days. A
cohort that matched late arrives with no runway, and the only remedy — refusing
the excess — means dropping it, which is worse. Worth watching rather than
fixing: this is the second 90-plus firm cohort in one NAICS inside a week.

### Day 12 — the rest

**A4's cap goes 45 to 50**, its true ceiling (8 mailboxes x 25, over 4 steps).
It was held back from 10-06 while the awards scanner had nothing to do; the
scan stamps aged out on schedule and the scanner wrote 32 signals on 10-07 and
8 on 10-08, so the brake comes off. 411 queued at 50 a day is 8 sending days
with the scanner refilling behind it.

The recompete scanner reached `still_unscanned: 0` at 20:00 — it has now walked
all 11,008 companies for the first time. A1's supply will thin until its 30-day
stamps start expiring.

Four replies, two machine and both correctly classified. Two humans, both
asking what this is: *"What is this regarding?"* (the broken one above) and
*"What are you offering to debreif?"* (A5). Neither counted positive and
neither is a decline — they are people who would answer a clear email. No new
positives; **seven are still waiting on a fulfilment answer**, oldest 09-25.

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 421 | 37 | 11.4 |
| A2 | 552 | 125 | 4.4 |
| A4 | 411 | 50 | 8.2 |
| A5 holdout | 2,143 | 75 | — |
| A5 generic | 830 | | — |

Holdout control 360 contacted against A2's 898. Bare solicitation numbers 15%
of queued A2 rows (82 of 552).

### Day 13 (10-09 sending) — clean, and a correction I owe the log

First fully clean day since the ramp. Every job 2xx. Push hit every cap exactly
— A1 37, A2 125, A4 50 (its new ceiling), A5 75. All 49 retired-campaign moves
queued, confirmed and recorded in-run, `moves_left_for_next_run` 0 on all three
runs, `blocked_duplicate_elsewhere` 0. The full audit across 2,212 leads:

| | Queue says | Campaign holds | Unclaimed | Missing | Blank variables |
|---|---:|---:|---:|---:|---:|
| A1 | 249 | 249 | 0 | 0 | 0 |
| A2 | 1,023 | 1,023 | 0 | 0 | 0 |
| A4 | 385 | 385 | 0 | 0 | 0 |
| A5 | 555 | 555 | 0 | 0 | 0 |

Bounce **0.94%**, 28 of 2,966, thirteenth day under the gate and the second
under 1%.

**THE CORRECTION.** This log and the daily routine have said for several days
that "seven positive replies are awaiting a fulfilment answer, the oldest from
09-25". That was wrong in two ways.

It was read off `outcomes.positive`, which mirrors Instantly's lead-interest
flag — something a person or Instantly's own model sets and can change. It read
7 on 10-07 and 5 today with no new data, because the flag moved. **A count that
can go down on its own is not a tally**, and I was quoting it as one.

And the premise was wrong. The reply desk built in the other session has been
answering them. Its ledger (`data/reply-desk.json`, 108 entries) says of the
ten replies that actually asked for something: **six sent** — Exergy, Document
Security Solutions, Stronghold, Thornton, WR-C, StériCert — and **four
drafted**: Staffing Etc, Mathematician Jr, Smith (Certified Surface
Inspection), Alden LG. One is `needs_human`: Cleveland (A2), whose question
was *"What is this regarding?"* in reply to the blank-variable email from
10-08 — so the one reply the desk cannot answer is one this programme caused.

So the standing item is not "seven unanswered since 09-25". It is: **one
`needs_human`, four drafts waiting to go out.** The routine now says to read
the ledger rather than count a flag.

### Day 13 — a seventh autoresponder shape

A bilingual out-of-office counted as a human reply: *"Bonjour, je serai de
retour au bureau le 13 octobre... Hi, I am out of the office and will return on
October 13."* Neither half matched — `i will be out of the office` wants "will
be", and `will be returning on` does not cover "will return on". Fourth of the
seven shapes whose only fault was a verb tense the pattern had not anticipated.
Three patterns added, including the French, and a case for a human who is away
and still answers, so the present-tense pattern cannot eat them.

### Day 13 — two scanners are now idle, both by design

`recompetes` wrote 0 on all six runs: `still_unscanned: 0`, and every company
is assigned, holds a live signal, or was scanned inside the 30-day window. It
has walked the whole universe once. `awards` is in the same state most runs.
Neither is broken and neither needs touching — A1 has 472 queued at 37 a day
(12.8 sending days) and A4 394 at 50 (7.9), and the 30-day and 21-day stamps
start expiring inside both windows.

What this does change is A2's share of the pool: `a2_left_close_date_full` rose
to **857** from 419, because the opportunities job keeps matching new
solicitations while the other two angles stop claiming companies.

### Day 13 — inventory

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 472 | 37 | 12.8 |
| A2 | 486 | 125 | 3.9 |
| A4 | 394 | 50 | 7.9 |
| A5 holdout | 2,153 | 75 | — |
| A5 generic | 891 | | — |

A2 base 537 contacted against speed 486. Holdout control 435 against A2's
1,023 — still the slower side but gaining 75 a day now that A5 is not starved.
45 of today's 125 A2 emails named one solicitation, the same short-runway
cohort arithmetic as 10-08. Bare solicitation numbers 14% of queued A2 rows (69
of 486).

### Day 14 (10-12 sending) — 99 rows died of an off-by-one between two clocks

Everything else was clean. All 17 jobs 2xx, every cap hit exactly (A1 37, A2
125, A4 50, A5 75), the three-way Instantly audit zero on all counts across
2,499 leads, bounce **0.97%** on the fourteenth day under the gate, and the
tightest concentration since the pace shipped — 16 of 125 on the largest
solicitation.

The one number out of place was `dropped_stale: 92` in the 06:50 run, against a
normal 0 to 9. It was a whole cohort dying at once, and the cause is two parts
of the system measuring the same thing differently.

`futureOk` compares a close date against **`Date.now()`**. `sendingDaysUntil`,
which sizes the close-date budget that admits an A2 row in the first place,
compares **midnight to midnight**. So for a solicitation closing 10-20, at a
06:50 push on 10-12:

| | says |
|---|---|
| Whole days out | **8** — at the floor |
| `futureOk` at 06:50 | **7.715** — under the floor |
| Sending days the budget counted | **1**, today |
| A2 rows dropped | **99** |

Every cohort has been promised a final day job_push would not spend, and this
one was relying on it. They are not recoverable: tomorrow they are 7 days out,
under the floor however it is measured. **99 firms with a live matched
solicitation will not hear from us about it.**

All three places now ask in whole days — the floor and the far edge of the
window in `job_push`, and the signal gate in `job_assign`, which was refusing
the same rows at 05:00 by the same arithmetic. Dates are what the copy says
("closes Oct 20") and what the budget counts, so dates are what gets checked.
57 queued rows sit one day above the floor tonight and would have hit that
boundary tomorrow; a new test pins the floor, the budget and the gate to each
other so they cannot drift apart again.

**This is the fifth instance of one shape of mistake.** The daily cap, the
solicitation pace, the push record, the lead render, and now the floor: each was
correct in the one place it was written and wrong against a second place that
had to agree with it. The rule the log has been accumulating — assert a
guarantee on every path that reaches the same place — extends to units. Two
correct calculations in different units are one bug.

### Day 14 — we sent 287 emails on a federal holiday

Found in an autoresponder: *"I will be out of the office Friday October 9th,
returning to work Tuesday October 13th **due to the federal holiday on Monday
October 12th**."*

Today was Columbus Day. The push cron is `0 6 * * 1-5` and knows about weekends
but not holidays, so a day's full cap — 287 contacts — went to federal
contractors on a day the agencies they sell to were shut. That is not a defect
and nothing is broken, but it is a wasted day of capacity against the one
audience for whom federal holidays are not ordinary days, and the expensive
ones are close: Thanksgiving (11-26 and the Friday after), Christmas, New Year.

Not changed unilaterally, because it is a judgement about timing rather than a
fault, and the harm cannot be measured from here — link tracking is off and the
reply samples are too small to separate a holiday from noise. The cheap version
is a list of federal dates that `job_push` returns early on, which also stops
the close-date budget counting them as sending days. Worth a decision before
the last week of November.

### Day 14 — replies, and a second reader who could not tell what we wanted

Nine replies since Friday, four machine and all four correctly classified. Two
new accepts, both drafted by the reply desk: *"I like Face Time then Emails
please send me your cell number"* (A4) and *"Yes I was aware. Sure send me some
info"* (A4).

Two declines, suppressed at person level: *"I don't have an interest"* and
*"I don't know you, you don't know me... I have no interest in paying someone
to find contracts for me. Please do not contact me again."*

And a third: *"I have no idea what your talking about....zero understanding"*
(A2). The quoted email was rendered correctly, so this is not the 10-08
blank-variable bug — it is a reader who read a correct email and could not tell
what was being offered. **Second one this week**, after *"What is this
regarding?"*, which was the broken one. I suppressed her and then reversed it:
the reply desk classified it a question and drafted an answer, and suppressing
someone who asked the programme something would stop the programme answering.

Two confused readers in five days, out of 28 human replies, is worth watching
rather than acting on — but the copy was already rewritten once for clarity on
the owner's instruction, and these are the smallest firms in the pool.

Reply desk ledger: **one `needs_human`** (still Cleveland, the 10-08 blank
email) and **nine drafted**, up from four on Friday. The drafts are the backlog
worth clearing — every one is someone who asked for the deliverable.

### Day 14 — inventory

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 585 | 37 | 15.8 |
| A2 | 600 | 125 | 4.8 |
| A4 | 418 | 50 | 8.4 |
| A5 holdout | — | 75 | — |
| A5 generic | 3,406 total A5 | | — |

A2 base 595 contacted against speed 553. Holdout control 510 against A2's
1,148. Bare solicitation numbers rose to 19.5% of queued A2 rows (117 of 600)
from 14%, which is new solicitations arriving with titles `solHeadline` will not
vouch for rather than anything changing in the code.

### Day 15 (10-13 sending) — the holdout experiment is readable, and it does not support the premise

Both arms have passed the sample the experiment was designed around. This is
the comparison the whole system was built to make, so here it is plainly.

| Arm | Contacted | Human replies | Rate |
|---|---:|---:|---:|
| A2 personalized (named solicitation, close date, fit line) | 1,273 | 16 | **1.26%** |
| A5 holdout — the SAME population, generic copy | 585 | 6 | **1.03%** |
| A5 generic — no signal at all | 928 | 14 | **1.51%** |

A2 against its own holdout: **z = 0.43, p = 0.67.** Indistinguishable. The
arm with no personalization at all has the highest rate of the three.

On the better metric — people who asked for the deliverable, which is what the
business actually sells — A2 has 4 accepts to all of A5's 2: 0.31% against
0.13%, **p = 0.30**. Also indistinguishable, though the direction favours A2.

**What is now ruled out:** that personalization doubles the reply rate. The
~440-per-arm target was sized to detect a doubling, and at 1,273 and 585 a
doubling would be visible. It is not there.

**What cannot be settled this way:** a difference of the size actually
observed. At 1.26% against 1.03%, confirming it at 80% power needs roughly
**33,000 contacts per arm** — 265 sending days at the current cap. That is not
a number this programme will reach, so no amount of further sending will turn
this into a clean answer.

Three honest caveats, because the headline is stark:

1. The holdout is not "no email". It gets A5's generic debrief question, which
   is a good email. This measures personalized copy against generic copy, not
   personalization against silence.
2. 16 replies and 6 replies are small absolute numbers. The confidence interval
   on each rate is wide.
3. Reply rate is not revenue. A2's accepts arrive attached to a live
   solicitation with a deadline; A5's arrive attached to nothing. Whether that
   converts differently downstream is not visible from here and is the only
   question that would actually settle the matter.

So the finding is not "turn A2 off". It is that **the expensive machinery —
solicitation scanning, NAICS matching, close-date budgets, per-solicitation
pacing, the whole render pipeline — has not bought a measurable reply-rate
advantage over a well-written generic question**, and the case for it now rests
entirely on what happens to those four accepts. That is a decision for the
owner, and the data to make it is downstream conversion, not more sending.

### Day 15 — the off-by-one fix did exactly what it should

`dropped_stale: 0` on all three push runs, against 92 yesterday. The cohort
that would have died: close 10-21, exactly 8 whole days out today, 145 rows —
**62 sent today, 0 dropped, 0 left waiting.** Every cap hit exactly (A1 37, A2
125, A4 50, A5 75), 31 moves queued and all 31 confirmed in-run, and the
three-way audit clean across 2,786 leads.

Bounce **0.82%** — 36 of 4,381, the lowest reading yet and the fifteenth day
under the gate.

### Day 15 — replies, and one match that was wrong

Nine replies, six machine and all six correctly classified, including two
shapes this log added patterns for last week (the future-tense leave notice and
the Titan Tech delegation) — they are being caught now rather than counted.

Three declines, suppressed at person level. One is worth keeping:

> Thanks but no thanks. **We don't make antennas.**

A2 matched Wheatstone to a solicitation outside what they actually do. The
copy hedges correctly — "on paper you clear the bar on NAICS 334220" — and on
paper they do, because that is the code they are registered under. This is the
inherent cost of NAICS matching rather than a bug, and the hedge is doing its
job, but it is the first reply to name it outright. One instance; worth
counting, not acting on.

### Day 15 — bare solicitation numbers are climbing

27% of queued A2 rows now render `sol_short` as the bare number, up from 19.5%
and 14% on the two previous days. The cause is not the code: sampling the
rejected titles shows they are the two cases `solHeadline` refuses on purpose
— ALL CAPS ("RENOVATE MILITARY FAMILY HOUSING TOWER 4511, CAMP COURTNEY",
"CONTRACTOR-OPERATED PARTS STORE (COPARS)") and over-length (110, 152, 200
characters, against a 90 limit).

So this is the incoming mix changing, not a regression. But over a quarter of
the queue now shows the "too computerized" look the owner objected to on 10-03,
and two of the three causes look addressable: an ALL CAPS title could be
title-cased if the acronym problem were solved, and a 200-character title could
be truncated at a clause boundary. Neither is free and both risk a worse render
than the bare number. Flagged rather than attempted.

### Day 15 — inventory

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 578 | 37 | 15.6 |
| A2 | 652 | 125 | 5.2 |
| A4 | 394 | 50 | 7.9 |
| A5 | 3,539 | 75 | — |

Reply desk: **one `needs_human`** (still Cleveland) and **nine drafted**,
unchanged from yesterday. Largest solicitation 15 of today's 125 A2 emails.

### Day 16 (10-14 sending) — green, and a narrow leak the detector cannot see

All 17 jobs 2xx, every cap exact (A1 37, A2 125, A4 50, A5 75), 31 moves all
confirmed in-run, the three-way audit clean across **3,073 leads**, one stale
drop, and bounce **0.81%** — 40 of 4,934, the lowest yet and the sixteenth day
under the gate. Largest solicitation 15 of 125.

Two replies, both human. One decline, suppressed. The other was *"I am not even
sure what you're talking about"* — the third of that shape in a week, so I read
the email rather than the counter. It was this:

> on paper **Woods Electric LLC** clears the bar on NAICS 238210
> **CLWTP FISMA Compliance** (140R4026Q0108), DOI, closes Oct 16

Josh Woods is an electrician in Big Pine Key. FISMA is the federal information
security statute. The solicitation is coded 238210 — electrical contractors —
because the work sits inside a water treatment plant, and he is registered
under 238210, so "on paper you clear the bar" is literally true and completely
useless. **His reply is the correct response to our email, not a confused one.**

Same shape as 10-13's *"we don't make antennas"*. Two in two days.

**But a sample says the matching is mostly sound, so the generalisation does
not hold.** Fourteen of today's A2 matches read by eye: an independent artist
(NAICS 711510) matched to an art-in-architecture project, a drilling firm to a
water treatment rehab, a plumbing contractor to reverse-osmosis modifications,
site-work firms to a wildlife water catchment. Those are good. The bad ones are
a tail, and NAICS is assigned to the *procurement* by a contracting officer,
not validated against the work — so the tail is inherent, and the "on paper"
hedge is what carries it. Counted, not acted on.

### Day 16 — isPersonName cannot see a stranger's name

Reading that sample turned up two company fields that are people: `Frye Rebecca
G` (contact Rebecca Frye) rendered **"your team"** — correct — and `Matthew
Foust`, whose contact is **Jacy Serva**, rendered *"on paper Matthew Foust
clears the bar"*.

That is the gap. `isPersonName` asks "is the company field THIS contact's
name?" and cannot ask "is it SOMEBODY's name?". Separating the live leaks from
the original September bug:

| | |
|---|---|
| Pre-fix, 09-23 to 09-29 | 7 rows — the known bug, repaired at the time |
| Post-fix leaks | **3** — `Comer Lphelps` / Sid Phelps (10-12), `Matthew Foust` / Jacy Serva (10-14), `Kathryn Johnson` / Robert Johnson (queued) |

Two sent, one caught before it went. The queued one is repaired to "your team".

**And a measurement caution worth recording.** My first pass at sizing this
used a regex for "two capitalised words, no corporate marker" and reported
**38**. Reading the 38 by eye, most are real companies — Banks Lawn Care,
Imperial Cleaning, Kiowa Tribe Of Oklahoma, Tazlina River Contractors. The real
number is 3. A crude filter over a name column produces a confident wrong
number, which is the same mistake as the `REQUIRED` list typed from memory on
10-08.

**Not fixed, because the fix is a judgement rather than a correction.** A pure
shape test (2-3 capitalised words, no marker) would catch Matthew Foust and
also turn Banks Lawn Care into "your team", losing real personalization. The
asymmetry favours over-triggering — "your team" to a real company is harmless,
naming a stranger is not — but it is still a trade, and there are two ways to
make it:

1. **A given-name test built from our own data.** The universe has 11,008
   `first_name` values. If the company field's first token appears among them,
   has no corporate marker and is at most three words, treat it as a person.
   Self-contained, testable, no external list. "Matthew" and "Kathryn" hit;
   "Imperial" and "Brandywine" do not.
2. **A trade-word stoplist** — Cleaning, Lawn, Engineering, Contractors. Open
   ended and needs maintaining.

(1) is the better shape. 3 rows in two weeks is the size of the problem, so it
is worth doing deliberately rather than at the end of a daily check.

### Day 16 — inventory and the open desk

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 588 | 37 | 15.9 |
| A2 | 699 | 125 | 5.6 |
| A4 | 383 | 50 | 7.7 |
| A5 | 3,706 | 75 | — |

Holdout control 660 contacted against A2's 1,398, so yesterday's reading is
firming rather than changing. Bare solicitation numbers 25% (178 of 699), level
with yesterday.

Reply desk: **one `needs_human`** (still Cleveland) and **ten drafted**, up
from nine. Six of the ten are accepts — people who asked for the deliverable —
and the oldest has been drafted since 10-06.

### Day 17 (10-15 sending) — green, and the warm leads are the bottleneck now

All 17 jobs 2xx, every cap exact (A1 37, A2 125, A4 50, A5 75), the three-way
audit clean across **3,360 leads**, two stale drops, and bounce **0.74%** — 42
of 5,652, the lowest yet and the seventeenth day under the gate. Two replies,
both declines, both suppressed.

Nothing in the machinery needs fixing. The thing that does need attention is
not a bug.

### Day 17 — eleven drafted replies are not going out

The reply desk's open items, by the date the reply arrived:

| Drafted since | Lead | Campaign | Category |
|---|---|---|---|
| 10-06 | kparks@kpcinc.com | C1 | accept |
| 10-06 | dporter@staffingetc.net | A2 | accept |
| 10-07 | alan@eyesonearth.org | A5 | accept |
| **10-08** | **gidcleveland@gmail.com** | A2 | **needs_human** |
| 10-08 | ameerah@mathjr.org | A5 | question |
| 10-09 | ads81460@gmail.com | A2 | accept |
| 10-09 | kalden@aldenlg.com | A4 | question |
| 10-12 | beni@monacomech.com | A4 | accept |
| 10-12 | precisionsepticandpumping@gmail.com | A4 | accept |
| 10-12 | alohacleaningexperts@gmail.com | A2 | question |
| 10-14 | jwoodselectric@gmail.com | A2 | question |

Plus one with no received date recorded. The count has gone **4 → 9 → 10 → 11
→ 12** across the week while `sent` has stayed at 9. Drafts are accumulating,
not clearing, and the oldest has been drafted for **nine days**.

Six of them are accepts — people who read a cold email and asked for the
deliverable. That is the entire output of seventeen days of sending, and it is
the one number in this programme that is not a proxy for anything. The desk is
built and run from another session and is not mine to touch, so this is a
report rather than a repair: **the constraint on this programme has moved from
the sending side to the answering side.** Nothing about more capacity, better
pacing or cleaner renders matters while these sit.

### Day 17 — A4's constraint has flipped from signals to mailboxes

The awards scanner came back hard, exactly as the 21-day stamps predicted,
starting a week earlier than my 10-21 estimate:

| Run | Signals written |
|---|---:|
| 09:45 | 128 |
| 15:45 | 97 |
| 21:45 | 10 |

Live `competitor_award` signals now **1,054**, against 248 on 10-06, with 283
of them on companies that have no assignment at all. A1's scanner has started
too — 31 written at 08:00 as its 30-day stamps began expiring.

So A4 is no longer supply-limited. Its queue is 342 at 50 a day, and 50 is the
hard ceiling of its 8 mailboxes over a 4-step sequence. A4 has the second-best
accept rate in the programme (3 of the 6 open accepts) and now has the signals
to feed more capacity, so if mailboxes are to move anywhere, A4 is where the
case is strongest. Not acted on — it is a reallocation decision, and A2's 20
boxes are the only place they would come from.

### Day 17 — the rest

`assign` wrote only 117 against 503 yesterday, with
`left_unassigned_at_ceiling: {A5: 408}` — A5's generic queue hit its ceiling
exactly (1,125 = 15 days x 75) for the first time. Working as designed:
generics are the least valuable sends and yield first.

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 565 | 37 | 15.3 |
| A2 | 611 | 125 | 4.9 |
| A4 | 342 | 50 | 6.8 |
| A5 | 3,686 | 75 | — |

Holdout control 735 contacted against A2's 1,523 — the 10-13 reading is firming
with every day, not shifting. Largest solicitation 29 of today's 125. Bare
solicitation numbers down to 20% (121 of 611) from 25%.

One reply was *"Please put us on a do not email list."* Allied Imperium Global
is the only row for that company, so suppressing the person is the whole of the
request, and nothing was inferred about anybody else — the person-level rule
and an explicit company-level request did not actually conflict here. Worth
noting that they could, on a company with several contacts, and that would be a
decision for the owner rather than a default.

### Day 18 (10-16 sending) — the best reply day, and the backlog grew with it

Thirteen replies, the most of any day. Eight machine, all eight correctly
classified. **Three new accepts** — *"Yes"* (A2), *"Sure"* (A4), *"Yes, I would
be interested"* (A2) — plus a fourth the desk also booked as an accept.

Every cap exact (A1 37, A2 125, A4 50, A5 75), the three-way audit clean across
**3,647 leads**, two stale drops, bounce **0.79%** on the eighteenth day under
the gate.

And the reply desk went **12 open to 16**. `sent` is still 9, unchanged for
eight days. Nine of the sixteen are accepts, and the oldest two have been
drafted since 10-06 — ten days.

| | 10-15 | 10-16 |
|---|---:|---:|
| Drafted | 11 | **15** |
| needs_human | 1 | 1 |
| Sent | 9 | **9** |

Yesterday's entry said the constraint had moved from sending to answering. A
day later the sending side produced its best result yet and the answering side
absorbed none of it. Nine firms have now asked for a deliverable and not had
one.

### Day 18 — opportunities hit WORKER_RESOURCE_LIMIT, and the trace said why

First 546 since the ranged-read fix on 09-29 — seventeen clean days. The 03:08
guarded retry succeeded, and the instrumentation answered the question in one
query, which is what it was built for:

| Stage | Failed 03:00 | Retry 03:08 |
|---|---:|---:|
| after_index | 2,728 ms, 15 MB | 1,714 ms, 15 MB |
| 65,536 records | 7,018 ms, 20 MB | 4,653 ms, 19 MB |
| after_stream | **died here** | 4,944 ms, 21 MB |

**Not memory.** Heap was flat at 19-21 MB in both, the same as every clean run
since 09-29. The failed run was roughly 50% slower at every checkpoint on
identical work and died in the last ~6,000 records of the stream. That is CPU
or a slow worker, which `WORKER_RESOURCE_LIMIT` also covers — the distinction
that took a week of misdiagnosis to learn in September and one query to settle
now. No change made.

### Day 18 — a reply that argues with the deadline-first sort

> We already submitted our bid for this opportunity.

A correct match — right firm, right solicitation, Hickman Wildlife Water
Catchment — that arrived after they had already bid. The disqualifier list was
no use to them by then.

`job_push` sorts deadline-first, which is what stops rows dying under the
8-day floor, so the rows that go out are the ones closest to closing. That is
right for not wasting a matched signal and wrong for being useful to the
reader, who wants the list while there is still time to act on it. One data
point against an ordering that exists for a measured reason (245 A2 rows died
of arrival-order on 09-30), so this is recorded rather than acted on. If a
second or third arrives, the question is whether the window's early end is
worth more than its late end.

### Day 18 — inventory

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 542 | 37 | 14.6 |
| A2 | 472 | 125 | 3.8 |
| A4 | 310 | 50 | 6.2 |
| A5 | 3,635 | 75 | — |

`assign` wrote 82 against yesterday's 117, with A5 at its ceiling again (223
left unassigned) and `a2_left_close_date_full` back up to 895. A2's queue is at
its thinnest since the ramp — 3.8 sending days — which is the close-date budget
refusing what cannot be sent in time rather than a supply problem.

### Days 19-20 — every rate in this document was divided by a junk number

The bounce rates reported here since launch — 1.61%, 1.62%, 1.24%, 1.34%,
0.79% — were computed as `bounced_count / contacted_count`, straight from
Instantly's lifetime campaign analytics. `contacted_count` is not a count of
people. It is not a count of anything that holds still.

A2 on 10-18, from one API response:

| Field | Value |
|---|---:|
| `leads_count` | 1,648 |
| `contacted_count` | 3,147 |
| `emails_sent_count` | 3,903 |

3,147 is larger than the number of leads in the campaign and smaller than the
number of emails sent. It cannot be unique people contacted, because a campaign
cannot contact more people than it holds. It is not a send counter, because it
is not the send count. And it is not a lagging copy of one: across the four
campaigns `contacted_count` rose **847 on Saturday 10-17**, a day the daily
series reports `sent: 0` for every campaign. A denominator that moves while
nothing is sent cannot carry a rate.

The daily series is self-consistent, which is why it is believed instead. Summed
over A2's whole life: daily `sent` 3,903, equal to `emails_sent_count` to the
digit. Daily `new_leads_contacted` 1,386 — the unique-people number the label
`contacted` was reaching for. And `leads_count` is confirmed against our own
books rather than trusted: 434 / 1,648 / 635 / 930 is exactly the count of
assignments at status `pushed` per angle, which is what the three-way audit
reconciles every day.

The honest numbers, for the whole programme:

| Angle | First emailed | Sent | Bounced | Per person | Per send | Pushed, not yet mailed |
|---|---:|---:|---:|---:|---:|---:|
| A1 | 398 | 975 | 4 | 1.01% | 0.41% | 36 |
| A2 | 1,386 | 3,903 | 26 | **1.88%** | 0.67% | 262 |
| A4 | 574 | 1,475 | 10 | 1.74% | 0.68% | 61 |
| A5 | 853 | 2,229 | 13 | 1.52% | 0.58% | 77 |
| **All** | **3,211** | **8,582** | **53** | **1.65%** | **0.62%** | **436** |

Both rates ship from now on, because they answer different questions. Per
person is how dead the list is, and it is what predicts the rest of the 11,008
pool. Per send is what a mailbox provider sees. The number this document has
been quoting, 0.73%, answers neither — it was 53 over a denominator that
corresponds to nothing.

**What this changes.** The claim "eighteen consecutive days under the 2% gate"
survives: 1.65% is under 2%. The claim that it was comfortably under does not.
A2 on its own is at 1.88%, twelve hundredths of a point from the gate, and A2
is the angle carrying the most volume and the whole close-date ramp. Nothing
was ever gated automatically on this number, so no decision was taken on it —
the damage is confined to what was reported, which is bad enough.

**And a third number nobody had.** 436 leads are pushed into Instantly and
have not yet received a first email; they sit in its own daily queue behind
`daily_max_leads`. Every report to date counted them as mailed. A2's 262 is
two days of its cap.

The reasoning that put rates over people rather than over sends was right and
is unchanged: follow-up steps inflate sends for reasons that have nothing to do
with the copy, so a rate over sends drifts down as a sequence rolls out. Only
the field claiming to be the people number has changed. Fixed in
`outreach-metrics` and in `instantly-baseline.mjs`, which froze the same junk
denominator into every weekly snapshot it has ever written.

### Days 19-20 — `outcomes.first_touch_at` holds the push, not the touch

Found while looking for a second source for the denominator above. Our own
table has a column for when a company was first emailed, and it is populated
for 3,645 of 3,647 rows — suspiciously exactly our pushed count, when Instantly
says only 3,211 have been emailed.

Measured: of 3,645 rows joined to their assignment, **3,556 have
`first_touch_at` within two minutes of `pushed_at`**. It is the push clock.

Two paths write it. `outreach-push` stamps `new Date()` at push time. `metrics`
writes the real first-send timestamp from the email feed — but only for
companies that replied, and only within the feed window it reads, so for almost
every row the push time stands. The column therefore means "when we handed the
lead over" for 97.6% of rows and "when the first email actually went out" for
the rest. One column, two meanings, no way to tell which from the value.

This is the shape this programme keeps producing: a value that was correct
while one path owned it, wrong once a second path reached the same place. The
A2 cap spending itself twice, the render guarantee asserted twice with both
assertions on the create path, the solicitation pace reset on every run — all
the same defect wearing different clothes. Nothing reads the column yet — grep finds no consumer
outside the writer itself — which is the only reason this is a note rather than
a repair. It is recorded now because the first cohort analysis keyed on "first
touch" will be wrong by up to the queue depth, and 436 leads deep is not a
rounding error. `assignments.pushed_at` is the honest push clock and should be
what any such query uses.

### Days 19-20 — the `positive` flag, scored against five real replies

Five human replies landed on 10-16. Read by eye against what Instantly's
`lt_interest_status` said about each:

| Reply | Flag | Truth |
|---|---|---|
| "Yes" | positive | **decline** — it answers our own "Want me to close this out?" |
| "Sure" | positive | accept |
| "At this time we are not interested" | not positive | decline |
| "Yes, I would be interested." | **not positive** | accept |
| "We already submitted our bid" | not positive | neither |

Two of five wrong, in both directions: a decline marked positive and an
unambiguous accept missed. The first is the more interesting failure — "Yes" is
positive or negative depending entirely on what was asked, and a close-out
question inverts it. No classifier reading the reply alone can get that right
without the outbound question beside it.

This is the flag that produced "seven positives awaiting answer since 09-25",
repeated here for days before it was corrected. It is not evidence. Accepts are
counted by reading the replies.

### Days 19-20 — inventory

| Angle | Queued | Cap | Sending days |
|---|---:|---:|---:|
| A1 | 546 | 37 | 14.8 |
| A2 | 620 | 125 | 5.0 |
| A4 | 326 | 50 | 6.5 |
| A5 | 3,797 | 75 | — |

No `job_push` run on either day, which is correct: the cron is `0 6 * * 1-5`
and both were weekend days. The daily series confirms it from the other side,
`sent: 0` on 10-17 for all four campaigns. The first send after this is Monday
10-19.

`assign` wrote 210 on 10-17 and 120 on 10-18, A5 at its ceiling both days (239
then 397 left unassigned) and `a2_left_close_date_full` easing from 751 to 683.
A2's queue has recovered from day 18's 3.8 sending days to 5.0 without any
change — the close-date budget letting through what the 30-day window admits.

**A4's awards scanner has refilled, four days ahead of the estimate.** It wrote
37 signals on 10-17 and 103 on 10-18 against 0 for the week before, with 15
NAICS/state pairs still unscanned at the end of today's run — the first time
that number has been non-zero since the walk completed. The day-9 note put the
refill at 10-21 to 10-26 from scan-stamp expiry; it started on 10-17. A4 is at
326 queued against a cap of 50, so the 45-vs-50 question that held it back is
now moot and the cap can stay where it is.

The three-way audit reads zero on all three counts for the twentieth
consecutive day: 3,647 leads in the campaigns, 3,647 in the database, 0
unclaimed, 0 missing, 0 rendering a blank variable.

### Days 19-20 — a null `status_code` is not a failure, and the retry knows that

Investigated and found to be nothing, recorded so it is not investigated again.
A manually fired run sat in `outreach.job_run` with `status_code` null and an
empty body and looked like a job that had vanished. It had been eight minutes.
`outreach-harvest` runs `*/10` and copies `net._http_response` into `job_run`;
the row settled at the next sweep with a 200.

Two properties worth knowing while reading that table:

**A null is normal for up to ten minutes after a fire.** The watcher that
chased this had a seven-minute limit, shorter than the sweep interval, so it
was guaranteed to give up before an answer existed. Any poll of `job_run` needs
to outlast the harvest, not the job.

**`retry_job_if_failed` does not depend on the harvest at all.** It reads
`coalesce(jr.status_code, r.status_code)` and joins `net._http_response`
itself, so an unswept row still reports its real status. `pg_net.ttl` is 6
hours against a 45-minute retry window, so the response is always still there
when the retry looks. That `coalesce` is load-bearing: without it a successful
job whose row had not been swept would read as failed and be re-run, and a
spurious `job_push` retry is exactly what spent 201 against a cap of 125 on
10-06.

### Day 20 — spike: can we fetch solicitation documents server-side?

The question was whether a proposal can be built for a lead who replies without
asking them to upload anything. The whole v2 pipeline starts from user uploads,
and the only SAM endpoint this programme uses is the entity API, so the premise
was that server-side document fetch was the blocking unknown. It is not a
blocker, and the thing that is one turned out to be somewhere else entirely.

**Documents are public and need no key.** Three sam.gov front-end endpoints,
unauthenticated, no login.gov, no API key, no quota:

```
/api/prod/opps/v2/opportunities/{noticeId}            metadata + full narrative
/api/prod/opps/v3/opportunities/{noticeId}/resources  attachment list
/api/prod/opps/v3/opportunities/resources/files/{resourceId}/download
```

The narrative text is inline in the first response at `description[0].body` as
HTML; there is no `/description` sub-path and asking for one 404s. The
attachment list carries `accessLevel`, `accessStatus`, `fileExists`, `size` and
`mimeType`, so a gated or missing file is visible before anything is downloaded.

And **we already hold the notice id**: `signals.source_url` is
`https://sam.gov/workspace/contract/opp/<32-hex>/view` for every `rfp_match`,
so there is no search step. This matters because the SAM Opportunities API
would have made the idea unaffordable — `SAM_API_KEY` returns 401 on every form
(recorded in `_shared/outreach.ts` since 09-21) and the working
`SAM_GOV_API_KEY` is noted there as ~10 Opportunities calls a day. The
unauthenticated path has neither limit.

**Measured against the 28 distinct solicitations named in real replies:**

| | Notices | |
|---|---:|---:|
| Documents fetched | 21 | 75.0% |
| Narrative text only (>= 1,500 chars) | 1 | 3.6% |
| Nothing to build from | 6 | 21.4% |

122 attachments listed, 121 public, **exactly one access-gated**. 116 of the 121
public files downloaded — 95.9% — for 167 MB of real pdf, docx and xlsx,
verified by magic bytes rather than by status code. The five misses were
individual files, not notices.

For **the six accepts that name a solicitation, four yield documents.** The two
that do not have no attachments at all: the notice is a short text posting, 224
and 357 characters, too thin for a compliance matrix.

**The actual blocker is the close date.** Of the 29 replies with a solicitation
attached, **4 are still open today**. The median gap from reply to close is
**6 days**, and four replies arrived *after* their solicitation had already
closed. Of the nine accepts, exactly one — Terra Umbris, closing 10-22 — is
still live on the thing they answered.

That last number was nearly reported as "one of nine is servable", which would
have been wrong. The opportunities job skips companies that already hold an
assignment (6,553 skipped on 10-18), so a zero in our signals table is our own
bookkeeping and not a statement about the market. Checked against live
solicitations in each company's NAICS instead: **seven of the nine have one to
three open right now**, closing 10-19 to 11-09. The backlog is servable, but
with a different solicitation than the one they replied to.

**What the replies say about building this automatically.** Three of the 23 A2
repliers told us the solicitation was irrelevant to them — "does not match our
product line", "nothing to do with what we could offer", "we don't make
antennas". A NAICS match is not a judgement that the work is biddable, so an
auto-generated proposal would hand those readers a confidently wrong document,
which is worse than sending nothing. Any such flow has to propose the
solicitation and have the reader confirm it, not assume it.

**Integration, for when this is built.** `process-solicitation` reads files
through `downloadDoc` against `v2_files` rows under an owner id, so the
server-side feed is: fetch, upload to the `v2-files` bucket under an owner,
insert `v2_files`, create `v2_submissions`, POST. Magic links are not missing
either — Supabase supports them and `signInWithOtp` is simply unwired in
`AuthContext`.

The design consequence is the six-day median: this cannot be a batch job over a
backlog. It has to fire within hours of a reply landing, which the queue-backed
pipeline can do, but which means the trigger belongs to the reply desk.

### Day 21 — all four angles on cap, and the concentration arithmetic checked

First day every angle landed exactly on its cap: A1 37, A2 125, A4 50, A5 75,
across three push runs. Two of the three stopped on the time budget and the
third finished with room, which is the continuation crons doing what they were
added for.

**A4 looked one over and was not.** Summing `per_angle` across the three runs
gives A4 51 against a cap of 50, and the 07:15 run reported only 49 already
pushed. The database says 50. That is the known and legitimate divergence: a
queued move spends the budget when it is queued and is recorded when it is
confirmed, so a move straddling two runs is counted once in each place at
different moments. The DB count is the one to trust, and it is on cap.

**53 of 125 on one solicitation, and that is correct.** RFQHT001426QE048, a
cohort of 107, closes 2026-10-28. The A2 floor is 8 days
(`A2_close_min_days`), so the last day it may be sent is 10-20, not 10-28 —
today is 9 days out and tomorrow is 8. Two sending days, 107 rows, allowance
`ceil(107/2) = 54`, sent 53, and the remaining 53 go tomorrow on the final day
where the pace deliberately uncaps. The arithmetic is the formula working, not
a fault; recorded here with the numbers so the next check does not re-derive
it. The 36 rows `held_for_solicitation_pace` in the 07:15 run are other
cohorts being paced correctly at the same time.

**Bounce, on the honest denominators:** 1.65% per person first-emailed and
0.57% per email sent, over 3,330 people and 9,654 sends. A4 1.86% and A2 1.85%
are the two closest to the 2% gate; nothing is near the 5% per-angle trip.

**The bare solicitation number has doubled.** 132 of 467 queued A2 rows render
`sol_short` as the bare number — 28.3%, against 14% on 10-09. `solHeadline`
refuses ALL CAPS and over-length titles on purpose, so this is the refusal
firing more often rather than a regression, but it has gone from one row in
seven to one in four and the copy reads materially worse for them: "DoD posted
SPE7M127U0795" against "DoD posted Hospital Communications Support
(RFQHT001426QE048)". Worth a decision on loosening the refusal rather than
leaving it to drift further.

**The wrong-match rate is now measurable: 5 of 51 human replies, 9.8%**, up
from 3 of 45. Today added "We don't do protein engineering" and "We're a cold
weather training company". A NAICS match is not a judgement that the work is
biddable, and this is the number that decides how a built proposal may be
offered — at one in ten, a proposal auto-sent on the match alone would be
confidently wrong for every tenth reader, which is worse than sending nothing.

Five human replies, all honoured by suppressing the person: one out of
business, two declines, two wrong-match declines, and one explicit stop
covering "all entities affiliated with GovHub". Each of the five is the only
contact at their company, so the person-not-company rule did not bite today —
checked rather than assumed. Three autoresponders were classified correctly,
including a "no longer working for" and two future-tense out-of-offices.

Reply desk: 1 `needs_human`, 15 `drafted`, `sent` still 9. Drafted has run
4 → 16 → 15 across eleven days while sent has not moved, so the queue is
accumulating answers nobody has released.

Three-way audit clean for the twenty-first consecutive day: 3,934 leads in the
campaigns, 3,934 in the database, 0 unclaimed, 0 missing, 0 rendering a blank
variable. All nine A2 required keys are populated across today's 125 pushes.

### Day 22 — "15 drafted" was overstating the backlog by six

Six of the eight accepts queued for a holding reply had already been answered,
and the ledger did not know. Caught by re-reading each thread before sending,
which is the desk's own rule and the reason it exists: *a duplicate reply to a
yes is worse than a missing one.*

On 2026-10-16 a holding note went out by hand from the Instantly inbox to
kparks@kpcinc.com, dporter@staffingetc.net, alan@eyesonearth.org,
ads81460@gmail.com, beni@monacomech.com and
precisionsepticandpumping@gmail.com — "sorry for the slow reply, we've had a
lot of demand on this". Sent outside the desk, so nothing wrote it back to
`data/reply-desk.json`, which still carries all six as `drafted` while its
`sent` counter sits at 9.

So the queue depth this log has been reporting is wrong in a specific way: the
ledger records what the DESK sent, not what the LEAD received. Of the 15
`drafted`, six are already answered, two are misclassified (Chp Solutions said
"Yes" to our own "want me to close this out?", Set-Apart said "We already
submitted our bid" — both tagged `accept` by the model), and two more are
genuinely unanswered accepts who replied on 10-16 and missed that batch:
kurt.marisa@human-domain.com and thomas.showman@gmail.com.

Two things follow. The daily check should stop quoting `drafted` as a backlog
without reading the threads behind it — the number is an upper bound, not a
count. And any sender other than the desk has to write back to the ledger or
re-read the thread first; this one re-reads, because writing to the desk is
another session's business.

The send itself is blocked in this session by the outbound-email permission and
is not done. The two messages are drafted and approved; the remaining step is
someone with send rights running them.

### Day 22 — the loosened renderer in production, and an accept the pipeline cannot serve

Second day with every angle exactly on cap: A1 37, A2 125, A4 50, A5 75. The
caps in the push bodies still read A4 50 because the raise to 55 landed after
the morning runs; it binds tomorrow. A4 summed to 51 across runs and the
database says 50 — the queued-move divergence again, same as 10-19.

Bounce 1.66% per person and 0.57% per send over 3,622 people and 10,491 sends.
A2 1.89% and A4 1.86% are still the two nearest the gate and neither moved
materially.

**The renderer change held.** The bare-number share is 10.2% of the queued A2
rows, where it was 28.3% before the fix, and the lines that went out today read
as intended: "Bonneville Lock and Dam - Navigation Lock 1 Bridge Replacement
(W9127N26BA024)", "Construction Contract Sources Sought (89233126NNA000150)",
"Hospital Communications Support (RFQHT001426QE048)". The two bare numbers in a
sample of ten were SPE7LX27U0239 and SPE7M127U0828 — both DLA parts stubs,
refused on purpose.

**Yesterday's concentration arithmetic predicted today exactly.** RFQHT001426QE048
closes 10-28; with an 8-day floor, today at 8 days out was its last sendable
day, and it sent precisely the 53 rows that yesterday's note said would carry
over. 53 of 125 again, and correct again, for the reason already written down.

**A2's queue is at 3.1 sending days**, its thinnest yet (3.7 on 10-18, 5.2 on
10-19). Not a fault — the close-date budget refusing what cannot be sent in
time — but it is the number to watch, because a queue under a day would start
costing sends rather than deferring them.

**An accept arrived that this pipeline cannot serve.** Dr. Bailey at Music
Ministry International, on A1: *"Please send over the information regarding the
potential pitfalls for the recompete bid; I would be interested in reviewing
your assessment."* Articulate, warm, and asking for exactly what the analysis
produces — a disqualifier list.

It is recorded in `outreach.proposal_accepts` and `stage_candidates` correctly
returns nothing for them, because A1 is the recompete angle: there is no open
solicitation to stage, and `live_sols` is 0. The staged-proposal flow is built
on a matched solicitation and A1 has none by construction. So the one thing this
reader asked for is the one thing the pipeline cannot hand them, and what they
want is a different deliverable — an assessment of a contract that is ending,
not a quotation for a solicitation that is open.

Worth deciding deliberately rather than letting it sit: either A1 accepts get a
recompete assessment built from the expiring contract, or they get matched to a
live solicitation in their NAICS and told so, or they are answered by hand. The
third is what happens today by default.

Two declines honoured by suppressing the person: "Not interested" and "Pls. do
not include me in your mailing list". Two autoresponders classified correctly,
one of them an out-of-office whose stated return date (29 August 2026) is
already two months past.

**The reply-desk ledger is now wrong about my own sends.** 16 `drafted`, 1
`needs_human`, `sent` still 9. kurt.marisa@human-domain.com and
thomas.showman@gmail.com both still read `drafted` although both were answered
on 10-20 from the Instantly mailbox. A bulk release of that queue would
double-send to exactly the two people who did get a reply. Same defect as the
six from 10-16, with the difference that this time it is a reply this session
sent. Any sender outside the desk has to write back to the ledger or the ledger
stops describing reality — re-reading the thread catches it at send time, but
only for whoever re-reads.

Three-way audit clean for the twenty-second consecutive day: 4,221 leads in the
campaigns, 4,221 in the database, 0 unclaimed, 0 missing, 0 blank-variable.

### Day 23 — the A1 recompete assessment, and what public award data can carry

Answered Dr. Bailey at Music Ministry International, who asked for "the
potential pitfalls for the recompete bid". Built from USASpending rather than
from the solicitation, because there is no solicitation: A1 fires on a contract
that is ending, and the follow-on RFQ has not posted. That is the whole
distinction between this and the A2 staged-proposal flow, and it turns out not
to be a limitation.

**The contract.** W9115126PA009, Army, FY26 Catholic Pastoral Life Coordinator,
$59,160, expiring 2027-01-29. Found by matching the recompete signal's
end_date and amount against their award history; our own signal payload carries
only the month and the agency.

**Pricing led the assessment, on the owner's instruction and because another
reader on this programme had already said "it always comes down to price". The
finding was sharper than expected and it is entirely public.** Their four
Catholic Pastoral Life Coordinator awards since 2024 run $21,852 (Fort Benning,
expiring the same day), $22,619 (BENELUX/SHAPE), $26,496 (USAG Bavaria) and
$59,160 (the expiring Texas one). Their own median for the role is $24,557.
Across all vendors there have been 17 such awards since 2024, $14,820 to
$94,800, median $25,992 — so the expiring contract sits at about 2.3x the
market median, and a contracting officer doing market research sees every one
of those figures.

The assessment says that without claiming it is overpriced: hours and scope
differ by installation and an "Administrative Pastoral Life Coordinator" is not
the same job. The point put to them is that this is the first question market
research raises and the answer has to be inside the quote.

**The competitive field is thin and includes individuals.** They hold 4 of the
17, more than any vendor; Family Tree Secured 3, Mack Global 2, the rest single
awards with at least two to what look like individuals rather than companies.
That is the real pricing floor: a sole practitioner's rate, which no company
carrying overhead beats on price alone.

**Two facts worth the lookup.** A company-lookup sam_entity call on their UEI
returned SAM active to 2027-07-28, which clears the award and removes a generic
worry rather than inventing one, plus Minority-Owned and Self Certified Small
Disadvantaged Business status. If the requirement comes out as a set-aside the
field of 17 narrows sharply and the price comparison changes with it. Neither
fact was in our database: `sam_expiration` was null and `enriched_at` never
set, because outreach-enrich has no cron.

**What this establishes.** An A1 accept can be served without a solicitation.
The deliverable is a market-position assessment from public award data, not a
proposal, and for a recompete it may be the more useful artifact: it is about
the question the contracting officer will ask, which no proposal can answer
after the fact. Worth building as its own path rather than treating A1 accepts
as cases the pipeline cannot reach.

Sent in-thread from e.knight@buildwithgovhub.com after the same staleness check
the reply desk uses. Nothing was written back to the desk's ledger, which still
does not know about this session's three sends.

## Day 24 (2026-10-21) — the audience runs out before the experiment finishes

**Everything green on the gates.** Bounce 1.64% over 3,899 contacted, the
twenty-fourth day under the 2% gate, and no angle over 5%: A1 1.06%, A2 1.75%,
A4 1.85%, A5 1.59%. All sixteen jobs 200/ok with no retry fired. The three push
runs summed onto cap for every angle — A1 37/37, A2 124/125, A4 55/55, A5 75/75
— and the Instantly audit read zero on all three questions across 4,512 leads,
which is now the expected result rather than a finding.

A cross-check worth keeping: the overview field `new_leads_contacted_count`
matched the daily-series sum exactly for all four campaigns. After the junk
denominator, the daily series was the only figure trusted for contacted; the
overview field is equivalent and one call instead of five.

**Both signal scanners came back to life, by design.** `recompetes` wrote 8, 4
and 1 across its runs and `awards` 43 and 12, after days of writing nothing with
`still_unscanned: 0`. The 30-day and 21-day scan stamps are expiring inside the
queue runway exactly as predicted, so the scanners are re-walking a universe
they had finished. Not a fault, and nothing to touch.

**The finding: the programme has under two weeks of audience left.** Every
company carries exactly one assignment, ever — 9,692 companies, 9,692
assignment rows, no company twice. So the universe is strictly consumed, and
nothing has added a company to it since 2026-10-03 (loaded in three batches on
09-21, 09-22 and 10-03, 11,168 rows).

Against 292 sends a day the non-holdout queue holds 2,203 rows, which is 7.5
days, and 1,322 companies have never been assigned behind it. Per angle, counting
the pools each can actually draw on:

| angle | queued | cap/day | days | fresh pool behind it |
|---|---|---|---|---|
| A1 | 463 | 37 | 12.5 | 108 companies with a recompete signal |
| A2 | 420 | 125 | 3.4 | 465 held on close date, recycling in → ~7 days |
| A4 | 194 | 55 | 3.5 | 127 companies with a competitor_award signal → ~5.8 days |
| A5 generic | 1,127 | 75 | 15.0 | 741 companies carrying no signal |

A4 is the one to watch: `assign` wrote it 5 rows today against 55 spent. There
are 1,218 unassigned competitor_award *signals*, which looks like plenty until
you count companies instead — only 127 of them sit on a company with no
assignment. A signal on an already-assigned company is unusable, because the
company has had its one email. Signal supply was never A4's constraint and is
not now; company supply is.

Nothing here is a bug. Signal-bearing companies already sort to the front of
`assign`, which was the fix for A4 starving once before. This is the audience
being finite, and it is a decision about where more companies come from rather
than something to repair.

**The A2 test cannot finish inside that runway.** Arms are past the ~440 per arm
the routine set: base 1,034, speed 988, A5 holdout control 1,035. Human reply
rates are 1.16%, 1.72% and 0.87%. None of the three differences clears
significance — speed against control is the widest at 0.85pp against a 0.50pp
standard error, z≈1.7, p≈0.09.

The ~440 threshold was calibrated for a larger effect than the ~1% reply rates
these angles actually produce. Confirming the gap now observed between speed and
control needs roughly 2,800 per arm at 80% power, which is 29 more days at A2's
current split — against under two weeks of audience. **At current caps the test
runs out of people before it can return an answer.** Either the caps rise, the
universe grows, or the test is called on the practical grounds that three arms
sitting inside noise after 3,000 sends is itself the finding.

**A4 named an aggregation bucket as a competitor, nine times.** Reading the
lines that went out, one A4 row told Global Power Group that Pacific Gas and
Electric had won in their space, and nine told small firms their competitor was
"Miscellaneous Foreign Awardees" — a USASpending aggregation bucket, not a
company. Three more signals were pending, one already a queued email.

No counter was wrong. The signal had a recipient, a city, an amount and an
agency, so it passed every gate including REQUIRED; the award was real and only
the name was not a company. This is item 8's whole justification: the bug is
invisible to every number and obvious in one line of prose.

Fixed in `outreach-signals` v29 with `notACompany()`, a list rather than a word
filter — "Miscellaneous Supply Company" and "Unknown Brewing Company" are real
firms a keyword match would discard, and both are in the 32-case test. The
pending signals are expired and the queued email dropped to `dropped_stale`,
which is retryable, so those companies take a different angle next run.

Left as a question rather than fixed: Lockheed Martin (16 sends), Dell Federal
Systems (13) and The Rand Corporation (6) are real companies that passed the
plausibility ceiling honestly, because that ceiling tests the *award* size
against the reader's scale, not the firm's. Whether "a firm like yours just won
this" survives naming a mega-prime is a copy judgement, not a bug.

**17.7% of A2 sends rendered a bare solicitation number, and the fix is
working.** Up from 10.2% after the backfill, but the cause is today's cohort:
18 of the 22 are DLA numbers (`SPE7M1`, `SPE7LX`, `SPE4A6`), and their titles
are `61--ADAPTER,POWER SUPPLY` and `48--VALVE,REGULATING,TEMPE` — FSC-prefixed
catalogue stubs truncated mid-word. The FSC rule refuses them correctly.

Measuring the nomenclature field shows hard truncation caps with spikes at 22
characters (212 rows) and 46 (59 rows, the ` IN REPAIR/MODIFICATION OF` form
cut to 19). "ADAPTER,POWER SUPPLY" at 20 is complete; "ABSORBER,AIRCRAFT A" at
19 is not, so length alone cannot tell them apart, and no cheap test separates
"ELECTRON" the real word from "ELECTRONIC" truncated.

Not attempted, and the reason is targeting rather than difficulty: these are
parts buys. The goods/services gate built on 10-20 exists because the proposal
product is for services bids, and 22 of 124 A2 sends today pitched proposal
drafting on a DLA parts RFQ. Polishing the headline would word a better email
for an offer that may not fit. **Whether A2 should send on FSC-prefixed parts
buys at all is the question, and it is the user's.**

**Replies.** Eight inbound since 10-20, five of them real. Dr. Bailey answered
the recompete assessment — "very helpful information to have as we prepare" —
and restated the commitment that still has nothing watching it: *"I look forward
to hearing from you once the solicitation is posted."* Nothing watches SAM for
W9115126PA009's successor. Quenten at J Jaqk wants the disqualifier list and
amendment alerts; Andrew Pregl answered "Yes, please!" to closing his out. Three
were autoresponders, correctly not counted.

Two suppressions applied, person only and never the company, per the standing
rule. Brandt McMillan asked to be unsubscribed. Ramsi Taylor's autoreply says he
has left Virtual Energy Solutions and refers inquiries to jblye@veschicago.com —
suppressed as a dead address with the referral recorded in the reason, and
neither person had a colleague in the universe to lose.

The reply desk now holds 20 drafted and 2 needs_human, five of them new today,
and still carries a second drafted reply to Bailey against a thread already
answered by hand. It has not marked this session's three sends.

**A column read as evidence that nothing writes.** `outcomes.substantive` is
NULL for all 4,512 rows and no function assigns it; `outreach-metrics` only
reads it, including in the recommendation rule at line 514, where
`r.substantive >= 2` is one of three triggers for "SCALE: raise caps". The rule
still fires on its other two triggers so nothing is currently blocked, but a
scaling decision has a dead input. Same shape as the junk denominator: a figure
consumed as though something populated it. Not fixed here because what counts as
substantive is a definition worth agreeing before it gates a cap increase, and
`positive` — the other trigger — mirrors the Instantly flag this routine already
says not to trust.

## 2026-10-23 — the A2 speed arm has been dead for 24 days

`verify-live-leads.mjs` reports the A2 arms every morning and the routine says
each arm needs roughly 440 contacts before a winner can be called. The speed
arm last received a lead on **2026-09-29**. It has been frozen at 58 while base
grew to 2,214 — zero speed pushes on every one of the last ten send days.

So the daily "do not call a winner, ~440 needed" has been reporting on a test
that stopped running three weeks ago. At zero per day it will never conclude.
Whether to restart the arm or retire the test is a decision about the
experiment, so nothing was changed here. The A5 holdout control is healthy by
contrast: 1,185 contacted against A2's 2,272, still the slower side and still
gaining.

This is the recurring bug shape wearing new clothes. The counter was right —
58 is 58 — and nobody read it as "stopped", because a small number that grows
slowly and a small number that has stopped growing look identical in a daily
line. The arm split needs an assertion that both arms moved today, not just a
count of where they stand.

## 2026-10-23 — "JV" was not on the initialism list, so the audit cried wolf daily

The live-lead audit failed every morning with 54 ALL-CAPS names across all four
angles. Every one of the 54 was the token `JV` — "Bay Marine JV LLC",
"King-Albert JV LLC", "Aici-Archirodon JV LLC". Zero were genuine shouts.

`INITIALISMS` in `scripts/outreach-tests/verify-live-leads.mjs` stripped LLC,
PLLC, LLP, PC, USA, II–IV and INC but not JV, which is how a joint venture
writes its own name. Added. The audit now passes clean on all four angles with
the lead counts matching `outreach.assignments` exactly.

The comment above that regex already described this exact failure from launch
morning, when "Retina Consultants Of Oklahoma PLLC" was reported as a defect.
It was one initialism short of being right. A check that fails every day over
correct data teaches everyone to scroll past it, which costs more than the
check was worth.

## 2026-10-23 — daily_caps A4 is 55, not 50

`outreach.config.daily_caps` reads `{"A1": 37, "A2": 125, "A4": 55, "A5": 75}`,
updated 2026-10-20 14:27. A4 has pushed exactly 55 on 10-21, 10-22 and 10-23,
and exactly 50 before that. The routine's stored context still says A4 50, so
three days of correct behaviour read as five-over-cap until config was checked.
All four angles land exactly ON cap; nothing is overshooting.

The cap rise shortened A4's runway: 122 sendable queued is 2.2 days at 55,
where it would be 2.4 at 50. A4 is now the angle nearest the ~2-day flag.

## 2026-10-26 — the A2 speed arm was never dead; the classifier was

The 10-23 entry above says the speed arm had been frozen at 58 since 09-29 and
asked whether to restart it or retire the test. Both arms are in fact running
and have been all along: **base 1,211, speed 1,186**, and both moved on every
send day of the week (10-26 55/70, 10-23 67/58, 10-22 55/70, 10-21 58/66,
10-20 63/62 — nothing on 10-24 or 10-25, which were the weekend).

`verify-live-leads.mjs` read the arm back out of the rendered prose, because
push strips `body_variant` before the lead reaches Instantly, so a live lead
carries only the copy. The speed line changed on 09-29 from "we turn the first
draft **around** in about an hour" to "first draft **back** in about an hour".
The test matched the retired wording and **everything that did not match fell
through to `base`** — so 1,128 live speed leads were counted as base, base read
2,214, and speed read the 58 that still carried the old sentence.

Two independent readings now agree: the audit reports
`arms {"base":1211,"speed":1186}` and `body_variant` on the assignment rows
gives the same split. Both arms are past the ~440 the routine asks for, and the
A5 holdout control is at 1,260. Still not calling a winner — that is a decision
about the experiment — but it is a live experiment with enough data, not a dead
one.

The fix is the shape of the lesson rather than a better regex. A classifier with
a fallback **cannot report its own ignorance**: every lead landed in some arm
whether or not the patterns still matched anything, so the arms always summed to
the lead count and the line always looked plausible. Both arms are now matched
explicitly, anything unrecognised is counted as `unclassified`, and an
unclassified row fails the audit. Removing the current speed phrase reproduces
the original defect exactly — `{"base":1211,"unclassified":1128,"speed":58}` —
where the old code printed `{"base":2214,"speed":58}` and passed.

This is the same recurring bug the 10-23 entry named, one level up. That entry
asked for "an assertion that both arms moved today". The deeper problem was that
the arm numbers were not measuring the arms at all.

## 2026-10-26 — the scanners are idle because the universe is spoken for

Both signal scanners report `naics_state_pairs: 0` and the routine's standing
context reads that as "idle BY DESIGN ... the 30-day and 21-day scan stamps
start expiring inside the current queue runway". The stamps have expired —
2,583 of 4,488 `competitor_award` rows are past their 21-day recheck — and the
scanners still produce nothing, because that was never the binding constraint.

`companiesToSkip` excludes three sets: companies with a live signal, companies
scanned recently, and **every company that already carries an assignment**. The
summary printed the first two and said nothing about the third. On 10-26 it was
**10,029 of 10,984 non-suppressed companies already assigned**, against 1,905
held by the recheck window. One company takes one angle for good, so an expiring
scan stamp cannot free any of those 10,029: the signal it might find is one
`job_assign` will never read.

Both scanners now report `already_assigned`. The awards dry run reads:

    "skipped_a2_covered": 262, "already_had_signal": 1058,
    "recently_scanned": 1905, "already_assigned": 10029

The two readings call for opposite decisions — wait for the windows, or go and
acquire more companies — and until today the summary carried no number that
could tell them apart.

**What this means for runway.** 985 non-suppressed companies are unassigned.
Daily burn is 292 (A1 37, A2 125, A4 55, A5 75). Inventory in sending days at
cap: **A4 1.96** (108 ready — under the ~2-day flag), **A2 2.19** (274),
**A1 9.92** (367), A5 51.3 (3,848, of which 2,795 is the holdout). A1+A2+A4 hold
749 between them and burn 217 a day, so the three angles that carry the
programme's reach have roughly three and a half days left. `assign` is not
holding anything back: `left_unassigned_at_ceiling` is 0 for A1, A2 and A4.

## 2026-10-26 — two of three "accepts" were people asking us to stop

The reply desk's model classified three replies as accepts on 10-26. Reading the
words, two of them are declines, and both were produced by the same mechanism:
our own step-4 line asks **"Want me to close this out?"**, so agreement with it
is a refusal.

- `chris.dcouto@agnisemi.ai` — "Sure. Please close this out."
- `luke.cawleythd@gmail.com` — "Yes - close it please, we do not provide Boiler
  services."

Scored `accept` on "Sure" and "Yes". `sync-proposal-accepts.mjs` writes nothing
without `--apply` and prints the quote for exactly this reason; applied blind,
both would have had an account provisioned and a first-draft proposal emailed to
them minutes after asking to be left alone. Both suppressed — **the person's row
only, with reason and date, no colleague affected**; neither company has a
sibling contact row.

The third, `cam@tgha.co` ("Sure, please recored a quick video"), is a genuine
accept and is now in `outreach.proposal_accepts`. Note what he agreed to is a
**video**; the pipeline builds a proposal. The send is manual, so that is a
human's call.

This is the failure the `proposal_accepts` migration was written to prevent,
and it is worth restating because the category flag keeps looking authoritative:
`outcomes.positive` and the desk's `category` are both model judgements, and a
"yes" is only as good as the question it answers. Seven autoresponder shapes and
now three "close this out" agreements have been miscounted as interest.

Also found: `luke.cawleythd@gmail.com` was pitched *Boiler Rental Montrose VAMC*
on NAICS 238220 and replied that his firm does not do boilers — the NAICS was
right and the work was not, which is what the relevance signal added on 10-26
exists to catch. And `chris.dcouto@agnisemi.ai` was addressed as "Gerard"
throughout, four emails, because that is the contact name on the lead.

## 2026-10-26 — 14 of the reply desk's 27 drafts have already been answered

`data/reply-desk.json` holds 27 `drafted` and 2 `needs_human`. **14 of the 27
drafts (13 distinct people) already had a reply** — the proposal pipeline
answered them in their own Instantly threads on 10-25 and 10-26, which is what
`docs/proposal-handovers.md` records. Sending those drafts would be a second
answer to the same inbound email.

Of the 2 `needs_human`, only one is genuinely waiting:
`john@truthintelligence.com` (10-21, "I don't believe I notice that. But
thanks!" — a polite non-answer to "Want me to close this out?", not a decline,
so no suppression). `gidcleveland@gmail.com` is marked `needs_human` since 10-08
but **was answered on 10-16**; the status is stale. That is the same lag the
routine warns about in the other direction, and it is the second time a count
taken from a status field has disagreed with the thread. The thread is the
record.

## 2026-10-26 — a move-leads job blocks creates in the same campaign

New Instantly behaviour, seen in the 06:50 push: after that run queued 33
`/leads/move` calls, a subsequent `/leads` create returned

    409 Conflict — There is a move-leads job in progress. You cannot add or
    remove leads from this campaign until the process is complete.

It cost one push (`sorensoninstallations@gmail.com`, correctly marked `failed`;
`apiCall` fails fast on a non-429 4xx rather than retrying a rejected payload).
The coupling is worth knowing: the more duplicates a run moves out of retired
campaigns, the likelier later creates in that campaign are rejected. It is
self-healing — the row stays ready and the next run takes it — but a morning
with a large move backlog will under-send by about the number of moves.

Unresolved from the same run: `per_angle` reported A4 39 where 35 rows recorded,
and the day's totals still landed exactly on cap (A1 37, A2 125, A4 55, A5 75)
because the budget reads the database rather than trusting the counter. Nothing
in the logs names a cause, every pushed row has a lead id and a `pushed_at`, the
campaign/queue audit is 0/0/0 across 5,388 leads, and the direction is the safe
one — over-counting `used` makes a run stop early. `recordPush` now checks its
writes and the summary carries `live_but_unrecorded`, so if it is a lost write
the next occurrence will say so instead of having to be reconstructed from
timestamps.

## 2026-10-27 — the audience is the binding constraint now, and it is days away

Yesterday's entry put A1+A2+A4 at roughly three and a half days. A day later the
picture is worse than that extrapolation, because the refill is falling as fast
as the inventory.

| angle | ready | cap | days | assigned today |
| --- | --- | --- | --- | --- |
| A4 | 74 | 55 | **1.35** | 21 |
| A2 | 235 | 125 | **1.88** | 87 |
| A1 | 330 | 37 | 8.92 | **0** |
| A5 | 3,871 | 75 | 51.6 | 98 (holdout) |

Unassigned non-suppressed companies: **821**, down from 985 yesterday and
falling ~164 a day against a 292/day burn. `left_unassigned_at_ceiling` is 0 for
A1, A2 and A4 — `assign` is not holding anything back, it cannot find more.

Two series matter more than the snapshot. **A1's daily assignment count** over
the last eight days: 9, 3, 4, 8, 0, 0, 3, **0**. A1 burns 37 a day and is being
fed about one. It is living entirely off a 330-row backlog, so it will keep
hitting cap for about nine days and then stop in a single step rather than
tapering. **`a2_left_close_date_full`**, the pool A2 draws from: 703, 465, 465,
565, 467, 371, 283, **104**. The routine's standing note reads a rise in this
number as "the pool growing, not a fault" — it has now fallen 85% in a week,
which is the same number read the other way and it is the one that matters.

At the last four days' average refill, A4 under-sends its cap in about two days,
A2 in four or five, and A1 in about nine. A5 holds 1,128 generic rows, 15 days
at cap, plus 2,818 holdout that are not for sending. Nothing is broken; the
programme is simply reaching the end of this universe. Acquiring companies is a
decision, so this is measured and not acted on.

## 2026-10-27 — a null error is not a write, which is what yesterday's counter asked

`live_but_unrecorded`, added yesterday to catch a push whose row never landed,
read 0 on all three runs today while A1 counted 20 against 19 recorded rows. The
counter was asking the one question that cannot fail: **an UPDATE that matches
no row is a successful statement.** Verified straight against the project —

    PATCH /assignments?id=eq.<nonexistent>   ->  204, Content-Range: */0
    PATCH /assignments?id=eq.<real row>      ->  204, Content-Range: 0-0/1

so PostgREST reports no error and supabase-js hands back `{error: null}`. The
check was as blind as the dropped error objects it replaced, just louder about
it. The row count is in the same response, costs a header to ask for, and is the
only answer that means "the database now says this person was emailed". A record
is now a match of exactly one, and error and no-match are logged apart because
the causes differ: the database refusing a write, against the row not being
there to write to.

Worth naming the shape, because it is the second instance in two days from the
same hand: **a check whose negative answer is unreachable proves nothing by
staying silent.** The A2 arm classifier defaulted unrecognised copy to `base`,
so the arms always summed and always looked plausible; this counter only ever
saw an error object, so it always read zero. Both were written as guards and
both were decorative. The test for the next one: what exact input makes it fire,
and has that input ever occurred?

The per_angle gap itself is still unexplained — 1 on A1 today, 4 on A4
yesterday. It is not a lost write and not a failed one, every pushed row has a
lead id and a `pushed_at`, the audit is 0/0/0 across 5,680 leads, and the day's
totals land exactly on cap because the budget reads the database. The next
occurrence will now distinguish a no-match from an error, which is the one thing
it could not do before.

## 2026-10-27 — the first reply to a pipeline-built proposal

Of the 17 proposals delivered in-thread on 10-25 and 10-26, **one recipient has
replied**: Dr. Bailey at Music Ministry International, on the Chaplin Priest
Services draft (N0018927QW013, NAVSUP, closes 23 November) —

> Thank you for this information. I am traveling this week for site visits but
> will review it soon and send feedback and questions.

Engaged, no decline, nothing to answer yet. The other 16 are silent after one to
two days, with no bounce, complaint or decline among them. The desk has it as
`needs_human`, which is right — it needs no automated reply.

One methodological note, because it nearly went in this file as "nobody
replied": the first pass of that check read 0 of 17. `sent_at` comes out of
Postgres as `2026-10-25 18:25:37+00`, and appending `Z` to it produces an
invalid date, so every comparison against it was false. A query that answers
"none" deserves the same suspicion as one that answers "all".

## 2026-10-27 — checked and not a fault

Three things that looked like defects and are not, recorded so they are not
re-investigated:

**`Repair KIT, Mechanical Transmi`** went out to a real reader, truncated
mid-word at exactly 30 characters, which looks like a hard cap of ours. It is
not: sam.gov's own title for 70ZU0327Q50201B00 is `REPAIR KIT, MECHANICAL
TRANSMI`, 30 characters, truncated at source. Title lengths across the sent A2
rows are 13, 31, 39, 43, 47, 51, 70, 88 — no cap of ours exists. The 13-length
group of 518 rows is the bare-solicitation-number case, not a truncation.

**Concentration** was 18 of 125 on the top solicitation today, against 45
yesterday. `sol_short` renders as the bare number on 13.6% (17 of 125), back at
its ~14% baseline from 10.4% yesterday; it moves with the mix of solicitations
that carry a usable short title.

**Two non-200s in `job_health`**, both at 19:01–19:02 and both from another
session working by hand: six concurrent `stage` fires, of which one returned a
cold-start `BOOT_ERROR` 503 while five succeeded, and a `signals-boot` probe
that returned its own validation error, `pass ?job=recompetes|opportunities|
awards`. Every scheduled `:22` stage run since is 200. No guarded retry fired
anywhere today.

## 2026-10-27 — Tgha has no biddable notice, and no evidence to widen on

`cam@tgha.co` is the one genuine accept of 10-26 and is in `proposal_accepts`,
but `stage` has reported `no open biddable notice in NAICS` on every run since.
That verdict is correct: NAICS **483212** (inland water passenger
transportation) has **zero** open biddable notices in all of SAM.

Widening to the 4-digit prefix 4832 finds exactly one open and otherwise usable
notice, HTC71127RE117, "Scheduled Fuel Barge Transportation Service in Gulf",
closing 9 November — comfortably past the 10-day floor. It was **not** taken.
4832 freight is not 483212 passenger, and the `search_naics_codes` mechanism
exists to widen on *evidence* from the company itself; Tgha has no domain and no
`site_text`, so there is none. The same reasoning left Eyes On Earth unserved on
10-26 rather than assuming 541620.

What he actually asked for is a **video** ("Sure, please recored a quick
video"), not a proposal, so the pipeline was never the right answer for him. He
needs a human reply.

## 2026-10-28 — A4 runs out tomorrow morning, and the A2 pool is empty

The projection in the 10-27 entry said A4 would under-send its cap "in about two
days". It happens tomorrow.

| angle | 10-26 | 10-27 | **10-28** | cap | assigned today |
| --- | --- | --- | --- | --- | --- |
| A4 | 1.96 | 1.35 | **0.36** (20 ready) | 55 | **1** |
| A2 | 2.19 | 1.88 | **1.38** (173 ready) | 125 | 63 |
| A1 | 9.92 | 8.92 | 7.92 (293 ready) | 37 | **0** |
| A5 | 51.3 | 51.6 | 51.6 | 75 | 71 (holdout) |

**A4 sends 20 of 55 tomorrow** and misses by 35. **`a2_left_close_date_full` is
0** — the pool A2 draws from is exhausted, so its 173 rows are 1.4 days with
nothing behind them. A1 was assigned nothing for the fifth time in nine days and
is coasting on a backlog that ends in about eight. Unassigned non-suppressed
companies: 687, from 821 yesterday and 985 the day before.

The cleanest measure is the `opportunities` job's own `written` count, which is
A2's entire signal supply, one value a day:

    803  780  756  545  645  592  497  382  287  133
    10-19 ------------------------------------> 10-28

Halving roughly every three days. Today's run also reports
`skipped_already_assigned: 6737` of 6,870 companies matched to a live
solicitation — the signals are being found, there is just almost nobody left who
can use one. Every angle's `left_unassigned_at_ceiling` is 0 except A5's, so
nothing is being held back by a ceiling.

Today also brought the first `opportunities` failure in ten days:
`replace_signals(rfp_match): canceling statement due to statement timeout` at
03:00, on 6,870 incoming rows against a 9,755-row rfp_match table. **The guarded
retry fired at 03:08 and succeeded**, which is what it is for, so nothing was
changed. If it recurs the replace needs batching — noting it here so the second
occurrence is recognised as a pattern rather than investigated fresh.

## 2026-10-28 — the 409 was marking good rows terminal

Yesterday's entry recorded Instantly's `409 There is a move-leads job in
progress` as self-healing. That was wrong, and the reason is worth keeping.

The 409 scales with the moves the run makes itself: **33 moves cost 1 create on
10-26, 58 moves cost 6 today.** Each one was written `status = 'failed'`, and
push only ever reads `ready`/`approved`, so a failed row comes back only if
`job_assign` notices it is RETRYABLE *and finds the company a fresh signal*.
That caveat is doing all the work. It rescued the single 10-26 case
(`sorensoninstallations@gmail.com`, failed 10-26, pushed 10-27 06:51) because a
fresh signal still existed then. With `a2_left_close_date_full` at 0 and 687
companies unassigned, it will not rescue today's six.

So a transient 409 now leaves the row `ready` and is counted as
`deferred_still_ready`, separately from `failed` — six deferred contacts should
not read as six broken rows. The six from this morning were restored to `ready`
by hand: each had a null `pushed_at` and null `instantly_lead_id`, and none
appeared in any campaign in the day's audit, so the create was genuinely blocked
rather than half-completed.

The general shape, which is the fourth variant of the recurring bug: **a
recovery path that depends on a resource the system is running out of is not a
recovery path.** It tested fine while signals were plentiful. Nothing about the
409 handling changed between 10-26 and today; what changed was the supply that
made it survivable.

## 2026-10-28 — a clean day for the two counters added this week

First day since the push counters were added where **`per_angle` matches the
database exactly on every angle** — A1 37, A2 125, A4 55, A5 75, with the 07:15
run's `already_pushed_today_before_this_run` agreeing on all four. The gaps were
4 on A4 (10-26) and 1 on A1 (10-27); today, none.

`live_but_unrecorded` read 0, and today that zero carries information, because
since yesterday it requires a match of exactly one row rather than merely a null
error. A zero from a check whose negative answer is reachable is worth something;
the same zero on 10-27 was not.

## 2026-10-28 — one new accept, and his solicitation closes Friday

`mike@eighty2degrees.com` (Eighty2degrees LLC, A2) replied thirteen minutes
after the email, answering "Want me to draft this one?" with

> Yes, I would be interested. Open to exploring this possibility.

An unambiguous accept, and checked against the question it answers rather than
scored on the word "yes" — which is the lesson of 10-26, when two "sure, please
close this out" refusals were classified as accepts. Recorded in
`outreach.proposal_accepts`.

`stage_candidates()` holds him against **the exact solicitation he said yes to**,
140LL027Q0005, DOI, Signage Project for Garnet Hill Recreation Area — which
**closes 30 October**. The 10-day floor applies to the backlog search, not to a
notice the person has explicitly accepted, so the build will proceed. But the
send is manual, so his proposal is worth two days and then nothing.

Still waiting, unchanged: `john@truthintelligence.com` (10-21) is the only
genuinely unanswered `needs_human`; Bill Bailey's 10-27 entry is his engaged "I
will review it soon and send feedback" and needs no reply.
`kparks@kpcinc.com` now carries **two** `drafted` entries and is suppressed —
already on the do-not-send table in `proposal-handovers.md`.

## 2026-10-28 — checked and not a fault

`cdf5678@myctl.net` shows `John Beckett` as its company name on the assignment,
which is the person-name shape that produced the 10-01 "what would get Brenda
Unrein's recompete bid tossed" email. The guard is working: the lead Instantly
actually holds carries `company_name: "your team"`, and the payload's
`companyName` is `"your team"` too. The real name stays on the assignment on
purpose, because that is the record a human reads.

Concentration was 20 of 125 on the top solicitation, and `sol_short` renders as
the bare number on 8.8% (11 of 125), the lowest yet — 13.6% yesterday, 14% on
10-09.

### The number behind all of it: 20 companies of refill, and none for A4

Measured after the entry above, and it reframes the inventory table. Of the 687
unassigned non-suppressed companies, the number holding a **live, usable signal**
is:

| signal | angle | unassigned companies holding one |
| --- | --- | --- |
| `rfp_match` | A2 | **14** |
| `recompete` | A1 | **6** |
| `competitor_award` | A4 | **0** |

A4 holds 1,397 `new` competitor_award signals and not one of them belongs to an
unassigned company. Its scanner confirms there is nothing left to look at —
`naics_state_pairs: 0`, `already_assigned: 10,327`, `written: 0` on every run
today. **A4 has no refill mechanism at all: 20 more sends, then zero**, unless
companies are added or it is pointed at a different signal.

The other 667 unassigned companies hold no live signal. They are not lost — a
signal appears for them when a matching solicitation posts, which is what
`opportunities` does each morning, and today that produced 133. So the
programme's real daily capacity is no longer the 292 of the caps; it is the
`written` count, 133 and halving every three days or so. A5 can still use those
667 directly, because A5 needs no signal.

That is the honest statement of the constraint: the caps describe what the
mailboxes could send, and have stopped describing what the audience can supply.

## 2026-10-29 — the handover handed people a credential that died in an hour

The `c=` parameter in every proposal email is a Supabase magiclink OTP, redeemed
by `OpenProposal.tsx` through `verifyOtp`, and for a first-time lead it is the
only way in. The project's `mailer_otp_exp` was **3600**. So every handover sent
somebody a passcode that stopped working sixty minutes later, and the email said
nothing about expiry at all.

Noel Elman at GearJump is the confirmed case. Draft sent 10-28 13:56, reply
10-28 21:53:

> I still don't understand what this is about (**the link doesn't work
> w/passcode**.) I am on a tight deadline right now. Can we discuss next week?

Eight hours, so the code had been dead for seven of them. `OpenProposal.tsx`
already anticipated this exact failure in its own copy — "It may have expired,
reply to the email and we will send a new one" — but **nothing mints a new
one**. The lead does as instructed, the reply lands in the desk queue as a
question, and the lead stays locked out.

Now 21600, six hours, and the body says so: *"It works for six hours. After
that, reply here and I will send a new one."* Six rather than longer because
the window is a real security property, and a stated six hours the reader can
plan around beats a silent twenty four.

**What this does not tell us is how many others hit it.** The obvious measure,
`auth.users.last_sign_in_at`, is useless here: every value sits a few minutes
*before* its own send, because the pipeline mints a JWT from `lead_user_id` to
call the worker routes, so the column records our own service sign-ins and not
the prospect's. It cannot distinguish a lead who got in from one who never
tried. The 10-28 entry's "16 silent recipients, no declines" therefore stands as
written — silence, cause unknown — and must not be upgraded into "16 people were
locked out", which is what the expiry makes tempting to assume.

### Three copies of one number

`LOGIN_CODE_HOURS` in `proposal-reply.ts`, the prose in the body, and Supabase's
`mailer_otp_exp`. The prose is keyed off the constant through `HOURS_IN_WORDS`,
so the words cannot drift from the digit, and three guards cover the pair: the
body states the declared lifetime, the lifetime is spelled out rather than left
as digits, and the constant stays inside a plausible OTP window. Raising the
constant past the word map fails on the digit leak; removing the sentence fails
all three copy assertions. Both verified.

The third copy is project config and a test cannot read it, so the constant's
comment carries that obligation explicitly. This is the same shape as the A2 arm
classifier and the `live_but_unrecorded` counter: a value that is right until a
second place depends on it.

## 2026-10-29 — the staged login code was stale on all 24 sends

The send mints a fresh OTP, because `generate_link` is what produces the code,
and wrote it only to `proposal_sends`. `staged_proposals.login_code` kept
whatever staging minted hours or days earlier, and `login_sent_at` was never
stamped at all.

    lead                      emailed   staged row   agree
    mike@eighty2degrees.com   133423    143233       no
    noel@gearjumptech.com     512676    773274       no

Every send since the first carried that mismatch. Nothing user-facing read the
column — it is on no admin page — so the exposure was to anyone querying the
database directly to help a lead in, who would have read out a code
`generate_link` had already invalidated. The send now syncs the staged row, and
all 24 existing rows were repaired from `proposal_sends`, which held the truth
the whole time.

## 2026-10-29 — pricing, stated

`$129/month`, 14-day free trial, and the trial is the whole catalogue: every
federal, state and local solicitation matched to the company's NAICS codes.
Recorded here because Nick Athanassov at TechSystems answered a draft offer
with one word, "Price?", and nothing in this repository or the pipeline had an
answer to give him.

## 2026-10-29 — "Hi Tonie, posted and . It closes . ." went out again

One real person got the 10-08 blank-variable email today, at 13:34. The cause
is the 10-08 cause and the fix for it was in place; the fix had a window in it.

A move carries the lead and not the render. `/leads/move` changes which campaign
a lead sits in and nothing else, so a wave 1 lead arrives in A2 still holding
`segment`, `new_awards` and `total_obligated` and none of A2's nine variables.
On 10-08 that was fixed by PATCHing the lead in the move-confirmation pass —
which runs **after** the move. The move lands within seconds into a live
campaign that sends on its own schedule, so the patch was racing Instantly, and
the race was invisible for three weeks because every move got confirmed inside
its own run.

Today's 07:15 run reported:

    "moves_queued_from_retired_campaign": 1,
    "moves_left_for_next_run": 1

Six hours later Instantly sent the email. The counter said it. I read that line
this morning and wrote "mv_left: 1 — one move unconfirmed, will be picked up
next run. Fine." It was not fine, and the code comment above the confirmation
pass had already explained why in the 10-07 tense: "the move lands within
seconds and the lead is then in a LIVE campaign, so Instantly emails it
immediately."

The assignment row held a complete, correct render the entire time —
`sol_line`, `sol_close_date` "Nov 6", all nine keys. Nothing was wrong with what
we built. It simply never reached the lead.

**Fixed by reordering**: the PATCH now happens *before* the move, while the lead
still sits in the paused source campaign where it is sending nothing. `apiCall`
throws on failure, so a lead we cannot render is a lead we do not move. The
confirmation pass still patches, idempotently, because this guarantee has now
failed twice and the second belt is cheap.

The live lead was repaired by hand: ten variables patched onto it from its
assignment, the row marked pushed, an outcomes row written. The audit went
1 unclaimed / 1 blank → **0/0/0 across 6,224 leads** after the repair.

The lesson is about the counter, not the code. `moves_left_for_next_run` is the
only field on that summary that reports a live lead in a wrong state, and it
reads like bookkeeping. A field whose non-zero value means "a person is being
emailed something broken right now" should not sit in a list of nine other
counters that mean nothing of the kind.

## 2026-10-29 — A4 is out, and the opportunities job is why today's zero is not only exhaustion

A4 sent **20 of 55** this morning and has **0 ready**. A2 has 52, which is 0.42
days. A1 has 256, about seven days. Today's `assign` run read
`considered: 687, written: 0` — nothing on any angle — with
`left_unassigned_at_ceiling: {A5: 687}`, so every remaining company is
A5-eligible and A5 is correctly at its own queue ceiling.

But today's zero is not purely audience. **`outreach-opportunities` failed all
three times** — 03:00, the 03:08 retry and the 04:30 retry — every one
`replace_signals(rfp_match): canceling statement due to statement timeout`. It
failed once on 10-28 and the retry saved it; the 10-28 entry said "if it recurs
the replace needs batching", and it recurred the next day. That job is the only
source of rfp_match signals, so A2 got no supply at all today.

The cause is in `outreach.replace_signals`. Its temp table carries no index and
no statistics, and two statements join against it:

    delete from _incoming using outreach.assignments ...      (6,870 x 10,327)
    delete from outreach.signals where exists (select 1 from _incoming ...)

The second is a correlated subquery evaluated against an unindexed,
never-analysed temp table for every candidate row in a signals table holding
9,755 rfp_match rows. With no stats the planner has no reason to hash it, so it
degrades to nested loops that got slower every day as both sides grew. Nothing
about the function changed; the data did, which is why it worked for weeks and
then stopped.

An index on `_incoming (company_id)` plus `analyze _incoming` is written as
migration `20261029180000_replace_signals_index.sql` and is **not yet applied**
— the migration tool put a confirmation prompt to the operator and timed out
unanswered. Until it is applied A2 has no signal supply.

What remains after that: of 687 unassigned companies, those holding a live
usable signal are 14 `rfp_match` and 6 `recompete`, and the 14 have one and four
days of validity left, under A2's eight-day floor. So A2 correctly refuses them.
The exhaustion is real; today's total zero was this job on top of it.

## 2026-10-29 — the 409 fix earned its keep on day one

`deferred_still_ready` read 4 at 06:00 and 9 at 06:50, matching `failed`
exactly, against 107 moves queued across the two runs. Thirteen contacts that
would have been written `status = 'failed'` yesterday — effectively terminal,
recoverable only if `job_assign` found the company a fresh signal, which is the
resource that has run out — stayed `ready` and are still sendable.
`outreach.assignments` holds **zero** rows in `failed` status.

The 409 scales with moves exactly as predicted: 33 moves cost 1 create on 10-26,
58 cost 6 on 10-28, 107 cost 13 today.

## 2026-10-29 — the first substantive reply to a proposal is a no on the work and a yes on the product

Mike Englert at Eighty2degrees, sent a first draft at 13:44 against the
solicitation he had accepted, replied at 17:11:

> Thanks for sharing this example of how your business works! Very
> compelling... However, when we come across projects like this, we tend to stay
> away from any that involve fabrication (as this one does)... I'm sorry I
> didn't notice that component in this RFP earlier. We are primarily a design
> studio... We don't do the printing or fabrication.

The reply desk classified it `not_interested`. Read as written it is the
opposite: the proposal is called compelling, he apologises for missing the
fabrication component himself, and he never asks us to stop. **He is not
suppressed**, and suppressing him on that label would have ended the warmest
lead the pipeline has produced.

This is the 10-26 error inverted. There, two "sure, please close this out"
refusals were scored `accept` on the word "sure". Here an engaged, complimentary
reply is scored `not_interested` because it declines the job. The label tracks
the solicitation; the relationship is in the prose.

It also found a real relevance miss. NAICS 541430 is graphic design, the notice
was "Signage Project for Garnet Hill Recreation Area", and the title reads like
design work while the scope is fabrication. The relevance signal added on 10-26
scores title words against company vocabulary and had no way to see that, and
neither did he until he opened it. A design studio in 541430 wants the design
notices in that code and not the sign-making ones, which is a distinction no
NAICS code carries.

## 2026-10-29 — replies and suppressions

Five replies today. `needs_human` unchanged at 3, `drafted` 33.

| lead | text | action |
| --- | --- | --- |
| `joseperez6339.jp@gmail.com` | "Stop" | **suppressed**, person only |
| `bill@srtechsys.com` | "Sure. Please share with me." to "Want me to send it?" | genuine accept, written to `proposal_accepts` |
| `mike@eighty2degrees.com` | compelling, but declines fabrication work | **not** suppressed, see above |
| `brejones@martinez.build`, `ivan.mills@blacksea.tech` | autoresponders | no action |

Bill's company record is named **"Irsa Umar"** — a person's name, and not even
his; he signs as Bill Ash, Federal Sales Manager. The person-name guard caught
it, which is why his email opened "Hi Bill" and named no company.

Clean elsewhere: bounce 0.652% overall (94/14,421), nothing near the gates; both
A2 arms moved (base 57, speed 63) to 1,389 and 1,378 against a control of 1,485;
concentration 20 of 120 on the top solicitation; `sol_short` bare on 8.3%.
Still no recorded proposal opens — the tracking shipped at 15:00 today and the
table is empty, which is the true state rather than a gap.

## 2026-10-30 — the signal write was never slow; the argument was

`replace_signals(rfp_match)` had been timing out since 10-28 and A2's only
signal supply was blocked. It is fixed, and the route there is worth recording
because I got the diagnosis wrong twice and shipped once on a wrong one.

**First diagnosis, wrong.** The temp table carried no index and no statistics
while two statements joined it against 10,327 assignments and 9,755 signals,
one of them a correlated `exists`. That reads like nested loops degrading as
both sides grow. I applied an index and an `ANALYZE`. The next run failed
identically.

**Then I measured.** Timed inside the database with a 6,870-row payload:

    create temp table from jsonb      22 ms
    index + analyze (my addition)      9 ms
    delete already-assigned (6,355)   10 ms
    the exists scan                    5 ms

46 ms end to end. The signals table is 14,657 rows and 9.5 MB.
`pg_stat_statements` has nothing in the function above 1.2 s. **There was no
nested-loop problem. I invented one and then shipped a fix for it.** Lock
contention was checked too — no lock waits in `postgres_logs` — and so was the
42-second `opp_flag_duplicates`, which runs at 11:37 and overlaps none of the
failures at 03:00, 03:08, 04:30 or 14:10.

**The actual cause.** PostgREST connects as `authenticator`, which carries
`statement_timeout = 8s`, and `SET ROLE` does not lift it. The slowest
**surviving** call to this function in `pg_stat_statements` is **6,975 ms** —
against an 8 s ceiling. The write had been finishing just inside the limit for
weeks and then crossed it. What costs the seconds is PostgREST parsing and
casting a ~2 MB `jsonb` argument, which no index on our side can reach. The
10-28 note's one-line instinct, "the replace needs batching", was right, and my
elaborate reasoning about planners was not.

**The fix, and the objection it had to answer.** `writeSignals` chunks at 1,500
rows. The comment there had *removed* chunking, because an earlier version
"wrote all 3,972 rows and THEN died returning", leaving a half-committed job
that reported nothing. That is an argument against silence, not against
chunking: each chunk is its own transaction, `replace_signals` is idempotent per
company, and the next daily run reprocesses everything, so a partial write is
stale signals for some companies rather than corruption. What was unacceptable
was not knowing how much landed. So the totals accumulate as they commit and a
failure names the chunk count and the running totals.

Verified on the run that had failed five times:

    HTTP 200, ms_total 4945, write_chunks 6,
    incoming 8292, skipped_already_assigned 8260, replaced 7, written 32

**What it unblocked, honestly: 32 signals.** Unassigned companies holding a live
`rfp_match` went from 14 to 39, plus the 6 `recompete`. The 05:00 assign will
convert them before the 06:00 push, so no manual intervention is needed. The
exhaustion remains the dominant constraint — 8,260 of 8,292 matched companies
already carry an assignment — and this job failing was making a bad week look
like a cliff.

The migration that came from the wrong diagnosis is kept, with its comment
rewritten to say so. The index costs 9 ms, gives the two joins a real access
path, and will be right if the table ever does grow. It is not the fix, and the
file now says that rather than taking credit.

### The lesson, which is about method and not Postgres

A plausible mechanism, a matching symptom and a growing table are not a
diagnosis. All three were present, none was the cause, and the fix built on them
was deployed to production before a single measurement was taken. Forty-six
milliseconds of timing would have ruled it out in the first minute. The
measurement was available the whole time; I preferred the explanation.

## 2026-10-30 — the move fix held, and A4 sent two

The audit is **0/0/0 across 6,385 campaign leads**, and `moves_left_for_next_run`
read **0 on all three push runs**. That is the number that mattered: yesterday's
single unconfirmed move is what put "Hi Tonie, posted and . It closes . ." in
front of a reader, and with the render now patched **before** the move, an
unconfirmed one can no longer expose a blank email at all. No new blank-variable
lead appeared.

The 409 deferral did more work than any day so far: 2 at 06:00 and 15 at 06:50,
**17 contacts** kept `ready` instead of written terminal, against 94 moves
queued. Zero rows sit in `failed`.

Sending, against caps: A1 **37/37**, A5 **75/75**, A2 **47/125**, A4 **2/55**.
A4's two came from the 05:00 assign finding two stragglers. Inventory for
tomorrow is A1 219, A2 21, A4 **0**, A5 3,732.

## 2026-10-30 — assign cannot fix A4, and the reason is worth writing down plainly

Asked to run assign so A4 would have inventory. Previewed first with
`?preview=1`, which reported `A4: 0` before anything was written, then ran it:
`written 32, tally {A1: 0, A2: 17, A4: 0, A5: 15}`.

**A4 runs on `competitor_award` signals, and zero unassigned companies hold
one.** Not few — zero. The 39 signals the unblocked opportunities run produced
are all `rfp_match` (A2's) plus 6 `recompete` (A1's). Assign deals what exists;
for A4 there was nothing to deal. Its only supplier agrees:
`naics_state_pairs: 0`, `already_assigned: 10,327`, `written: 0`. There are
1,397 `competitor_award` signals in the table and every one belongs to a company
that already carries an assignment.

So A4 is not broken and nothing in the pipeline is failing. It has run out of
people to talk to, and no job that exists can change that. The three things that
could, in order of honesty:

1. **New companies.** 687 unassigned remain and all 687 are A5-only.
2. **Let the awards scanner re-walk** — moot on its own, since every candidate is
   already assigned; only useful alongside (1).
3. **Re-angle already-assigned companies**, which means relaxing one angle per
   company. That risks contacting someone twice on different premises and the
   unique constraint on `assignments.company_id` exists to prevent exactly that.
   A deliberate policy change, not an inference to make on anyone's behalf.

## 2026-10-30 — the chunked write has not had its scheduled proof yet

`opportunities` ran five times today: 03:00, the 03:08 retry and the 04:30 retry
all failed on the old one-call code; 14:10:51 failed on the index-only change;
14:16:29 succeeded on the chunked code, `written 32, write_chunks 6`, 4,945 ms.

**Tomorrow's 03:00 is the first scheduled run on the new code.** Today's success
was a manual run, and one manual success is not the same evidence as the cron
path working unattended. Worth checking rather than assuming.

## 2026-10-30 — replies: two stops, and an address change read as a question

Four replies. `needs_human` 3 → 5, `drafted` 33.

| lead | text | action |
| --- | --- | --- |
| `qhvac@connectwireless.us` | "Please take us off the list." | **suppressed** |
| `hfriedman@epicuredigital.com` | "Unsubscribe" | **suppressed** |
| `chelsea@parananolabs.com` | changed address to `cluxen@paranano.com` | see below |
| `dsm@danmueller.pro` | autoresponder | none |

Neither stop request has a colleague on record, so the person-only rule and a
company-level suppression are the same act here; the distinction did not have to
be resolved. Both reasons carry the quoted words and the date.

Chelsea Luxen's reply is neither a question nor a decline — it is an address
change, warmly phrased, asking us to use `cluxen@paranano.com` going forward and
noting the old address forwards. The desk has it as `needs_human` / `other`,
which is defensible since no automated reply fits, but the useful action is a
data fix rather than an answer. **The update was blocked** by this session's
permission classifier as a shared-resource change and is not applied. Nothing is
broken by that: she is A4, already pushed on 10-22, so no further push will
render her address, and her mail forwards. It is correctness owed rather than a
fault.

Clean elsewhere: bounce **0.635%** (98/15,435), nothing near the gates; both A2
arms moved (base 20, speed 27) to 1,409 and 1,405 against a 1,560 control;
concentration 8 of 47 on the top solicitation; `sol_short` bare on **1 of 47**,
the lowest recorded. Proposal opens still 0 — the first full day with tracking
live, and nobody has opened one.

## 2026-11-02 — a deploy from main reverted four fixes, and two of them were load-bearing

Six people were sent **"Hi John, your contract looks like it runs out in ."**
today, between 15:22 and 19:59. That is the 10-08 blank-variable email, for the
third time, and the fix for it was written, tested and deployed on 10-30.

**It was not running.** At **2026-10-31 00:24 UTC** eight outreach functions
were redeployed in sequence, two seconds apart — `admin-console-data`,
`outreach-advance`, `-assign`, `-fit`, `-push`, `-send-proposal`, `-signals`,
`-stage`. That is a bulk deploy from `main`, and **none of these commits is on
main**:

| commit | what it fixes | on main |
| --- | --- | --- |
| `e2a7e8b` | `count: "exact"`, `live_but_unrecorded` | **yes** |
| `f675250` | transient 409 leaves the row ready | no |
| `0177adc` | passcode expiry copy, `login_code` write-back | no |
| `aa288e2` | **patch the render before the move** | no |
| `c98fd5c` | chunked signal write | no |

So main carries my work to 10-27 and nothing after. The 10-31 deploy shipped
main faithfully and in doing so rolled production back three days. Everything
since has been running without the four fixes, which is why:

- **Six blank-variable emails today.** `moves_left_for_next_run` read **20** at
  06:00: twenty leads moved into a live campaign with no render, exactly the
  window `aa288e2` closes. Six got mailed before the 06:50 run caught up.
- **Eight rows written terminal** by the 409 (A1 2, A5 6) — `deferred_still_ready`
  is absent from the deployed summary, so `f675250` is gone too.
- **`opportunities` failed nine times** across 10-31, 11-01 and 11-02, every one
  `replace_signals(rfp_match): canceling statement due to statement timeout`,
  with no `[committed N/M chunks]` suffix — the tell that `c98fd5c` is not
  deployed. A2's signal supply has been blocked for three days.

**Repaired by hand**: all six leads patched from their assignments (each held a
complete render: `agency_short` DoD, `contract_end_month` February), and all
eight terminal rows restored to `ready` after confirming none had a `pushed_at`,
a lead id, or a campaign membership. The audit's Q1 and Q2 are 0; Q3 was 6 and
is now 0.

No proposal has been sent since 10-31, so the reverted expiry copy and
`login_code` write-back harmed nobody. `mailer_otp_exp` is project config rather
than code, so the six-hour window itself survived the deploy — only the sentence
telling the reader about it was lost.

### The actual lesson, which is not about any of these bugs

**Deploying from a feature branch makes every fix provisional.** I deployed four
times from `claude/instantly-campaign-results-af3kjm`, verified each live, and
wrote each up as fixed. All four were true statements about production at the
time and false ten hours later, because another workstream deployed main and
main did not have them. Nothing was wrong with the code or the verification; the
fix simply did not belong to the artifact that gets deployed.

Two consequences worth holding on to. A live verification proves the present
tense only, and on a project with more than one deployer it expires. And "it is
deployed" is not a property of a commit — it is a property of a branch, and the
branch that matters is the one the deploy pipeline reads. Checking
`git merge-base --is-ancestor <commit> origin/main` would have shown this in one
second on any of the last four days, and I never ran it.

## 2026-11-02 — the rest of the check

Sending, against caps: A1 **37/37**, A5 **75/75**, A2 **10/125**, A4 **2/55**.
Inventory now: A1 189, A2 **1**, A4 **0**, A5 3,657. A2 is down to a single row
because its supply has been blocked for three days by the reverted chunking fix,
not because the pool moved.

Replies since 10-31: eight, all today (no weekend sends, so nothing arrived on
10-31 or 11-01). Six autoresponders. `n5contracting.sc@gmail.com` answered "Want
me to close this out, Georgette?" with **"Yes please. We are not interested"** —
**suppressed**, person only, no colleague on record. `info@firects.com` answered
an offer of a 3-minute video with **"Please"** and is recorded as an accept;
note what he agreed to is a **video**, and the solicitation named
(89233126NNA000150) closed on 29 October, so the pipeline will have to pick him
a different notice in NAICS 236210. Same shape as Cam at Tgha on 10-26.
`needs_human` unchanged at 5, `drafted` 34.

Clean: bounce **0.625%** (102/16,307), nothing near the gates; A2 arms 1,413 and
1,411 against a 1,635 control. **Proposal opens still 0** — four days with
tracking live and nobody has opened one, which is now worth treating as a
finding rather than a gap.

## 2026-11-03 — the merge held, proven by the deploy that would have broken it

Yesterday four fixes were running only because I had deployed them by hand, and
a bulk deploy from `main` on 10-31 had already reverted them once. PR #351
merged them to main at about 03:50 today. The test came the same evening:
**another bulk deploy ran at 21:12–21:19**, redeploying every outreach function,
exactly the event that caused the 10-31 regression.

This time it carried them. Verified by reading the deployed source rather than
trusting the merge:

    outreach-push     THE RENDER GOES ON BEFORE THE MOVE   present
                      deferred_still_ready                 present
                      move-leads job in progress           present
                      live_but_unrecorded                  present
                      matched no row                       present
    outreach-signals  CHUNKED AGAIN                        present

The same class of deploy that rolled production back three days now ships the
work. That is what merging to the branch the pipeline reads actually buys, and
it is the only reason today's numbers can be trusted tomorrow.

A smaller confirmation: the pipeline deployed `outreach-proposal-open` at
03:47, minutes after the merge, which is the `config.toml` entry from `cae8a94`
taking effect. Without it that deploy would have shipped `verify_jwt = true` and
broken the browser call with an opaque CORS error.

### The chunked write, proven on the cron at last

`opportunities` today: 03:00 failed, the 03:08 retry failed — both on the old
code, since the merge had not landed — and then **04:30 succeeded,
`written 6, write_chunks 5`**, after the pipeline deployed main at 03:47. The
guarded retry is what caught it, which is the second time this week that retry
has been the difference between a failure and a day's supply.

Five scheduled runs had failed before this. It is now working on the path that
matters rather than only when I run it by hand.

## 2026-11-03 — a first: someone asked for a call

`chantal.satterwhite@gmail.com` was sent a detailed disqualifier list from the
reply desk's side at 14:51 — SDVOSB certification timing, VAAR 852.228-71
insurance minimums, the subcontracting certificate, the B.3 price schedule — and
replied at 21:47:

> Earl, Please let me know if you're available for a TEAMS call tomorrow.

That is the strongest signal this programme has produced: not an accept, a
**meeting request**, and it names tomorrow.

**Deliberately not answered from this side.** The desk sent the 14:51 message,
is live on that thread and holds a draft, so a second reply to a scheduling
request would be the double-answer that `proposal-handovers.md` exists to
prevent — and worse than usual, because two people offering times is a worse
look than one answering late. It needs a human who can say yes to a time;
`https://calendly.com/earljknight/30min` is the obvious instrument.

## 2026-11-03 — the rest

Push, with the restored fix: **`deferred_still_ready` 2 matching `failed` 2**,
`moves_left_for_next_run` **0** on all three runs, and the audit **0/0/0 across
6,625 campaign leads**. Zero rows in `failed`. The blank-variable window is shut
and the 409 no longer discards anybody.

Sending: A1 **37/37**, A5 **75/75**, A2 **4/125**, A4 **0/55**. Inventory is now
A1 155, A2 **0**, A4 **0**, A5 3,583. A2 and A4 are both empty.

One small turn: `competitor_award` now has **1** unassigned company holding a
live signal, A4's first in days, alongside 9 `recompete` and 2 `rfp_match`. Not
a recovery — 12 companies against a 292/day capacity — but the supply is no
longer flat zero for A4.

Replies: four. `paulrcohen@gmail.com` — "Please stop emailing me." —
**suppressed**, person only, no colleague on record. `kparks@kpcinc.com` filed
`needs_human` again and is already on the do-not-send table. One autoresponder.
`needs_human` 6, `drafted` 35.

Clean: bounce **0.615%** (105/17,085), the lowest it has been; A2 arms 1,415 and
1,413 against a 1,710 control. **Proposal opens still 0** — five days with
tracking live, 24 handovers delivered, and not one recorded open. At this point
the handover is the thing to doubt, not the audience.

## 2026-11-04 — the floor was measured on the wrong day

The A2 gate says a solicitation needs 8 days left before we push a lead at it.
It is checked when `job_push` **creates** the lead in Instantly, and the number
it compares against is the runway **the recipient will have**. Those are not
the same day, and nothing in the system had ever asked how far apart they are.

Measured over all 2,654 A2 first sends: push to first email is **p50 3 days,
p90 7, max 8**. Only 695 went out the day they were pushed. So the eight days
the gate promises arrive as eight minus the wait:

| runway at the moment the first email landed | leads |
| --- | --- |
| under 3 days | 544 (20.5%) |
| under the 8-day floor | **1,616 (60.9%)** |
| 1 day | 201 |

Six in ten A2 first emails have been going out with less runway than the gate
allows, and no counter could see it, because by the gate's own measure every
one of those rows was fine at the moment it passed.

**What it cost.** Step 1 of the sequence reads `{{sol_short}} closes
{{sol_close_date}}` and lands first send + 5 days (p90; max 7). Off a first
send with 1 to 5 days left it arrives after the solicitation has closed.
**187 of 2,369 step 1 sends did**, between 10-21 and 11-03 — a plain false
statement about a date, in front of a reader, 187 times:

> Angela, SPE7M827U0003 closes Oct 30. Still happy to draft it.

sent 2026-11-03.

**Nothing wrong is still queued, and that is measured rather than hoped.** 207
A2 leads are active with a closed solicitation, and all 207 have finished step
2, so the one email left for each is the generic step 3 — "want me to send you
the next few open bids that fit your NAICS as they post?" — which names no
solicitation and no date. It is arguably the best email in the sequence for
somebody whose bid has closed. No lead needed pulling out of a campaign.

**Shipped** (`eeb0871`, on the branch, **not deployed**):

- `A2_close_min_days` 8 → **16** in `outreach-push`: 8 days of runway at the
  moment step 1 lands, plus the 8-day worst-case queue wait.
- `ASSIGN_BUFFERS.rfp_match` 8 → 16, so the job that admits a row and the job
  that sends it still measure the same thing.
- `close-floor.test.mjs` carried its own `const FLOOR = 8` — a third copy of
  the number under test, which would have passed with push at 16 and assign at
  8. It reads both sources now.
- `verify-live-leads.mjs` reported **2,634 of 2,634 A2 leads perfect** all the
  way through this. Every check in it reads a lead at one instant; the defect
  lives in the days between. It now counts leads whose next email will state a
  date that has passed, and it works out which steps assert a date by reading
  the live campaign rather than hardcoding step numbers.
- 19 guards live in `scripts/outreach-tests` and `package.json` named **five**.
  The other fourteen ran only when somebody remembered them, which is how the
  stale `FLOOR` copy survived. `npm run test:outreach` globs the directory, so
  a new guard counts by existing. 20/20 pass.

**The cost is 33 signals.** Of 3,591 unused `rfp_match` signals, **3,052 are
for solicitations that have already closed** and 501 close inside 7 days, so 38
are admissible under the old floor and 5 under the new one. A2 pushed 2 leads
today. If that trade is the wrong way round, `A2_close_min_days` puts it back.

### The number I reported yesterday was the flattering one

Yesterday's entry led with bounce **0.615% (105/17,085)**. That denominator is
emails sent, not people contacted, and this routine asks for the rate **over
contacted**. Over people it is **110 / 6,731 = 1.63%** — still under the 2%
gate, and no angle anywhere near the 5% per-angle line, so nothing to pause.
But A2 is at **2.03%** of people and A4 at **2.11%**, both above the number the
overall gate is set at. Per push cohort the rate is flat, not climbing: 1.50,
1.62, 1.80, 1.81, 2.13, 1.22 by week since 09-21 (the last two weeks are still
accruing). `outreach-metrics` reports both figures; the per-people one is the
one that belongs at the top of a report.

### 196 A2 leads left the campaign, and it was not us

The audit's first question — leads the queue claims that the campaign lacks —
read **196**, against 0 for weeks. All 196 are A2, all pushed 10-21 to 10-26,
all now sitting in one Instantly list with no campaign, all with
`timestamp_updated` inside the same hour. None of our jobs can do that: the only
`/leads/move` we issue carries a `to_campaign_id`, and push ran at 06:00, 06:50
and 07:15 with 22 moves, all confirmed. The giveaway is that **all four
campaigns** carry `timestamp_updated: 2026-11-04T13:45:28`, to the second — a
platform-side batch, not an edit to one campaign. The leads had finished the
sequence and their solicitations had closed; their assignment rows, outcomes and
suppression are all intact. Questions 2 and 3 of the audit read **0 and 0**
across 6,544 campaign leads.

### The rest

**Jobs** all 2xx, no retried attempt: advance 284, stage 24, fit 9, recompetes
6, awards 4, push 3, assign 1, metrics 1, opportunities 1. `replace_signals` has
not timed out since the chunking went in.

**Sending** A1 **37/37**, A5 **75/75**, A2 **2/125**, A4 **1/55**. Inventory A1
121 (3.3 days), A2 **0**, A4 **0**, A5 3,511. Today's push reported `failed: 1,
deferred_still_ready: 1` — which is one deferred 409 and zero real failures,
because `failed` counts deferrals too. It now also reports `failed_terminal`.

**`job_assign` wrote 9 rows out of 649 companies considered**, and left all 640
of the rest `at_ceiling` on A5, whose queue is 48 days deep against a 15-day
ceiling. Not a fault in assign: those 640 hold only generic signals. Combined
with 3,052 dead `rfp_match` signals, the shape of the shortage is clearer than
"we are out of companies" — we are out of companies that match a **live**
solicitation.

**Replies.** `lindakellyak@gmail.com` (Paul W Kelly, A1) said **"Yes, please!"**
at 20:41 to the offer of a 3-minute video on his recompete. That arrived after
the desk's last run and is unanswered; it also needs somebody who can make a
video. Two replies from 11-03 were missed by yesterday's sweep and are
**suppressed now**, person only, no colleague on record either domain:
`maurence@glocoms.com` ("stop") and `jbao@gtwbio.com` ("Yes, Please." to "Want
me to close this out?"). Neither received anything in the gap — both sequences
had already completed. `needs_human` **7**, `drafted` **37**; the Chantal entry
among the 7 is stale, answered from this side at 00:44 on 11-04.

**A2 arms** 1,312 speed / 1,322 base, both long past the ~440 per arm the test
needs, against an A5 control of 1,905. Still not calling it.

**Renders** clean: 0 incomplete, 0 missing first name, 0 leaked `{{token}}`
across all four campaigns. `sol_short` renders as a bare solicitation number on
**20.9%** of A2 rows, up from 14% on 10-09. Concentration is fine — 43 to 60
distinct solicitations per sending day, worst single one 20 of 125. Two A5 names
still trip the ALL-CAPS check, "Brent BKM Construction" and "Ron Shashua RON";
BKM is the firm's own initialism and the second has `RON` as its company name,
so one is a false positive and the other is unfixable from a word list.

**Proposal opens 0**, day six, 25 handovers. Yesterday's note said the handover
is now the thing to doubt rather than the audience. Today adds a data point on
the other side of that: the two warmest replies this programme has had —
Chantal's meeting request and Paul Kelly's "Yes, please!" — were both to an
offer made **in the body of an email**, needing no login at all.

## 2026-11-05 — "nothing wrong is still queued" was wrong

Yesterday's entry said that, and said it was measured rather than hoped. The
measurement was real and the conclusion was not. I had asked whether any A2
lead's close date had **already** passed while a date-asserting step was still
pending. The answer was 0. The question was the wrong tense: 226 leads were
sitting one step short of "{{sol_short}} closes {{sol_close_date}}" with close
dates a few days out, and this morning `jc@intek.co` was sent

> Juan, Replace HVAC Rooftop Units at Building 2275 closes Nov 4. Want the
> disqualifier list before then?

on **Nov 5**. Nothing had changed overnight except the date. A check that only
looks at today cannot see an email that is already scheduled.

He replied "yes sure, thanks", which makes it worse rather than better.

**The guard now asks in the future tense** (`6b6270e`): unsafe if the close
date falls before `max(today, last send + 8 days)`. The horizon is the worst
case measured on 2,369 step 1 sends rather than the median, because the two
outcomes are not comparable — a lead flagged early is a line in a report, a
lead missed is a false claim about a deadline in front of a stranger. And never
earlier than today: an overdue step fires in the future whatever its due date
says, which the first cut of this got wrong for every lead last contacted more
than eight days ago. The audit line now reads **`queued to state a passed date
226 (of 310 already past close)`** where it read 0 yesterday.

### The runway is not shrinking, it has collapsed

Yesterday's figure was a historical average: median 3 days between push and
first send, 60.9% of first emails below the 8-day floor. This week:

| A2 first emails sent 11-03 onward | 253 |
| --- | --- |
| landed with **1 day** of runway | 143 |
| landed with 2 days | 52 |
| **≤2 days** | **195 (77%)** |
| waited 7 days behind the push | 184 |
| waited 8 days | 66 |

Every lead now waits the maximum. These are the 10-28 and 10-29 cohorts, pushed
at 125/day with 8+ days of runway each, whose first emails are only landing
now. Today's went out at 17:16 saying "It closes **Nov 7**" — two days. The
floor promises eight; the delivered median this week is **one**.

It should drain on its own, because A2 now pushes 2 to 9 leads a day rather
than 125, so the queue has nothing new to fall behind on. The 226 step 1s are
already locked in.

**`eeb0871` is still not deployed.** `failed_terminal` is absent from today's
push summaries, so production is still running the 8-day floor. It stops the
next cohort; it does nothing for the 226. Stopping those needs either a change
to the step 1 template, which asserts the date, or to `followup_line`, where
the base arm's 1,324 leads carry "Want the disqualifier list **before then**?"
— both of them live outreach copy, so both are yours to call, not mine.

### A5's cap is 0 and `job_assign` is still assigning to A5

`outreach.config.daily_caps` now reads `A5: 0`. Push used a cap of 75 on 11-04
and 0 today, so it was set during 11-04 — and it was already in the config dump
I read yesterday, which I printed and did not notice. A5 sent **0** today
against 75 yesterday. Total sending is **41** (A1 37, A2 4) against a combined
cap of 217.

Switching A5 off is a reasonable move: it was taking the inventory while A2 and
A4 starved. But `job_assign` does not know about send caps — it works to queue
ceilings — so it wrote **17 more A5 rows today** on top of 3,528 already
queued, and an A5 assignment is a **one-way door**: `assignments.company_id` is
unique, so the company can never be given to A2 or A4, and `replace_signals`
deletes incoming signals for any company that already has an assignment, so a
future solicitation for that company is never even recorded. A5 is switched off
and still consuming the pool.

### The pool is down to 24 companies

| unassigned, non-suppressed companies | 613 |
| --- | --- |
| …holding a **still-valid** `rfp_match` | 14 |
| …holding a still-valid `recompete` | 7 |
| …holding a still-valid `competitor_award` | 3 |

Signals look plentiful and are mostly dead: of 3,617 `new` `rfp_match` rows
**3,163 have a `valid_until` in the past**, and `competitor_award` is 708 of
1,378, `recompete` 637 of 1,502. `status` stays `new` because the angle gates
filter on the date and never write the row back. So the shortage is not "out of
companies" and not even "out of signals" — it is 24 companies with something
live to say to them. `a2_left_close_date_full` is 0, so the window is not the
binding constraint either.

That reframes the choice. Buying companies works. Relaxing one-angle-per-company
only works if `replace_signals` also stops discarding signals for assigned
companies — today both halves block it, and the second half is the one nobody
has looked at.

### The rest

Bounce **114 / 6,772 = 1.68%** over people contacted, under the 2% gate. A2
2.05%, A4 2.11%, A1 0.74%, A5 1.36% — nothing near the 5% per-angle line, no
pause. Jobs all 2xx, no retried attempt. Audit: **196 / 0 / 0** over 6,585
leads, and the 196 is byte-for-byte the same set Instantly moved to a list on
11-04, not new drift. Inventory A1 85 ready (2.3 days, at the flag), A2 5, A4
**0**, A5 3,528. `sol_short` renders as a bare solicitation number on 20.8% of
A2 rows. Concentration fine: 4 sends across 4 distinct solicitations today.
Renders clean on all four campaigns; the same two A5 ALL-CAPS false positives.
A2 arms 1,314 speed / 1,324 base against a control that is now frozen at 1,905,
since A5 sends nothing.

**Replies, four.** `mayoelitesolutions@gmail.com` — "Nope not interested. You
can use those 3 minutes for something that would give you a higher return on
your time :)" — **suppressed**, person only, no colleague on record.
`eliassqueakycleaning@gmail.com` said yes to the debrief one-pager and
`jc@intek.co` yes to the disqualifier list; the desk drafted both at 19:16.
`lindakellyak@gmail.com`, yesterday's "Yes, please!" to a 3-minute video, is
`needs_human` on the desk as of 00:27 — correctly, since the promise is a video
nobody has made. `needs_human` **8**, `drafted` **39**.

**Proposal opens 0**, day seven, 25 handovers and no new sends since 10-30.

## 2026-11-06 — 167 false deadlines in two days, and A1 runs dry on Sunday

Two things need a decision, and both have a clock on them.

### The stale step 1 is accelerating, not draining

I counted the step 1 sends off Instantly's own email log and compared each
against its lead's close date:

| day | step 1 sends | sent AFTER the solicitation closed |
| --- | --- | --- |
| 2026-11-05 | 92 | **81** |
| 2026-11-06 | 123 | **86** |

**167 emails in two days** telling someone a bid "closes" on a date that had
already gone by. For comparison, the whole 10-21 → 11-03 period produced 187.
The forward queue is **134** more, down from 226 yesterday — but it fell
because they went out, not because they expired harmlessly.

The cause is the one from 11-04 and it is now fully visible: the 10-28 and
10-29 cohorts were pushed at 125/day with 8+ days of runway, Instantly took 7
to 8 days to send their first email, so those first emails landed with 1 to 2
days left, and step 1 lands 2 to 7 days after that. Essentially every step 1
in that cohort is late by construction.

**No variable can fix this.** The step reads
`{{firstName}}, {{sol_short}} closes {{sol_close_date}}. {{followup_line}}`,
and "closes" is in the template, not in anything we render. The three ways out:

1. **Deploy `eeb0871`** (the 8 → 16 floor). Stops the next cohort. Does
   nothing for the 134 queued, which will go out over about eight days.
2. **Edit step 1's template** to drop `closes {{sol_close_date}}`. Stops all
   134 within minutes. Note the base arm's 1,326 leads carry
   `followup_line` = "Want the disqualifier list **before then**?", so "before
   then" would be left pointing at nothing; that wants rewording in the same
   pass, and `followup_line` is ours.
3. **Pause the 134 leads** so step 1 never fires. `pause_until` is already a
   registered custom variable on the campaign, which is the likely mechanism,
   though I have not confirmed Instantly's semantics and would not test it on
   a live recipient's mailbox to find out.

1 and 2 are not alternatives — 1 is the permanent fix and 2 is what stops the
bleeding this week. Both are yours to call: one is a production deploy, the
other is live outreach copy.

### A1 runs out on about 11-08, and 185 companies are sitting idle

A1 inventory: **121 ready on 11-04, 85 on 11-05, 50 today** — 1.4 days at a cap
of 37. It is draining 37 a day and `job_assign` is replacing 1 to 3. Of the 594
unassigned companies left, **7** hold a live `recompete` signal. A1 is the
angle actually sending at cap and it has the cleanest bounce rate of the four,
0.81%.

Meanwhile A5 holds **3,535 ready rows** that will never send, because its daily
cap is 0. Those companies have never been emailed. Split by what they hold and
whether they are part of the A2 control:

| live signal held by an A5-queued company | holdout=false | holdout=true |
| --- | --- | --- |
| `recompete` (A1) | **185** | 245 |
| `competitor_award` (A4) | **14** | 279 |
| `rfp_match` (A2) | 0 | 299 |

The `holdout=true` rows are the A2 experiment's control and must not be
touched. The 185 and the 14 are plain generic-A5 rows with no experimental
role, holding a live signal, unsent, behind a cap of 0. Re-pointing the 185 to
A1 is **five days of A1 at cap**, emails nobody twice, buys no companies and
costs the A2 test nothing. It does need `job_assign` to stop minting new A5
rows at the same time, or it refills the same trap: 7 more today.

I have not done it. It changes what 199 people receive, and whoever set
`A5: 0` may have meant to wind sending down rather than redirect it. The SQL is
one `update outreach.assignments set angle='A1' ... where` clause; say the word.

### The bounce rate will cross 2% on its own

**122 / 6,818 = 1.79%** over people contacted today, up from 1.63% on 11-04 and
1.68% on 11-05. Still under the gate, and no angle near the 5% per-angle line,
so nothing to pause. But the climb is mechanical rather than behavioural: each
push week's rate settles around 2.0% to 2.1% once its bounces have registered
(the 10-26 week read 1.22% on 11-04 and reads **2.04%** today), so the
cumulative is converging on the number the mature cohorts already have. Expect
2% within days from mail already sent.

Where it concentrates, which is the only part that is actionable:

| cut | n | bounce |
| --- | --- | --- |
| company domain | 5,547 | **2.00%** |
| free provider (gmail, yahoo, …) | 1,085 | 0.92% |
| role address (info@, office@, dispatch@ …) | 273 | **3.30%** |
| person address | 6,359 | 1.76% |
| A2 company domain | 2,168 | **2.44%** |
| A4 company domain | 896 | 2.34% |
| A1 company domain | 865 | 0.92% |

A1 reaches firms with a contract running out, which are demonstrably operating.
A2 and A4 match on NAICS and competitor awards, which reaches dormant SAM
registrations. Dropping role addresses is free and worth about 0.07 points.
Anything bigger means verifying addresses before the push, which is new work.

### The rest

Push A1 **37/37**, A2 7/125, A4 **3/55** (its first in days), A5 0/0 — 47 sent
against a 217 cap. Jobs all 2xx, no retried attempt. Audit **196 / 0 / 0** over
6,632 leads, the 196 still the same set Instantly listed on 11-04. Renders clean
on all four campaigns; `sol_short` bare-number share 20.8%; 7 sends across 7
distinct solicitations. A2 arms 1,319 speed / 1,326 base against a control
frozen at 1,905. `eeb0871` still not deployed — no `failed_terminal` in today's
push summaries.

**Replies, two new.** `taylorforestry73@gmail.com` (Edward, A4): "Yes I'm
interested in your service. We already have government BPA contracts but are
always wanting to expand business." — the desk drafted at 18:44.
`lhinesike@ibkgroup.com` (Louise, A1): "No thank you." — **suppressed**, person
only, and she is the only row at that domain. `needs_human` **8**, `drafted`
**40**. `lindakellyak@gmail.com` is still `needs_human` from 11-05; the promise
there is a 3-minute video.

**Proposal opens 0**, day eight, 25 handovers, no new sends since 10-30.

## 2026-11-04 — four live fixes before the B-line, on the owner's go-ahead (logged 11-07)

**Correction to the 11-04 entry above.** "196 A2 leads left the campaign, and it
was not us" was us. The 196 were moved on purpose, from the assessment session,
into the list `GH-A2-ClosedRFP-Parked`, and the `timestamp_updated:
2026-11-04T13:45:28` on all four campaigns is that session's `--sync` of the
new step 4. The change was only written up on a feature branch, so the daily
check had no way to know. Nothing was lost: the parked leads keep their
assignment rows and outcomes, and moving one back into A2 resumes it.

The 11-03 assessment (live Instantly audit, reply ledger, session history) found
four things wrong in the running campaigns. All four were fixed this morning,
before the 09:00 ET send window opened.

**Step 4 asked a question where yes meant no.** "Want me to close this out,
{{firstName}}?" drew "Yes" and "Please close this out" from four people who were
declining, and Instantly's interest flag and the reply desk both filed them as
interested. Three of them were emailed again, two with a first draft. Step 4 now
asks something a yes answers truthfully, using only variables every in-flight
lead already holds (`--sync` audited 873 / 623 / 432 live A2 / A1 / A4 leads, 0
missing):

- A1: "should I watch for the {{agency_short}} recompete and send you the
  solicitation the day it posts? A yes is all I need."
- A2: "want me to send you the next few open bids that fit your NAICS as they
  post?" (solicitation-neutral, because by step 4 the named bid has often closed)
- A4: "want me to send you the next few open bids in NAICS {{naics_code}} as they
  post?"
- A5: "want the debrief one pager after all?"

Replies to the OLD step 4 still arrive for a while. A "yes" quoting "close this
out" is a decline.

**403 live A2 leads held a close date already past.** Steps 2 and 3 name the
solicitation ("X closes Oct 29", "video on X?"), so 196 of them were about to be
told about a bid that had closed. Those 196 were moved out of the campaign into
the lead list `GH-A2-ClosedRFP-Parked` (`d0ea2745-…`); moving one back resumes
it. The other 207 were left in place: their next email is the new
solicitation-neutral step 4, which is true for them. Instantly allows one
move job per campaign at a time (409 on a second), so moves are serial.

This recurs: every day some in-flight A2 leads cross their close date.
`outreach-push` has a floor at push time and nothing after it.

**16 written opt-outs, 2 blocklist entries.** Every reply-desk row classified
`unsubscribe` was read against the actual reply ("Stop", "Please put us on a do
not email list", "Out of business. Please remove", one "no" to wave 1's old
opt-out line). All 16 are real; 15 were added to the workspace blocklist (one
was already there). Blocklist: 17.

**A5 retired for new leads.** `outreach.config.daily_caps` A5 75 → 0
(`push_cap: 0` in `instantly-angles.mjs` so `configSql` agrees). Real positive
rate 0.18% against A4 0.66% and A2 0.61%. Leads already in the campaign finish;
Instantly's own `daily_max_leads`/`daily_limit` are unchanged so their
follow-ups still have room. The 3,583 queued, never-pushed A5 rows stay queued
for the B-line. `outreach-assign` no longer flips A2 companies into a holdout
when A5's cap is 0 (strata-parse branch; live only once merged to main and
deployed). Until then the few A2 companies assigned per day can still land in
A5 as holdouts and sit there.

## 2026-11-07 — merged, deployed, released, and A1's buffer was double counted

Earl asked for three things: merge to main, deploy, and release the 185 to A1.
Doing the third turned up the reason A1 was starving in the first place.

### A1's recompete buffer was applied twice

`outreach-signals` writes `valid_until = end_date - 45`, because "past that
point the premise, recompetes post 60 to 90 days ahead, stops being true". The
45 days are **already inside** `valid_until`, and `job_push` agrees: it checks
only that the date is in the future, `futureOk(validUntil, 0)`.

`job_assign`'s `ASSIGN_BUFFERS` held `recompete: 45`. Its gate therefore
demanded `valid_until >= today + 45`, which is `end_date >= today + 90`. The 45
to 90 day band, the part of the window the copy's own premise is about, was
collected by the scanner, sendable by push, and **never assigned**.

The release made it visible. Of the 188 generic-A5 rows I was about to hand to
A1, **0 passed job_assign's gate and all of them passed job_push's**. Releasing
them without this fix would have handed every one straight back to A5.

| | before | after |
| --- | --- | --- |
| A1 queued | 19 (half a day at cap 37) | **203 (5.5 days)** |
| rows `job_assign` wrote on the run | 1 to 3 a day | **195, of which 184 to A1** |

Same shape as the A2 close floor two days ago, and the fifth instance overall:
a rule asserted on one code path and asserted again on another, with no third
place agreeing. The comment sitting next to the number, "A1: end date still 45+
days out", described the rule correctly. The number asked for something else.
`close-floor.test.mjs` now reads all three sources, the definition in
`outreach-signals`, `job_assign`'s buffer and `job_push`'s A1 gate, and fails if
they stop agreeing.

### The release itself

Not a delete. `job_assign` treats `dropped_stale` and `failed` as RETRYABLE and
rewrites the **same row** in place via `retryRowByCompany`, so marking 188 rows
was enough and every row, its id and its history survived. Every id was checked
before the write: angle A5, status ready, `holdout = false`, no
`instantly_lead_id`, no `pushed_at`, no outcomes row. Nobody in the set had been
emailed, and A5's cap is 0, so none of them was going to be. The A2
experiment's 2,409 holdout rows were not touched.

Afterwards: 0 of the 188 were left in `dropped_stale`, 184 went to A1 and 11
fell to A5 as gate fallbacks. All 203 A1 rows carry `agency_short`,
`contract_end_month`, a first name and an email.

### A dry run that was not one

Verifying the deployed build, I ran `outreach-push` with `?dry_run=1`. **The
parameter is `?dry`**, on line 88 of the file I had open, so the override was
ignored, `outreach.config.dry_run` is false, and it was a live push: 43 counted,
40 recorded, A1 34 and A2 6, at 16:34 on a **Saturday**, when push is scheduled
`0 6 * * 1-5` and does not normally run.

What it cost: A1's queue went down a day early, which is the one scarce thing.
What it did not cost: nothing was emailed early, because the campaign schedule
is weekdays 09:00 to 16:00 Detroit, so the leads simply sit until Monday. Caps
are unaffected, because `already_pushed_today_before_this_run` reads the day out
of the database. All 40 rows render correctly, checked variable by variable.

It did prove the deploy, by the one key only the new build emits:
`failed_terminal: 0`.

### `per_angle` over-reported by 3, and the DB did not

That same run reported `pushed: 43` and `per_angle {A1: 37, A2: 6}` against 34
A1 and 6 A2 in `outreach.assignments`, with `outreach.outcomes` agreeing exactly
and Instantly's own lead counts agreeing too (A1 989 to 1023, A2 2645 to 2651).
Looking each of the 40 leads up by `instantly_lead_id`: 28 A1 created that day,
6 A1 moved in from a retired campaign (created 08-24), 6 A2 created.

So nothing is lost or orphaned and only the counter is wrong. Ruled out by
inspection: the stale branch `continue`s without touching `used`, and the move
branch increments it once. `live_but_unrecorded` was 0, `blocked_duplicate_elsewhere`
0, and the function's own logs show exactly 6 "lead belongs to another campaign"
lines, all A1, all `source_active: false`, matching `moves_queued: 6`. The
arithmetic still does not close: if moves do not touch `pushed`, 43 claims 43
creates against 34; if they do, the total would be 40. Left open, because
`per_angle` is the number the daily check compares against the caps.

### The stager picks notices nobody can bid, and the data for the check was never collected

Five leads were owed a reply. Three wanted a proposal in a workspace, so three
went through `outreach-stage?company=...`, which searches sam.gov by NAICS and
picks by fit. **Two of the three picks were not biddable by the company**, and
in both cases the pipeline's own analysis said so in a field marked `blocking`:

- **Louisiana Forestry Solutions** got the Seven Cabins EDRR call order,
  12363N27Q4006, NAICS 115310 exactly, closing 11-30. Restricted to current
  LMIR BPA holders. Also New Mexico, also needs New Mexico pesticide applicator
  licences, and the company is in Louisiana.
- **Paul W Kelly** got DNA Warehousing Support at NSWC Dahlgren, N0017826R2500,
  NAICS 493110 exactly, closing 12-01. A **100 percent SDVOSB set-aside**
  requiring active VetCert. The company is in Alaska and has no certification on
  record.

Both were flagged `relevance_weak: true` with scores of 3 and 1. The weak flag
was right twice and nothing acts on it.

The root cause is thinner than a ranking bug. `outreach.companies.socio_flags`
is **empty for all 11,168 companies**. The column exists, the stager could
check a notice's set-aside against it, and there is nothing in it to check. So
every certification-gated set-aside, SDVOSB, 8(a), WOSB, HUBZone, is a coin
flip. Two cheap moves, in order: refuse certification-gated set-asides while
`socio_flags` is empty, since eligibility cannot be established; and backfill
the column from SAM's entity API, which `_shared/outreach.ts` already has a URL
for. Geography is the second gap: nothing weighs place of performance against
the company's state.

Paul's row is on `send_hold_at` with the reason recorded rather than deleted.

### Three proposals are built and have never been sent

Separate from tonight, and perishable:

| lead | notice | closes | built |
| --- | --- | --- | --- |
| `bill@srtechsys.com` | SP4701-26-Q-0014 KnowItAll IR Spectral Library | **11-14, 7 days** | 10-30 |
| `chantal.satterwhite@gmail.com` | 36C24726R0123 Charleston VAMC wheelchair transport | **11-16, 9 days** | 11-03 |
| `smk@parallelflight.com` | W58RGZ-26-S-C001-0008 Drone Marketplace onboarding | 2031 | 10-30 |

No error, no hold, fully assembled. `outreach-send-proposal` is not on a
schedule, so sending is a manual act and these were built and left. Chantal is
the one who asked for a Teams call.

### The five replies

| lead | asked for | sent |
| --- | --- | --- |
| `eliassqueakycleaning@gmail.com` (Jorge) | the debrief one pager | the one pager, written against FAR 15.506(d) and (e) and FAR 13.106-3(d) |
| `kparks@kpcinc.com` (Kizzy) | a counter to her contingency offer | one month full access for her team against an honest channel review, 24 hour support, feedback on the new search |
| `lindakellyak@gmail.com` (Paul W Kelly) | a video on his own recompete | the recompete answer in writing, the market check, a workspace link |
| `jc@intek.co` (Juan) | the disqualifier list | seven disqualifiers off the live notice, a workspace, and a closer alternative |
| `taylorforestry73@gmail.com` (Edward) | the three in his lane | all four live in 115310, the LMIR gate, a drafted quote in a workspace |

Three of them needed a correction to the premise rather than the thing asked
for, and saying so was the deliverable:

- **Edward was never sent the three solicitations.** They were offered twice,
  on 10-28 and 11-02, and never sent. So the "best match of the three" did not
  exist and the four live ones were pulled fresh. The one that fits him best is
  the one he probably cannot bid, and the useful answer is the gate behind it:
  the LMIR National BPA, 12363N23Q4023, is open until January 2028 and is what
  makes a firm eligible for these Forest Service call orders at all. He said he
  holds government BPAs. Whether LMIR is one of them decides everything, so the
  email asks.
- **Juan's disqualifier list was for a solicitation that had already closed.**
  27-P-0000-042463 closed 11-04 and our own follow-up offering the list went
  out on 11-05. He got the list for a live notice instead, with the closed one
  acknowledged as our fault.
- **Paul asked for a video about an $8,000 contract.** His USDA storage lease
  runs to January 31 and is worth $8K, which does not justify a proposal and
  almost certainly will not be formally competed. Both live requirements in his
  lane are unbiddable by him, so he was told that rather than sent one.

Juan's package lost one deliverable of seven: the SF 36 bid schedule failed with
`v2_deliverables update: unsupported Unicode escape sequence`, leaving
`status = error`, empty `content_blocks` and `recovery_attempts = 0`. Generated
content carried an escape Postgres refuses and nothing retried it. His email
says so plainly rather than listing a pricing sheet that is not there.

### A1 inventory, honestly

203 queued, but 13 of them go stale by Monday and 32 within the week, because
the release took every company whose recompete signal was merely still valid
rather than comfortably so. Call it 171 solid, about 4.6 days at a cap of 37,
which is the first time A1 has had more than two days of runway since 11-03.
## 2026-11-09 — the opens were never zero, the POST was never sent

First weekday push on the new build, and the fix it was meant to prove worked
on exactly the case that was wrong before.

### per_angle, settled

| | 11-07 | 11-09 |
| --- | --- | --- |
| moves queued | 6 | **26** |
| `per_angle` | A1 37 | A1 37 |
| rows in `assignments` | A1 34 | A1 **37** |
| `reconciled` | (did not exist) | **true** |

Twenty-six moves is four times the load that produced a three-lead gap two days
ago, and `per_angle`, `budget_spent_per_angle` and `rows_in_database` all read
37. `failed: 2, deferred_still_ready: 2, failed_terminal: 0` — two transient
409s from Instantly's own move job and no burned rows, which is the
disambiguation reading correctly too.

### proposal_opens was 0 for a reason, and the reason was mine

Eight days, 28 delivered links, zero rows, and three daily reports in a row
saying the audience would not open the link. On 11-06 I wrote that the handover
was the thing to doubt. The handover was fine.

`outreach-proposal-open` answered a browser preflight with

    Access-Control-Allow-Headers: authorization, content-type

and `supabase.functions.invoke` sends four headers: `authorization`, `apikey`,
`content-type`, `x-client-info`. A reply allowing a subset fails the browser's
check, so **the POST was never sent**. Confirmed against production before
touching anything, with a preflight shaped like the real one.

What makes this worth writing down is how completely it hid. The OPTIONS
returned 200. The edge log held exactly one request in 24 hours, a tidy
preflight, and no invocation. The function body never ran, so it logged
nothing. And `OpenProposal.tsx` had `.catch(() => {})` around the call, so the
TypeError the browser threw went into an empty catch. Every observable signal
said "healthy, and nobody clicks".

Both halves are mine. The allow-list now covers what the client sends and the
reply is built from the list so they cannot drift; a preflight asking for a
header we refuse is logged, because the browser's half leaves no other trace;
`Access-Control-Max-Age` is 60 so nobody is stuck with a cached copy of the
broken answer. The caller still does not await, because the reader must never
wait on a metric, but it no longer discards the result.

Merged as `#369`. **Not deployed** — the deploy was refused twice by the
permission classifier. The page has called `recordOpen` since 10-29 and has
been live since 11-04, so opens begin recording the moment the function ships;
no frontend build is needed for that.

One lap of the same lesson as the decorative set-aside filter on 11-07: a check
that cannot report its own failure reports success.

The corroborating reply arrived the same day. `bill.bailey@musicministryintl.com`
at 15:01: "I was unable to open the proposal link as the code has expired.
Could you please send a new link?" He was sent that link on 10-25 and came back
**fifteen days later**. So the 1-hour-to-6-hour expiry change on 10-29 was
aimed at the wrong failure: the problem is not a reader who is slow by an
evening, it is one who comes back a fortnight later, and six hours cannot serve
that. His notice (N0018927QW013) closes 11-23, so it is still worth having. The
desk drafted a reply 22 minutes after his, so this side stayed out of it.

### The A-line is finished and the B-line is switched off

| | 11-07 | 11-09 |
| --- | --- | --- |
| companies, total | 11,168 | **23,950** |
| …on the B line | 0 | **16,093** |
| A1 queued | 203 | **3** |
| sent today | 43 | **37** against a 217 cap |

A1 met its cap for the last time: 37 sent, 7 dropped stale, 3 left. `job_assign`
has written **nothing** for two days against 1,200 companies considered, and the
breakdown says why: `left_unassigned_at_ceiling {B4: 688, B2: 1}` and
`bline.no_signal: 510`. Essentially every unassigned company is now B-line, the
B-line never falls back to an A angle by design, and `daily_caps` holds
`B2: 0, B4: 0` — deliberately, per the comment in `outreach-assign`
("B-LINE CAPS DEFAULT TO ZERO ... a B cap that is"). So 688 companies a day
with live `competitor_award` signals are routed into a switched-off angle and
refused at a ceiling of `40 × 0`.

Nothing is broken here. It is a new line waiting for someone to turn it on, and
until that happens sending goes to 3 tomorrow and 0 after. That is the decision
worth putting in front of a person today, and not one to make from here: the
caps are the on switch for a cold campaign to 688 strangers with copy this side
has not read.

### `outreach-opportunities` has been out of memory for two days

Three attempts on 11-08 and three on 11-09, every one `546
WORKER_RESOURCE_LIMIT`, including both guarded retries. It last failed this way
on 11-02 and recovered 11-03 to 11-07.

`opp_mem_trace` puts the death at roughly 49,000 of about 81,500 records, heap
11 MB at boot, 25 after the NAICS index, 42 to 45 while streaming. The cause is
in the function's own comment from the previous occurrence: "affordable when the
index held 1,000 companies ... not affordable at 7,326 companies, where three
times as many records reach this point and the run died on
WORKER_RESOURCE_LIMIT". There are now **23,752 live companies**, three times
the count that fix was sized for. `byNaics` holds every one of them before the
stream starts and `best` accumulates per matched company during it.

This is the harvester that writes `rfp_match`, which is what A2 and B2 are made
of. Two days down means two days of no new solicitation supply. Left alone
rather than guessed at: the same function is being extended by the B-line work
right now, and every obvious remedy changes which solicitations get harvested.

### The rest

Bounce **123 / 6,895 = 1.78%** over people contacted, flat against 1.79% on
11-06 and under the gate; A2 2.18%, A4 2.11%, A1 0.76%, nothing near the 5%
per-angle line. Jobs otherwise all 2xx. Audit **196 / 0 / 0** over 6,709 leads,
the 196 still the set deliberately parked on 11-04 (see the correction above:
it was us, not Instantly). Renders clean on all
four live campaigns; `sol_short` bare-number share 20.7%; A2 arms 1,322 speed /
1,329 base against a control frozen at 1,905.

The audit now reads **both** required-variable contracts, `REQUIRED` in
`_shared/outreach.ts` and `REQUIRED_BLINE` in `_shared/bline.ts`. Reading only
the first made every B lead look like an angle with no contract, so question 3
would have passed them whatever their payload held. There are no B leads yet.
I checked whether `outreach-push` had the same gap and it does not: it reads
`REQUIRED[angle] ?? REQUIRED_BLINE[angle] ?? []`, `renderBlineVars` refuses a
blank or a leftover `{{token}}`, and `outreach-assign` throws if the B angles
and the contract disagree. That one was already covered.

**Replies.** `kparks@kpcinc.com` answered the access-for-a-review counter with
**"I'll take access"** on 11-08, and has been asking product questions since,
which the desk has handled. `supplierinfo@dtn.com` is an autoresponder with a
ticket number, recorded as `human_reply = true` — the eighth of that shape.
`sara@regrid.com` is a redirect, not a decline: "I work in the finance
department ... I'm happy to forward you to our SDR", so no suppression, since a
wrong contact is not a no. `needs_human` **8**, `drafted` **43**.

## 2026-11-10 — daily check

**Sending reaches zero tomorrow.** A1 pushed its last 3 rows today (total sending
today: 3, against a 217 cap). A1, A2 and A4 all hold **0 ready**. A5 holds 727
ready against a cap of 0. `daily_caps` is
`{"A1":37,"A2":125,"A4":55,"A5":0,"B2":0,"B4":0}`, and `outreach-assign` wrote 0
rows again: `left_unassigned_at_ceiling {B4: 691, B2: 0}`, `bline.no_signal: 508`,
`signals_loaded` 9,702. So 691 B4 candidates a day with live signals are refused
at a ceiling of `40 × 0`, which is deliberate — the function's own comment reads
"B-LINE CAPS DEFAULT TO ZERO". Turning those caps on starts a cold campaign to
~691 strangers with copy this side has not reviewed, so it is a decision for a
person, not something to switch on from a daily check.

### The A2 experiment, read out

Both A2 comparisons are directional and neither is conclusive, and both stopped
collecting on 11-04.

Treatment against control — the dated, signal-specific copy against the generic
copy sent to the *same eligible population* (A5 rows with `holdout = true`):

| arm | sent | human replies | rate |
|---|---|---|---|
| A2 treatment (dated signal copy) | 2,847 | 44 | **1.55%** |
| A2 control (A5 generic copy, same population) | 1,785 | 17 | **0.95%** |
| A5 true generic (never A2-eligible) | 120 | 1 | 0.83% |

+0.60 points, a 63% relative lift, z = 1.72, two-sided p ≈ 0.085. Directional,
not significant. At these rates 80% power needs roughly **5,500 per arm**; we
have 2,847 and 1,785.

Within A2, the copy arms (`body_variant`, recorded on the assignment and
stripped from the Instantly payload by `outreach-push`):

| arm | sent | human replies | rate | positive |
|---|---|---|---|---|
| base | 1,424 | 19 | 1.33% | 1 |
| speed | 1,423 | 25 | **1.76%** | 3 |

+0.42 points, z = 0.91, p = 0.36 — noise. The coin is fair: 1,427 / 1,423
assigned, against 1,425 ± 27 expected.

**The control arm is frozen, and that is a code gate, not a coincidence.** The
holdout flip reads
`if (angle === "A2" && (caps.A5 ?? 0) > 0 && Math.random() < 0.5)`, so when
`daily_caps.A5` went to 0 on 11-04 the flip stopped firing and every A2-eligible
company now gets A2. The reasoning is sound — a holdout would park a company in
a queue that does not drain — but the consequence is that the control stopped
growing at 1,785 and the treatment/control comparison cannot reach significance
while A5's cap is 0. Whatever that comparison is going to say, it has to be said
from the pre-11-04 cohort, or A5's cap has to come back on.

### `outcomes.substantive` has never been written

NULL on all **6,908** rows. There is no writer anywhere in `supabase/functions`
or `scripts` — the only references read it. One of those reads is a decision:

```
else if (r.first_touches >= 80 && ((r.human_reply_rate ?? 0) >= 6 || r.substantive >= 2 || r.positive > 0)) action = "SCALE: raise caps";
```

`r.substantive >= 2` can never be true, so one of the three SCALE conditions in
`outreach-metrics` is dead. It changes no current verdict — A2 already fires
SCALE through `positive > 0` with 2,847 first touches — so it is inert rather
than wrong today. Left alone on purpose: populating it means defining what
counts as substantive, and reply classification belongs to the desk. Recorded
here so nobody reads `filter (where substantive)` returning 0 as "no
substantive replies". It is a column that looks like a filter and is one in
name only.

### `sol_short` bare numbers: 20.7% was a legacy average, not a live rate

Yesterday's entry recorded a 20.7% bare-number share without saying over what
window. Over all pushed A2 it is 562 / 2,847 = 19.7%, but by week it is:

| week of | A2 sent | bare number | share |
|---|---|---|---|
| 09-21 | 80 | 30 | 37.5% |
| 09-28 | 267 | 28 | 10.5% |
| 10-05 | 676 | 162 | 24.0% |
| 10-12 | 625 | 218 | 34.9% |
| 10-19 | 624 | 71 | 11.4% |
| 10-26 | 542 | 52 | 9.6% |
| 11-02 | 33 | 1 | 3.0% |

The step down between 10-12 and 10-19 is the `solHeadline` fix that title-cases
an all-caps title instead of refusing it. Before it, real titles like
`OK-DEEP FORK NWR-QUARTERS HVAC REPLACEM` and
`Y--BLM-CO GAOA UFO MPLC WAREHOUSE IMPROVEMENT` fell through to the bare
solicitation number; after it they render. The fallbacks left are the ones the
fallback is for — `78--SPORTS EQUIPMENT & APPAREL` and other DLA catalogue
stubs. The lifetime figure is dominated by sends that went out before the fix,
so quote the recent weeks, not the average.

### The rest

Bounce **123 / 6,898 = 1.78%** over people contacted, flat against 11-09 and
under the 2% gate; A1 0.75%, A2 2.18%, A4 2.11%, A5 1.57%, B2/B4 zero. No pause.
All three push runs reconciled: `per_angle {A1:3}` equals
`budget_spent_per_angle` equals `rows_in_database`, `reconciled: true`. All three
sends rendered with no blank required variable. Concentration is healthy — 535
distinct solicitations over 2,847 A2 sends, the largest a single notice at 3.97%.
Audit **196 / 0 / 0** over 6,712 leads, the 196 still the set deliberately
parked in GH-A2-ClosedRFP-Parked on 11-04 — closed solicitations, moved on
purpose from the assessment session. Not a fault, and not Instantly's doing.

The **CORS fix is confirmed live**: a real preflight now returns
`access-control-allow-headers: authorization, apikey, content-type, x-client-info`
and `access-control-max-age: 60`. `proposal_opens` is still 0, but `links_sent`
is unchanged at 28, so nothing has been clickable since the fix shipped — the
number means "no new links", not "the fix did not work".

`opportunities` failed 4× again this morning, all `546 WORKER_RESOURCE_LIMIT`,
the third day. **Sharding landed today** after those runs: the crons now fire
`shard=0..3&shards=4` as `opportunities` / `opportunities_1` / `_2` / `_3`, and
`opportunities_test` succeeded at 21:17 writing 2,115 signals. Tomorrow's
03:00–03:45 window is the first real test. Jobs otherwise all 2xx, including the
new `fit_test` and `opportunities_test`.

**Replies.** One new: `dana@windbornesystems.com`, an out-of-office, correctly
classified `human = False`. Yesterday's three stand as recorded. Desk ledger 239
emails, `needs_human` **8**, `drafted` **43** — unchanged, which means Bill
Bailey's reply has sat `drafted` since 11-09 15:23. His notice closes 11-23, so
there is room, but it is aging; the desk is another session's to send.

### 2026-11-11 01:54 UTC — what the B-line session passed over, verified

The B-line build session (`session_01MZJTSs56CMunCSah9YGMn7`) sent across the
week's scheduled steps. Everything below was checked against a primary source
before being written here, because a message from another session is not itself
evidence.

| claim | verified against | result |
|---|---|---|
| A1/A2/A4 paused on purpose for Veterans Day | Instantly `/campaigns/{id}` | A1, A2, A4 all `status = 2` (paused); A5 `status = 1` |
| 11-11 21:15 UTC resumes them and launches B4 at cap 75 | scheduled task `trig_01V5qnQF8UkLHkhQ4nmFVXhD` | exists, enabled, fires 2026-11-11T21:15:00Z |
| 11-16 21:15 UTC launches B2 at cap 100 after pre-flight | scheduled task `trig_01Aq734We12umFdUDLJrM2ts` | exists, enabled, fires 2026-11-16T21:15:00Z |
| B4/B2 caps are 0 until launch | `outreach.config.daily_caps` | `{"A1":37,"A2":125,"A4":55,"A5":0,"B2":0,"B4":0}` |
| close window 16–30 days, 5 leads per award per day | `outreach-push` `DEFAULT_BUFFERS` on origin/main | `A2_close_min_days: 16`, `A2_close_max_days: 30`, `award_daily_max: 5` |
| push skips federal holidays | `outreach.config.no_push_dates` | contains `2026-11-11` |
| B2/B4 campaigns exist | Instantly | both `status = 0` (draft), as expected pre-launch |

**This corrects last night's headline.** The 11-10 entry above says sending
reaches zero and that turning the B-line caps on "is a decision for a person".
The decision had already been made — the owner approved the Veterans Day pause
and "Option A" (B4 Thursday 11-12 on A5's 12 mailboxes) in the B-line session on
11-10, which this side could not see. B4 goes live today at 21:15 UTC and first
emails land Thursday. The inventory finding stands on its own terms: A1/A2/A4
resume today with 0 ready rows, so the A-line sends only Instantly's own
follow-ups until supply returns, and B4's 75/day is what replaces first-touch
volume, not an A-line recovery.

**Correction to my own 11-09 and 11-10 entries.** Both repeated "the 196 still
the set Instantly moved to a list on 11-04" — *after* the correction at the
11-04 entry above had already established it was us, deliberately, from the
assessment session. Two entries written past a correction already in the same
file. Both sentences are now fixed in place and say who moved them and why.
Nothing in the audit numbers changes; the attribution was the error.

A pause is one of the few states that looks identical whether it was chosen or
whether something broke, and nothing in the database says which. `no_push_dates`
carrying 2026-11-11 is the closest thing to a local record, and it only covers
push, not the campaigns. Worth knowing for tonight's check: a paused A1/A2/A4
before 21:15 UTC today is correct, not a fault.

### 2026-11-11 02:32 UTC — the daily check's instructions were replaced

The owner approved the B-line session's replacement text, so
`trig_01Chf4pyMvETaTgLVCJWNcLp` ("Daily outreach check") now carries it. Stored
verbatim as sent. Nothing else on the task was touched: still `30 23 * * 1-5`,
still enabled, still bound to this session, next run 2026-11-11T23:31Z.

The prompt it replaced was written **2026-10-10** and had drifted far enough to
make a check wrong rather than merely dated: A4 cap 50 against 55, A5 75 against
0, the A2 close window 8-30 against 16-30, the universe 11,008 against 23,752,
46 mailboxes against 48, a 0.94%/2,966 bounce baseline against 1.78%/6,898, an
audit baseline of 2,212 leads against 6,712, and an item 7 still instructing the
A2-vs-holdout experiment that froze on 11-04. B4 and B2 appeared nowhere in it —
no bounce check, no audit, no queue ceiling, no note that they share sending
domains with A5 and A2.

Two mechanical notes for whoever reads the stored text next.

The relay escapes HTML. The message arrived with `&gt;=`, `&lt; 2%` and
`&lt;state&gt;` in three places, and storing those verbatim would have put
escaping artifacts into a live instruction — `www.govhub.online/bids/&lt;state&gt;/`
instead of the real path. All three were restored before storing, and the
stored prompt was read back to confirm it. Worth remembering the next time a
prompt arrives through a session message rather than being typed.

Items 6 and 7 disagree, and item 6 wins. Item 6 says not to count
`outcomes.positive` because it mirrors Instantly's lead-interest flag, which a
person or Instantly's model can change. Item 7 then asks for "positive replies
per person contacted" against 0.66% (A4) and 0.61% (A2) benchmarks — which is
that same flag, and which is also how those two benchmarks were computed. So
item 7's numbers will be read from the reply text and the desk ledger, not the
column, and will not be comparable to those two benchmarks until the benchmarks
are recomputed the same way. Flagged to the owner rather than edited: the text
stored is the text they approved.

## 2026-11-11 — daily check (Veterans Day; B4 launched)

**The 21:15 UTC step ran correctly.** A1, A2 and A4 are back to `status = 1`;
GH-B4-CompetitorWon is ACTIVE with `daily_max_leads` 75 on its 12 mailboxes;
`daily_caps` reads `{"A1":37,"A2":125,"A4":55,"A5":0,"B2":0,"B4":75}`, written
21:17:32 UTC. B2 is still draft at cap 0, for Monday. Push did the right thing
all three runs: `{"pushed":0,"note":"holiday (no_push_dates)"}`.

### Sharding's first real test, and a collision it introduced

Three of four shards passed first time. `opportunities_3` did not:

| time | job | status |
|---|---|---|
| 03:00 | opportunities | 200 |
| 03:15 | opportunities_1 | 200 |
| 03:30 | opportunities_2 | 200 |
| 03:45 | opportunities_3 | **546** |
| 03:45 | **awards** | **546** |
| 03:53 | opportunities_3 (retry) | 500 |
| 04:48 | opportunities_3 (retry) | 200 |
| 09:45 / 15:45 / 21:45 | awards | 200 |

`awards` has fired at 03:45 every day since 11-08 and returned 200 every time.
Today is the first day `opportunities_3` existed at that minute, and both jobs
at that minute died on WORKER_RESOURCE_LIMIT while awards passed at its other
three slots. Sharding put the fourth shard on an already-occupied minute.

It is self-healing — the 04:48 guarded retry carried shard 3 to 200, so the
harvest completed — and `opp_mem_trace` shows the shards are otherwise
comfortable: heap peaks at **27 MB** over 71,364 streamed records, against the
42-45 MB and death at ~49,000 records that preceded sharding. So shard 3's 546
is the collision, not its own weight, and the one-line fix is to move it off
03:45 (03:37 and 03:40 are clear; 04:00 holds `recompetes`). **Not changed from
here**: the opportunities job is the B-line session's live work as of today, the
retry already covers the failure, and a wrong cron edit starves A2/B2 supply.
Handing it over with the evidence instead.

Two smaller notes on the same reading. `job_health.attempt` starts at **1**, so
`attempt = 1` is a first attempt and not a retry — counting those as retries
reports 338 of them on a clean day. And `outreach.config.opp_mem_trace` carries
`updated_at` of 2026-09-29 while holding today's runs, so that row's timestamp
is not written on update and must not be used to judge freshness.

`metrics` at 23:00 returned **504** — the run this check is meant to follow.
A gateway timeout, so it may have done its work before the connection dropped;
worth watching tomorrow rather than acting on one occurrence.

### The bounce denominator is not one number

Measured as yesterday was, against our own pushed first touches, bounce is
**123 / 6,908 = 1.78%**, identical to 11-10: A1 0.75%, A2 2.18%, A4 2.10%,
A5 1.57%. Zero new bounces, which is what a paused A-line and a holiday push
should produce.

I first reported this as 1.90% because I took the denominator from Instantly's
`new_leads_contacted_count` instead. Instantly offers three "contacted" numbers
and for A1 they read **1,063 / 2,166 / 723** (`leads_count`,
`contacted_count`, `new_leads_contacted_count`) — a 3x spread, and
`new_leads_contacted_count` fell for A1 and A5 overnight while the campaigns
still held all 6,712 leads. A 2% gate read against a denominator that can vary
3x and move down is not a gate. **The denominator for this check is our own
`assignments.pushed_at` count**, which only rises and is auditable. Recorded so
tomorrow's figure is comparable to today's.

### B4's copy, read before it sends rather than after

No B4 lead exists yet — assign queues them at 05:00 tomorrow — so the openers
were rendered from the 400 candidate companies instead. Over those 400: rung 1
(competitor, city, amount, agency, NAICS) **81.2%**, rung 2 4.5%, rung 3 1.5%,
rung 5 ("a firm in your state") **11.0%**, and **1.8% held** because no rung
fits, which is `gateBline` refusing to send a blank. Samples at 182-198
characters, inside the 200 limit:

> Barry, Diamond Road Maintenance, Inc. out of Sutherlin just won $470K from
> USDA in NAICS 115310. Most firms in your lane only hear about these after
> award. Want the next 3 that are still open?

Rungs 5 and 6 assert "a firm in your state", so that claim was checked rather
than assumed: across **1,756 distinct awards**, not one is attached to
companies in more than one state. The harvest is state-scoped and the sentence
holds. (The first version of this test grouped by signal id and was worthless —
`outreach.signals` holds one row per company, so states-per-signal is 1 by
construction. A check whose negative answer is unreachable proves nothing.)

**The acronym-casing bug reaches B4 competitor names.** Two of six sampled
openers name "Ttec Government Solutions LLC" (TTEC) and "Asrc Federal Field
Services, LLC" (ASRC); a third reads "Aerovironment, Inc" for AeroVironment.
**1,740 of 6,217** payloads (28%) have the shape that produces this — a short
title-cased leading token — though an unknown share of those are genuine words
("Bell", "Wood", "Cole"), so 28% is an upper bound, not the rate. What is
decisive is where the casing goes: only **4 of 6,217** payloads still hold an
ALL-CAPS name, so the original is destroyed at harvest, not at render. That
makes it the same unfixable-from-a-word-list class as A5's two names today, and
fixable later only if the harvester starts storing the source name alongside
the title-cased one. Worth doing before B4 scales past 75/day.

### The rest

Audit: **2 problems over 6,712 leads**, both the known A5 ALL-CAPS names. PR
#373 is merged, so B4 and B2 are covered (both 0 leads, 0 bad openers). A2 arms
read speed 1,322 / base 1,329 in-campaign, and "queued to state a passed date
**0**, of 336 already past close" — the stale-sequence guard holding exactly
where it was built to.

Inventory: A1 **0** ready, A2 1, A4 **0**, A5 727 against a cap of 0. B4 supply
is **3,629** unassigned B companies with a live `competitor_award` signal =
**48 days** at cap 75, well clear of the 5-day flag and above the ~3,000 the
pre-flight expected.

**One capacity item nobody has looked at.** B4 sends from A5's 12 mailboxes, and
A5 still has **351 leads in flight** (1,820 contacted, 1,469 completed). Twelve
boxes at 25/day is 300 emails/day. B4 at 75 new leads/day reaches roughly
225/day once its 3-step sequence fills, and A5's tail runs until about 11-20, so
the shared boxes are tight for the next week. Instantly throttles rather than
drops, so the symptom would be follow-ups drifting later, not lost mail. No
action; it resolves itself as A5 drains.

**Replies.** One: `diedre@windsorgroupllc.net` (A5), "Thank you for contacting
Windsor Group LLC. Please be advise" — an autoresponder, flagged
`human_reply = true`, which is the eighth shape to be miscounted that way. Not a
decline and not an accept, so no suppression. The stored text is 60 characters
and cut mid-word, which looked like a truncation bug worth chasing; it is not —
across 160 rows with reply text the maximum is **2,000** and the average **853**,
and this is the only row at 60. The message really was that short. Desk ledger
241 emails, `needs_human` **8** (all dated 10-08 to 11-04, none new), `drafted`
**44**.

## 2026-11-12 — daily check (B4's first send)

**B4 sent its first 75 and they went out clean.** Push loaded 42 at 06:00 and 33
at 06:50, then 0 at 07:15 — exactly the cap of 75, with `reconciled: true` on all
three runs and `rows_in_database` matching `per_angle` each time. The 06:50 run
read `already_pushed_today_before_this_run {A2: 1, B4: 42}` out of the database
rather than assuming zero, which is the rule the recurring bug produced.

The lines that actually went out, read from the live leads: 169-189 characters
against the 200 limit, **zero** over length, **zero** containing a link, **zero**
blank, and only 4 of 75 falling to the generic "a firm in your state" rung.

> Ronnie, S.I.T.E. Enterprise out of Miami Gardens just won $33K from USDA in
> NAICS 115310. Most firms in your lane only hear about these after award. Want
> the next 3 that are still open?

First-day bounce **1 of 75 = 1.33%** — one address, far under the 5% per-campaign
gate. Overall, against the pinned denominator (our own `pushed_at` count),
**126 / 6,984 = 1.80%** versus 1.78% on 11-11: three new bounces all day, one
each on A1, A5 and B4. No pause.

### The audit reports 66 problems and 64 of them are benign

B4 shows `ALL-CAPS name 64` of 75 leads. These are real ALL-CAPS strings, not a
false positive on entity suffixes — the `line='B'` load stored company names in
raw source caps:

```
George    RBF PROPERTIES LLC
Rita      PROPRIETARY ACCESS CONTROL ENTERPRISES, INC
Ronnie    ADIRONDACK WILDFIRE DEFENSE LLC
Alyssa    BALDWIN ALYSSA LAUREN
```

First names are correctly cased; it is only `company_name`. **Nobody was shouted
at**, because no B-line campaign interpolates it. Checked across all six live
sequences rather than assumed:

| campaign | `{{companyName}}` in copy |
|---|---|
| B4, B2, A2, A4, A5 | no |
| **A1** | **yes** |

A1 is the only campaign that mails a reader their own company name, and A1 only
ever receives A-line companies, whose names are clean (0 shouty across 1,063
leads). So the exposure is zero today and sits one copy change away: the day a B
campaign adds `{{companyName}}`, or a B company reaches A1, 16,093 shouting names
become visible. This is the "guarantee asserted on one code path must be asserted
on every path" shape — A1's copy depends on `company_name` being display-ready,
and the A-line load provides that while the B-line load does not.

**Not fixed from here, and deliberately not silenced.** The check is honest: the
data really is shouting. The tempting change — teach the audit to ignore a name
field the copy does not interpolate — would make the warning go away rather than
the problem, on the morning a campaign launched. The real fix is the B-line load
title-casing `company_name`, and it must not be a plain `initcap`, which would
turn "RBF" into "Rbf" and reproduce the harvest-casing bug recorded on 11-11.
Until then the audit will report ~64 benign failures a night, which is its own
cost: a check that cries FAIL every morning teaches everyone to scroll past it.

### The 03:45 collision repeated, with the casualty swapped

| date | 03:45 | result |
|---|---|---|
| 11-08 to 11-10 | awards alone | 200 every day |
| 11-11 | opportunities_3 + awards | **both 546** |
| 11-12 | opportunities_3 + awards | shards all 200, **awards 546** |

Yesterday both jobs at that minute died; today all four shards passed and
`awards` took the 546 instead. The casualty swapping is what rules out "shard 3
is simply heavy" — it is contention at 03:45, and whichever job loses the race
dies. `awards` recovered at its 09:45, 15:45 and 21:45 slots (200, 200, 200), so
nothing was lost today, but note `awards` has no attempt-2 retry of its own the
way `opportunities_3` does; it survives only because it runs four times a day.

Second day of the same failure, same one-line fix: move one of the two off 03:45
(03:37 and 03:40 are clear, 04:00 holds `recompetes`). Still not changed from
here — the opportunities job is the B-line session's live work — but a known
daily failure that is tolerated for a third day stops being a handover and
becomes a habit. Worth clearing explicitly either way.

### Two guards that are unproven rather than working

**The 5-per-award cap has never fired.** Today's 75 B4 leads spread over 52
distinct awards with a maximum of 4 naming any one award, and
`held_for_award_pace` read 0. That is consistent — nothing reached 5, so nothing
was held — but it is not evidence the cap works, because the pool contains
**166 awards with more than 5 candidate companies waiting and the biggest at
349**. The spread kept every award under the limit on day one; as the easy
matches are consumed, concentration rises and the cap will eventually bind. Its
positive branch is still untested in production.

**B4's queue reads 3.7 days, which is under the 5-day flag and is not
starvation.** Assign `considered 1200, written 409` (all B4) with
`left_unassigned_at_ceiling.B4 = 0`, so the per-run batch of 1,200 is the limit,
not the 3,000-row ceiling. 409 written − 75 pushed − 55 dropped stale = the 279
ready, and at +334/day net the queue climbs toward its ceiling over about a week.
The arithmetic is the reason it is not a flag; the condition that would make it
one is assign's B4 yield (409/1200 = 34% today) falling under 75 a run.

### The rest

Audit otherwise clean: 0 incomplete, 0 missing first name, 0 leaked `{{token}}`,
0 bad openers on B4 and B2, and "queued to state a passed date **0**, of 336
already past close". A5's two known names are the other 2 of the 66. A2 arms
speed 1,323 / base 1,329.

Inventory: A1, A2 and A4 all **0 ready** — the A-line is sending follow-ups only.
A5 727 ready against cap 0. B4 is the whole first-touch volume now.

"Assi Security out of Irvine" went out in a real opener today; the company is
ASSI Security. That is the 11-11 harvest-casing finding confirmed in delivered
copy rather than in a pre-render — only 4 of 6,217 payloads retain their source
casing, so it cannot be repaired downstream.

**Replies.** None in 26 hours, and B4 has none on day one, so item 7 (B-line
against A-line) is not callable: 0 positives a side against a bar of about 10.
Desk ledger unchanged at 241 emails, `needs_human` **8**, `drafted` **44** —
identical to 11-11, so Bill Bailey's reply has now been drafted and unsent for
three days, with his notice closing 11-23.

## 2026-11-13 — daily check

### 17 people who declined were still mailable, and now are not

The reply desk ran a suppression batch at **12:22 UTC today** and marked 78
emails `suppressed` — 60 `not_interested`, 18 `unsubscribe` — each with a
`suppressed_at` stamp and a null `error`. Cross-checking those 78 addresses
against `outreach.companies`:

| | |
|---|---|
| desk-suppressed addresses found in `outreach.companies` | 78 |
| actually `suppressed = true` | 61 |
| **still mailable** | **17** |

The desk's ledger records the decision; `outreach.companies.suppressed` is what
the pipeline enforces. Two paths, one guarantee, and only one of them asserted
it — the same shape as every other bug in this file.

Checked and ruled out: duplicate company rows (all 17 have exactly one row), and
a recorded failure (the `error` field is null on all of them). I cannot see
inside the desk's write path and must not change it, so the cause is still open.
What I could do is honour the stops, which the standing constraint directs:
**all 17 are now suppressed by exact email**, each with the desk's own category
and today's date in `suppressed_reason`, that person only, company untouched.
`outreach.companies.suppressed` went 198 → 216 (the 17 plus the explicit opt-out below).

Worth re-running this cross-check daily: a decline that is recorded but not
enforced is worse than one that was never recorded, because the ledger says it
was handled.

### B4's bounce rate, measured the only way that means anything

B4 reads **5 / 150 = 3.33%** cumulative, against 1 / 75 = 1.33% yesterday. The
cumulative figure is misleading, and the reason is worth keeping:

**All five bounces are from the 11-12 cohort.** None is from today's send. So
the cohort that has had time to report is at **5 / 75 = 6.7%**, and today's 75
are at 0-so-far, which means nothing yet. The lag is measured, not assumed:
yesterday at 23:32 that same cohort showed **1** bounce; tonight it shows **5**.
Four fifths of its bounces arrived after the send day's evening check.

So a campaign-level cumulative rate systematically understates a ramping
campaign: the newest cohort joins the denominator immediately and the numerator
days later. **Read the gate per cohort, on cohorts at least about 48 hours old.**
On that basis B4's real rate is near 6-7%, over the 5% per-campaign line.

Not a domain problem, which was the thing to rule out first because B4 shares
govhubnow / govhubhq / govhubsubmittals / govhubrfp with A5:

| sending domain | B4 sends | bounces |
|---|---|---|
| govhubnow.com | 36 | 2 |
| govhubhq.com | 37 | 1 |
| govhubsubmittals.com | 40 | 1 |
| govhubrfp.com | 37 | 1 |

An even spread across all four rules out one bad domain, and A5 on those same
domains moved 31 → 32 on 1,905 contacts. The five addresses are patterned
first-initial-plus-surname and first.surname at real company
domains, which points at list quality in the 11-07 B-line load
rather than reputation.

**B4 was not paused, and the reason is the calendar.** All four push crons are
`* * 1-5`, weekdays only, so B4 sends nothing on Saturday or Sunday; the next
first touch is Monday 06:00 UTC. Pausing tonight would stop nothing that is
about to happen, and the weekend lets the 11-13 cohort report, so Monday's
decision rests on two mature cohorts instead of one. Overall is still
**131 / 7,059 = 1.86%** against the 2% gate, rising 1.78 → 1.80 → 1.86.

### Monday's B2 pre-flight will hold, on two of its four conditions

The scheduled step at 11-16 21:15 checks four things. Two already fail:

| condition | required | actual |
|---|---|---|
| B2 supply, fit/plausible, >= 16 days out | >= 500 | **198** |
| B4 bounce | < 2% | **3.33%** |

So B2 will not launch Monday unless supply roughly triples and B4's rate falls,
and the step holding it is the designed behaviour, not a fault. Flagging three
days early because the fit judge is what moves the supply number (9 runs a day,
40 per run), and because B4's bounce rate is the other half and is going the
wrong way.

### The 03:45 collision, third consecutive day — fix identified, blocked

Both jobs returned 546 again this morning; `opportunities_3` recovered on its
03:53 retry, `awards` has no retry at that slot and relied on 09:45. Three days:
11-11 both failed, 11-12 awards failed, 11-13 both failed.

`cron.job` shows exactly two entries at minute `45 3`, fired simultaneously by
pg_cron while both are at their heaviest (boot), and the shard bodies only run
about 7 seconds, so the overlap is the whole problem:

```
[24] outreach-awards             45 3 * * *
[69] outreach-opportunities-s3   45 3 * * *
```

The clean fix touches none of the B-line session's work. `outreach-awards`
jobid 24 is a separate entry from its 09:45 / 15:45 / 21:45 siblings (jobids 37,
38, 39), so moving it moves only the colliding slot, and 03:58 is free — the
only minute-58 job is `outreach-opportunities-warm` at 02:58, and 03:58 sits
five minutes clear of the 03:53 retry and well before 04:30:

```sql
select cron.alter_job(24, schedule := '58 3 * * *');
```

**I ran that and the permission classifier refused it** (`Modify Shared
Resources`), which is a fair call on a shared schedule. Handing the statement
over rather than working around it. It is reversible with
`select cron.alter_job(24, schedule := '45 3 * * *');`.

### The award-pace cap fired

Yesterday this file recorded the 5-per-award limit as unproven because its
positive branch had never executed. Today's 06:00 push reported
**`held_for_award_pace: 1`**. First time. One lead held, so the guard works as
written; "unproven" can come off it.

### Replies

Five, and two are accepts.

- **a B4 lead on a gmail address — "Yes please"**, B4's first reply and an
  accept against "Want the next 3 that are still open?". Desk has it `drafted`.
- **an A2 lead on a gmail address — "Yes"**, against "want me to send you
  the next few open bids that fit your NAICS as they post? A yes is all I need."
  Checked for the trap in item 6 — a "Yes" quoting the retired step 4 is a
  decline — and it does not apply: the quoted ask is the current one. Desk has
  it `needs_human`.
- an A2 lead at a technology firm — "No thank you please remove me from your
  notifications". Suppressed, that person only, with reason and date. The desk
  had it as `suppressed` in the ledger while the row was still mailable; this is
  one of the 17 above.
- an A1 lead on a gmail address — out of office, correctly `human = false`. Its
  stated return date, "Thursday, November 12, 2026", is already past, so the
  autoresponder itself is stale. No action.
- an A1 lead at a medical-device firm — "I am no longer using this email account",
  with a named successor (named in the reply) and a personal
  address. Correctly `human = false`. **Not suppressed from here**: the desk
  classified it `no_action` twice and reply classification is the desk's, not
  mine. Flagging it instead, because a confirmed-dead mailbox that stays
  mailable is a guaranteed future bounce in a week when bounce is the number
  under watch, and the successor is sitting in the text.

Desk ledger **246** emails (241 yesterday): `needs_human` **9**, `drafted`
**45**, and the new `suppressed` **78**. `no_action` fell 154 → 79 in the same
reclassification.

### The rest

Push put B4's full **75** in one 06:00 run with `reconciled: true` and nothing
left for 06:50 or 07:15. Audit **134** problems: 132 are the B4 ALL-CAPS company
names recorded on 11-12 (still benign — no B-line campaign interpolates
`companyName`) and 2 are A5's known names. 0 incomplete, 0 missing first name,
0 leaked tokens, 0 bad openers. That benign count grows about 66 a night as B4
scales, which is the cost of leaving it.

Inventory: A1, A2, A4 all **0 ready**. B4 293 ready = 3.9 days at cap, still
ramping (+334/day gross from assign).

One copy note from the delivered subjects: B4 step 1 reads **"next 3 in
236220"** — the bare NAICS code, unlabelled. `b2Subject` already refuses a bare
solicitation number on the grounds that it "reads like a part number in a
sentence"; the same objection applies here, and "next 3 in NAICS 236220" would
cost nothing. The opener itself labels it correctly.

## 2026-11-16 — B2 launch day, and why it cannot launch

### The fit judge was filtering on a floor the senders abandoned six days ago

B2's pre-flight needs 500 fit-or-plausible signals at least 16 days from close.
It reads **0**, down from 198 on Friday. The cause is one constant:

```
outreach-fit     A2_FLOOR_DAYS = 8      <-- "Assign's A2 floor"
outreach-push    A2_close_min_days = 16
outreach-assign  ASSIGN_BUFFERS.rfp_match = 16
outreach-signals RFP_WINDOW_MIN_DAYS = 16
```

Assign and push moved to 16 on 11-10; the judge's copy stayed at 8. The judge
filters on its own floor and takes the **soonest close first**, so a floor below
the senders' does not merely admit dead signals — it admits them in preference
to live ones. Every run spent its whole budget on the 8-to-15 day band that both
senders refuse.

Measured before the fix, on B-line `rfp_match` signals:

| | |
|---|---|
| signals | 11,899 |
| judged by the fit judge | 689 (5.8%) |
| came back fit or plausible | 492 |
| of those, at least 16 days out | **3** |
| of those 492, sitting at exactly 14 days | **455** |
| unjudged signals already above the 16-day floor | **7,159** |

So the judge was working, its verdicts were sound (71% fit or plausible, close
to the documented ~80%), and essentially none of its output could ever be sent.
No amount of throughput would have fixed it: 7,159 usable signals sat unjudged
while the budget went to the expiring tail.

`A2_FLOOR_DAYS` is now 16. **The deploy is blocked** by the permission
classifier, so the fix is committed and pushed but not live:

```
npx -y supabase@2.118.0 functions deploy outreach-fit \
  --project-ref iqekrwearenblsmhvdjn --use-api --no-verify-jwt
```

Until it ships, B2 supply cannot build and tonight's pre-flight will hold —
correctly.

**The guard read three of the four sources.** `close-floor.test.mjs` checks
push, assign and the opportunities window against each other and passed every
day for six days while the fourth enforcer sat at half the value. It now reads
the judge's floor too. The check was added against the unfixed constant first
and watched to fail (`fit 8, push 16`) before the value was changed.

One residual, left deliberately rather than given a fourth distinct value: the
judge runs up to a day before assign, so a signal admitted at exactly the floor
can be a day under it by the time assign looks. That wastes the leading edge of
each run — roughly the 16-day bucket. Raising the judge alone to 17 fixes it and
also means four numbers instead of one.

### B4's first three days

225 first touches, exactly 75 on each of 11-12, 11-13 and 11-16, `reconciled:
true` on every run, `blocked_incomplete` 0 and `blocked_blank_on_lead` 0
throughout. The award-pace cap, recorded as unproven on 11-12 and exercised once
on 11-13, held **11** leads today: concentration is rising as predicted.

**Bounce by cohort, which is the only reading that means anything here:**

| cohort | sent | bounced | rate |
|---|---|---|---|
| 11-12 | 75 | 5 | 6.7% |
| 11-13 | 75 | **0** | 0.0% |
| 11-16 | 75 | not sent yet | — |

**This corrects Friday's entry.** It read the 11-12 cohort's 6.7% as the
forward-looking rate and said B4's "real rate is near 6-7%, over the 5%
per-campaign line". The 11-13 cohort came in at zero. Five bounces was too small
a sample to carry that conclusion, and the cohort method — right in itself — was
used to over-read n=5. Cumulative is 5/150 = 3.33%.

### B4 is throttled behind A5 on all twelve shared mailboxes

Today's 75 leads were created at 06:00:19 UTC with `status: 1` and
`status_summary: {}`. B4's window is Mon-Fri 09:00-16:00 America/Detroit, which
opened and closed in full today. **Nothing sent.** Both earlier cohorts sent on
their creation day.

Worse, `emails_sent_count` is **150** against 150 contacted leads — exactly one
email each. **No follow-up has ever gone out on B4**, and with step delays of
3 and 5 days the 11-12 cohort's step 2 fell due today (Sunday slid to Monday).

B4's twelve mailboxes are the *same twelve* A5 uses — all 12 of 12 shared — and
A5 has **435 leads in flight** with 6,696 emails sent. Twelve boxes at 25/day is
300 emails/day for both campaigns together. Today those boxes had to carry A5's
follow-ups, B4's step 2 for the 11-12 cohort and B4's step 1 for 75 new leads.
B4 got none of it.

Flagged on 11-11 as "tight for the next week" with the expected symptom being
"follow-ups drifting later". The actual symptom is harsher: an entire day of
B4 sending did not happen, and no reader has yet seen email 2 — the one that
carries the `www.govhub.online/bids/<state>/` link. A5's tail is said to finish
around 11-20.

### Saying yes still does not reach the proposal pipeline

`outreach.proposal_accepts` is the gate `stage_candidates` requires, and it is
fed by a script someone runs — `scripts/outreach/sync-proposal-accepts.mjs`,
which prints a review table and writes nothing without `--apply`. That gate is
deliberate and right: an accept row authorises creating an account at a real
person's address off a model classification.

Three accepts are queued behind it:

| angle | reply | accepted |
|---|---|---|
| A5 | "Yes that would be great" | 2026-11-05 |
| B4 | "Yes please" | 2026-11-13 |
| A2 | "Yes" | 2026-11-13 |

The oldest has waited **eleven days**. The B4 one is that campaign's first
accept. None has a staged proposal, so none has been handed anything.

### `suppressed` means two different things, and the accept gate cannot tell

The sync refuses any suppressed company with "may not be mailed, so may not be
provisioned". That is right for an opt-out and wrong for bookkeeping, and of
216 suppressed companies:

| reason | count | consent? |
|---|---|---|
| "present in Instantly (any wave, any status)" | 119 | no — de-dupe |
| "pushed to Instantly in a prior wave" | 35 | no — de-dupe |
| declined / asked to stop / dead mailbox | ~62 | yes |

So **154 of 216 suppressions are mailing bookkeeping**, not a refusal. Two
desk accepts are blocked by one, and one of them is **the prospect who accepted
the access-for-a-review counter on 11-08 and has been asking product questions
since** — the most engaged lead in the pipeline, treated by the gate exactly as
if she had asked us to stop.

The other four accepts the sync skips as suppressed are genuine declines, so
the refusal is doing real work; it just cannot distinguish the two populations.
A reason-aware check would need to be written against the consent reasons rather
than the boolean. Not changed from here: it is a consent gate, and widening it
on my own reading is the one kind of mistake that cannot be undone by a revert.

### Content quality is sound

Over 225 B4 leads and 5,913 A-line leads: **0 incomplete, 0 missing first name,
0 leaked `{{token}}`, 0 bad openers.** The audit's 198 "problems" are 196 B4
ALL-CAPS company names — still benign, since no B-line campaign interpolates
`companyName` — plus A5's two known names.

Matching holds where it can be checked: B4 names a real competitor award in the
reader's NAICS, and the harvest is state-scoped (1,756 distinct awards, not one
attached to companies in more than one state), so "a firm in your state" is
true. B2 only renders for a solicitation the fit judge rated fit or plausible,
which is precisely why its supply is gated on the judge working correctly.

### 2026-11-16, after the 21:15 step — the pre-flight held, as predicted

Confirmed rather than inferred: GH-B2-MatchedRFP is still `status = 0` (draft)
and `daily_caps` still reads `"B2": 0`, **last written 2026-11-11 21:17:32** —
so tonight's step touched nothing. It declined to launch, which is its decision
and the right one on 0 usable signals against a bar of 500.

**The 03:45 collision is on its fourth consecutive day** (11-11, 11-12, 11-13,
11-16), both jobs returning 546 again. `opportunities_3` then failed its 03:53
retry with a 500 and recovered at 04:48; `awards` recovered at 09:45, 15:45 and
21:45. `opportunities_2` also took a 500 at 03:30 today and recovered at 03:38.
Nothing was lost, and the one-line fix recorded above is still waiting on the
permission to run it. Four days of a diagnosed, reproducible failure is no
longer a handover.

`metrics` returned 200 at 23:00, recovering from Friday's 504. `fit` ran its
full nine times, `assign` once, all 2xx.

### The pinned bounce denominator needs one more condition

Friday's entry pinned the denominator to our own `assignments.pushed_at` count
because Instantly's three contacted fields disagree and can move down. That was
right for the reason given and it is **wrong today**, because pushing a lead and
contacting a person stopped being the same event:

| | |
|---|---|
| B4 pushed (our database) | 225 |
| B4 contacted (Instantly) | 150 |
| bounce over pushed | 5/225 = 2.22% |
| bounce over contacted | **5/150 = 3.33%** |

Seventy-five leads were created and never emailed, so the pushed count flatters
the rate by a third. A bounce rate is bounces over *people who were mailed*, and
push only approximates that while Instantly keeps up. The rule becomes: use
`new_leads_contacted_count`, cross-check it against our pushed count, and when
they diverge treat the **lower** as the denominator and the gap as a throttling
signal worth its own look. Today's gap of 75 is exactly the throttling recorded
above.

Overall, measured that way, bounce is unchanged and under the gate: A1 0.85%,
A2 2.18%, A4 2.10%, A5 1.68%, B4 3.33%, nothing near the 5% per-campaign line.

### B4 did send today, and it chose follow-ups

An earlier reading of `emails_sent_count` as 150 against 150 contacted was taken
mid-check and read as "no follow-up has ever gone out". By the end of the same
check it was 198. Reading the leads directly settles it:

| furthest step delivered | leads |
|---|---|
| step 1 only | 102 |
| **step 2** | **48** |
| never sent | 75 |

So the twelve shared boxes gave B4 about 48 emails today and Instantly spent
them advancing the 11-12 cohort to step 2 — the first email carrying the
`bids/<state>/` link — rather than starting any of the 75 new leads. Twenty-seven
of that cohort are still waiting on a step 2 that fell due today, and they will
compete with tomorrow's 75. B4 is not stalled; it is running at a fraction of
its 75/day intent, and the backlog is now 102 emails behind.

One reply across the whole campaign so far: the 11-13 accept. Over the 150
people actually contacted that is 0.67%, which happens to land on A4's 0.66%
benchmark and means nothing at n=1.

## 2026-11-17 04:16 UTC — both fixes applied, and the fit judge is destroying supply

### The two changes

`cron.alter_job(24, schedule := '58 3 * * *')` applied. Minute `45 3` now holds
only `outreach-opportunities-s3`; `outreach-awards` sits alone at 03:58 and its
09:45 / 15:45 / 21:45 siblings are untouched. The change landed six minutes
after this morning's 03:45 run, so **11-17 was the fifth collision** (both jobs
500 this time rather than 546) and the fix bites from 11-18.

`outreach-fit` deployed with `A2_FLOOR_DAYS = 16`; the live function was read
back to confirm. **The floor fix works at the selection level**, which is worth
stating precisely because the headline number did not move:

| runway band | judged | verdicts |
|---|---|---|
| 8-15 days (selected under the old floor) | 700 | plausible 405, fit 91, mismatch 98, unknown 106 |
| **>= 16 days (selected under the new floor)** | **42** | **unknown 40**, fit 2 |
| under 8 days / expired | 168 | unknown 130, plausible 20, fit 12, mismatch 6 |

Before the deploy that band held 2. The two post-deploy runs put 40 signals into
it, every one of them above the floor. The judge is now picking the right
signals. It is simply unable to judge them.

### The judge has been writing API billing failures into the signal payload

Every verdict since about 03:20 UTC reads:

```
judge HTTP 400: {"type":"error","error":{"type":"invalid_request_error",
"message":"Your credit balance is too low to access the Anthropic API ...
```

That is recorded as `fit: "unknown"`, and the selection query is
`.is("payload->>fit", null)`. **A signal written as `unknown` is never offered
to the judge again.** So each run during the outage permanently removes forty
signals from B2's eligible pool — not delayed, removed.

Measured at 04:16: **240 signals** carry a `fit_reason` naming the credit error,
**40 of them above the 16-day floor**. Three runs have fired (03:32, 03:52,
04:12) and five more are scheduled today — 04:32 and 04:52 on `outreach-fit`
(jobid 54, `12,32,52 3,4 * * *`), then 09:12, 13:12 and 17:12 on
`outreach-fit-day` (jobid 55). Left alone that is roughly 200 further signals.

**I could not stop it.** `cron.alter_job(54, active := false)` and the same for
55 were refused by the permission classifier as a destructive action, which is a
fair distinction from the reschedule that was authorised. The two statements
that stop the bleeding:

```sql
select cron.alter_job(54, active := false);
select cron.alter_job(55, active := false);
-- and to resume once the API credit is restored:
select cron.alter_job(54, active := true);
select cron.alter_job(55, active := true);
```

The burned signals are recoverable, because they were never actually judged —
deleting the bogus keys makes them eligible again:

```sql
update outreach.signals
   set payload = payload - 'fit' - 'fit_reason'
 where kind = 'rfp_match'
   and payload->>'fit' = 'unknown'
   and coalesce(payload->>'fit_reason','') like '%credit balance is too low%';
```

Only the fit judge shows the error so far; nothing else wrote a job body
mentioning it. Proposal generation uses the same API, so the three accepts
waiting at the provisioning gate would hit the same wall if they were run now.

### What this means for B2

B2's supply problem has two causes stacked, and only one is fixed. The floor
mismatch was real — the 455-at-exactly-14-days measurement on 11-16 is not
explained by anything else — and it is now corrected. But while the judge cannot
reach the API, no floor setting produces a usable verdict, and every run makes
the pool smaller. B2 cannot launch until the API credit is restored, the crons
are resumed, and the 240 burned signals are returned to the queue.

## 2026-11-17 — daily check: the floor fix paid off, and I overstated this morning's damage

### Correction: the burned signals were not lost

This morning's entry said a signal written `fit: "unknown"` is "never offered to
the judge again" and that each failed run "permanently removes forty signals —
not delayed, removed". **That was wrong**, and the alarm I raised on it was
overstated.

| | 04:16 | 23:32 |
|---|---|---|
| signals carrying the credit error | 240 | **64** |
| of those, above the 16-day floor | 40 | **0** |

The selection filter does exclude a signal whose `fit` key is set, so that half
was right. What I missed is that the opportunities harvester rewrites payloads
for companies with no final assignment, which clears the bogus key on its next
run. All **64** survivors sit on companies with a `pushed` assignment — exactly
the set `replace_signals` skips and the judge would never serve anyway, since
`pushed` is in its `FINAL` set.

So the permanent loss is **zero**, and the real cost was about one harvester
cycle of delay. I had the mechanism half-read and reported the alarming half.

### The API credit came back, and the floor fix worked

The judge recovered during the 04:52 run and has been healthy since:

| run | 03:12 | 03:32 | 03:52 | 04:12 | 04:32 | 04:52 | 09:12 | 13:12 | 17:12 |
|---|---|---|---|---|---|---|---|---|---|
| unknown of 40 | 5 | 37 | 35 | 40 | 40 | 23 | **3** | **9** | **1** |

And the payoff test on yesterday's `A2_FLOOR_DAYS` change, which could not be
run while every verdict was an API error:

| | last night | 04:16 | now |
|---|---|---|---|
| fit/plausible with >= 16 days runway | 3 | 2 | **61** |
| B2 pre-flight supply (companies) | 0 | 0 | **61** |

Supply is building for the first time. Three healthy runs produced about 59 of
those 61, so roughly 20 usable-and-in-window verdicts per run and ~180 a day
across nine runs. On that rate B2's 500 bar is about two to three days out —
around 11-20 — provided the judge stays funded and the 7,000-odd unjudged
signals above the floor hold up. That is a projection from three runs, not a
promise.

### The cron move is confirmed

`outreach-awards` ran at its new **03:58 slot and returned 200**. Today's 03:45
failure happened before the change landed, so tomorrow is the first morning
`opportunities_3` has that minute to itself. Shard 3 still failed at 03:45 and
again on its 03:53 retry today, recovering at 04:48.

### Bounce is creeping toward the gate

| | A1 | A2 | A4 | A5 | B4 | overall |
|---|---|---|---|---|---|---|
| rate | 1.20% | 2.18% | 2.11% | 1.68% | **2.61%** | **1.94%** |

Measured against the lower of contacted and pushed, per yesterday's rule. The
trend across five readings is 1.78 → 1.80 → 1.86 → 1.84 → **1.94**. Nothing
triggers the rules — the overall is under 2% and no campaign is near 5% on 50+
contacts — but the overall is now one ordinary day from the gate, and B4 is the
campaign pulling it up. Worth a decision before it forces one.

### The suppression gap recurs daily

The desk's suppressed list grew 78 → 79, and the new one was **not enforced** in
`outreach.companies`: category `not_interested`, `suppressed_at` 2026-11-16
15:10, still mailable tonight. Suppressed, that person only, with reason and
date; the count went 216 → 217. The 17 fixed on 11-13 all held, so this is not a
one-off backlog but a leak that reopens whenever the desk classifies a decline.
**The cross-check belongs in the daily run** until the desk's write path is
fixed: pull the desk's `suppressed` addresses, compare against
`outreach.companies.suppressed`, and enforce the difference.

### The rest

Push put B4's full **75** in (18 + 42 + 15), `reconciled: true` on all three
runs. B4 delivery is improving but still behind: **80 emails sent today**, 144
leads now at step 2, and **70 still never sent**. Audit 262 problems — 260 are
the benign B4 ALL-CAPS company names and 2 are A5's known pair; 0 incomplete,
0 missing first name, 0 leaked tokens, 0 bad openers. A2's "already past close"
count is now 0.

Two replies, both autoresponders. One (A1) is flagged `human_reply = true` while
reading "employees want to thank you for e-mailing us and will try to respond to
you in a timely manner" — the ninth autoresponder shape to be miscounted that
way. Neither is a decline or an accept, so no suppression. Desk ledger **249**
emails, `needs_human` **9**, `drafted` **45**.

The three accepts recorded on 11-16 are still queued behind the manual
provisioning gate, and the two blocked by a de-dupe suppression are still
blocked.

## 2026-11-18 — assign stalled B4 to zero, and the reason is on page one of this file

### What happened

`outreach-assign` wrote **0 rows** this morning: `considered 1200, written 0,
bline.no_signal 1178`. Push then sent 66 instead of 75 and left B4's queue at
**1 ready**. Tomorrow would have been zero.

The cause is not supply. **1,130 B-line companies hold a live
`competitor_award` and no assignment** — fifteen days of B4 at cap 75. Assign
simply never reaches them, and the proof is one query. Of the first 1,200
signal-bearing unassigned companies in email order:

| | |
|---|---|
| hold a live `competitor_award` (B4-eligible) | **1** |
| hold only `rfp_match` (routes to B2, whose cap is **0**) | **1,100** |
| on the B line | 1,200 |

`withSignal` is built as `byCompany.has(c.id)` — *any* signal earns priority.
An `rfp_match`-only company therefore outranks an award-holder even though B2's
cap of 0 gives it a ceiling of 0 and it cannot be assigned at all. The email
order is deterministic and none of those 1,100 ever leave the pool, so **the
same 1,200 come up every morning**. It is a permanent stall, not a slow day.

**This file already describes the bug, one level shallower.** The comment above
that line records the first version: slots went to companies with no signal
while "A4's queue was EMPTY and it could not fill its own cap, with 341
companies carrying a live competitor_award signal sitting unassigned further
down the list, unreached because assign never got that far." Sorting
signal-bearing companies to the front fixed that. The same sentence now applies
with "signal-bearing but capped at zero" in place of "no signal". The rule was
right when every signal led to a sendable angle and wrong the moment one
angle's cap went to 0.

**Mitigated, not fixed.** One run at a larger walk, which also proves the
diagnosis on the same code and the same data:

| run | considered | written |
|---|---|---|
| 05:00 cron (default limit) | 1,200 | **0** |
| manual, `?limit=4000` | 4,000 | **286** (all B4) |

B4's queue is now **287 ready**, 3.8 days at cap, so tomorrow's 75 is safe. The
cron still passes 1200 and will write 0 again on Friday.

The fix belongs in the split: a signal should earn priority only if the angle it
routes to can actually send. Sketch, not applied — this is the B-line session's
function and the mapping from kind to angle differs by line:

```ts
// A signal only earns a slot if its angle has somewhere to put the lead.
const useful = (c: Company) => (byCompany.get(c.id) ?? []).some((s) => {
  const b = String(c.line ?? "A") === "B";
  if (s.kind === "competitor_award") return (ceiling[b ? "B4" : "A4"] ?? 0) > 0;
  if (s.kind === "rfp_match")        return (ceiling[b ? "B2" : "A2"] ?? 0) > 0;
  return !b && (ceiling.A1 ?? 0) > 0;
});
```

Raising the cron's `limit` would also work and is a worse answer: it spends four
times the attention to step over the same 1,100 companies every morning.

### A second, independent truncation

`signals_loaded: 20000` is a cap, not a count:

```js
for (let page = 0; page < 20; page++) { ... .range(page*1000, page*1000+999) }
```

There are **21,483** signals at status new/approved, so **1,483 are invisible to
assign**, among them 82 of B4's eligible award signals. The comment states the
assumption that made it safe — "Signals are bounded by the universe ... both
simpler and safe **at this size**" — and the 11-07 load of 16,093 companies
ended that size. Smaller in effect than the stall above, and the same family:
a constant that was ample until the universe grew past it.

### The 03:45 fix is confirmed

First clean morning in five days:

| 03:00 | 03:15 | 03:30 | **03:45** | **03:58** |
|---|---|---|---|---|
| 500, retry 200 at 03:08 | 200 | 200 | **200** | **awards 200** |

`opportunities_3` passed at 03:45 on its first attempt and `awards` passed at
its new 03:58 slot. Shard 0's 500 at 03:00 is unrelated — nothing else runs at
that minute — and its guarded retry caught it.

### Correcting last night's bounce warning

I wrote that bounce was "one ordinary day from the gate". It eased instead:

| 11-13 | 11-16 | 11-17 | 11-18 |
|---|---|---|---|
| 1.86% | 1.84% | 1.94% | **1.90%** |

The numerator has not moved in three days — **132 bounces** on 11-16, 11-17 and
11-18 alike. The rise to 1.94% was the denominator catching up, not
deliverability degrading, and B4 fell from 2.61% to 1.97% purely because its
contacted count grew while its six bounces stayed six. A rate that moves only
because its denominator moved is not a trend, and I should have said so rather
than flagging a creep.

### B2: supply is building, but nothing will launch it

| | 11-17 | 11-18 |
|---|---|---|
| fit/plausible with >= 16 days runway | 61 | **197** |
| B2 pre-flight supply (companies) | 61 | **197** |

+136 in a day against a bar of 500, so roughly two more days. The judge is
healthy: today's elevated `unknown` counts (17, 18, 21, 19 in the early runs)
are **genuine verdicts**, not the API failure — "No solicitation description
given; NAICS 541614 matches but the code alone isn't evidence" is the judge
working. The only rows still carrying the credit error are the same 64 frozen on
already-pushed companies.

**But the launch step is spent.** `trig_01Aq734We12umFdUDLJrM2ts` reads
`enabled: false`, `ended_reason: run_once_fired`, last fired 2026-11-16
21:16:05. It was a one-shot, it held correctly on 0 supply, and it disabled
itself. Nothing now re-checks the pre-flight, so when supply passes 500 in a
couple of days **no automation will act on it**. Re-arming that is the owner's
call, not something to create from here.

### The rest

Audit 320 problems: 318 are the benign B4 ALL-CAPS company names and 2 are A5's
known pair; **0 incomplete, 0 missing first name, 0 leaked tokens, 0 bad
openers** across 366 B4 and 5,913 A-line leads. Inventory: A1, A2, A4 all 0
ready; A5 727 against cap 0; B4 287 after the mitigation.

The suppression cross-check ran clean for the first time: **79 desk-suppressed
addresses, 79 enforced, 0 still mailable.** Yesterday's leak was the last one
outstanding.

One reply, and it is the dead BioCircuit mailbox **for the second time** — "I am
no longer using this email account", with the same named successor. The desk
still has it `no_action`, and classification is the desk's, so it stays flagged
rather than overridden. But the address has now been mailed at least twice since
11-13 and answered identically both times, which is as clear as a dead mailbox
gets. Desk ledger **250** emails, `needs_human` **9**, `drafted` **45**.

## 2026-11-19 — B2 launched, and B4 has under three days left

### B2 is live

Someone set `daily_caps.B2 = 50` at **03:39:39 UTC** today and activated the
campaign: status 1, `daily_max_leads` 50, 21 mailboxes, and **9 emails sent** —
B2's first. Not the 100 the spent pre-flight specified, so this was a fresh
decision rather than that step running late.

Worth recording how this nearly got misreported here. Push's summary showed
`per_angle {B2: 9, B4: 43}` and yesterday's cap for B2 was 0, which reads as a
cap violation — nine leads pushed against a budget of nothing, into a campaign
that had been in draft. Reading `daily_caps` before writing that down is what
turned a fabricated alarm into a launch notice. The lesson is narrow and worth
keeping: a counter that looks impossible against yesterday's configuration is
first evidence that the configuration changed.

Push sent 9 of the 50 because **`held_for_solicitation_pace` held 24** of the 33
rows assign wrote. That is the per-solicitation pace limiter doing its job on a
cohort concentrated across few notices, not a fault.

### B2's first nine read well

180-182 characters against the 200 limit, **0 over length, 0 containing a link,
0 blank**, close dates Dec 8-16 (19 to 27 days out, inside the 16-30 window),
and **8 distinct solicitations across 9 leads, at most 2 per notice**.

> Gordon, this DoD bid fits your NAICS and closes Dec 8. One missed form or page
> limit is enough to get a bid like this tossed. Want the list of what would
> disqualify you on this one?

### B2's most specific opener cannot fire

Every one of those nine says "this DoD bid" rather than naming the
solicitation. That is the ladder falling back, and the arithmetic says it will
fall back essentially always:

| | |
|---|---|
| `B2_TAIL` length | **126** chars |
| rung 1 skeleton, 2-char name, "DoD", empty title | **181** chars |
| characters left for the title inside the 200 cap | **19** |
| title length `b2Opener` actually admits | **48** |

So the rung that names the solicitation needs a title of about 19 characters or
fewer, while the gate above it accepts 48 — which reads, on the page, as though
titles up to 48 will be used. Measured over the nine live leads: rung 1 **0**,
rung 2 (agency only) **8**, rung 3 (neither agency nor title) **1**.

B4 does not have this problem: its tail is 94 characters and its rung 1 fires on
81% of leads. The difference between the two campaigns is entirely the 32
characters of extra tail.

Not changed from here — this is live copy on a campaign launched twelve hours
ago, and the fix is a judgement about which sentence to shorten, not a
correctness repair. The solicitation does still reach the reader in the subject
line, which `b2Subject` builds separately.

### B4 runs dry on Monday

`assign` wrote **33 rows today, every one of them B2, and zero B4**:

```
tally: {"A1":0,"A2":0,"A4":0,"A5":0,"B4":0,"B2":33}
```

This is the 11-18 stall, unchanged, and B2's launch has made it worse rather
than better: the 1,100 `rfp_match`-only companies at the front of the email sort
are now *legitimately* assignable, so they consume the whole 1,200-company walk
on merit, and B4's award-holders are still further down the list where assign
never reaches them.

B4's queue is **208 ready** after pushing its full 75 today. At 75 out and 0 in,
that is **2.8 days** — Friday, Monday, and part of Tuesday. The 1,130 eligible
award-holders are still waiting.

Yesterday's mitigation (one manual run at `?limit=4000`) would work again and is
still the wrong answer twice over: it spends four times the attention to step
over the same companies, and it has to be remembered by hand every day. The fix
in the `withSignal` split is sketched in yesterday's entry.

### The 03:45 fix is holding

Second clean morning, every job first-attempt 200:

| 03:00 | 03:15 | 03:30 | 03:45 | 03:58 | 09:45 | 15:45 | 21:45 |
|---|---|---|---|---|---|---|---|
| 200 | 200 | 200 | **200** | **200** | 200 | 200 | 200 |

### The rest

Bounce **134 / 7,052 = 1.90%**, flat against yesterday: A1 1.09%, A2 2.18%,
A4 2.11%, A5 1.68%, **B4 2.11%** (two new today), **B2 0 of 9**. Nothing near
the gates.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 441 B4, 9 B2 and 5,913 A-line leads. The 385 flagged are 375 B4
and now **8 B2** ALL-CAPS company names, plus A5's known pair. The B-line load's
raw-caps company names therefore reach B2 as well as B4 — still benign, because
neither campaign interpolates `companyName`, as checked across all six sequences
on 11-12.

One reply: a B4 out-of-office, correctly `human = false`. Desk ledger **251**
emails, `needs_human` **9**, `drafted` **45**.

The suppression cross-check ran clean for the second day: **79 desk-suppressed,
79 enforced, 0 still mailable.**

## 2026-11-20 — the stall reached B2, and four people are still waiting for a yes to be answered

### assign wrote three rows today

Third day of the 11-18 stall, and it has stopped being a B4-only problem:

| | 11-18 | 11-19 | 11-20 |
|---|---|---|---|
| assign `written` | 0 | 33 (all B2) | **3** (all B2) |
| B4 ready at check time | 1 | 208 | **133** |
| B2 ready at check time | — | 24 | **19** |

B2's drop from 33 to 3 is the same mechanism finishing its work. The 1,200-company
walk is deterministic, so it meets the same companies every morning; yesterday it
assigned the 33 of them that were assignable, and today only 3 more had become
so. The walk is now exhausted of assignable companies inside its window and will
stay that way. B4 at 1.8 days and B2 at 0.4 both ran out early next week, with
the next push on Monday 06:00 because the crons are weekday-only.

**Refilled by hand, again.** One run at `?limit=6000`:

```
considered 6000, written 294, tally {B4: 231, B2: 62, A2: 1}
bline.no_signal 5699
```

B4 **133 → 364 ready** (4.9 days at cap 75), B2 **19 → 81**. B2's cap is 50 but
the solicitation pace limiter lets roughly 8 or 9 through a day, so 81 rows is
nearer nine days of real sending than the 1.6 the cap arithmetic suggests.
Monday is covered for both.

That `no_signal 5699` of 6,000 is the shape of the problem in one number: 95% of
the walk is companies with nothing to send them, and the prioritisation that was
meant to fix exactly that cannot see past signals whose angle is full or capped.
This is the second hand-run in three days. The weekend buys to roughly Wednesday;
after that it needs doing again, or the `withSignal` fix from the 11-18 entry
needs to land.

### B4 has a second accept, and it is the by-rule case

Today's one reply, `human_reply = true` and correctly so, is the word **"Send"**
followed by the sender's own signature block — name, title, phone, website. The
routine's item 6 names this exactly: "A bare 'send' with no question is an
accept by rule; treat it as the yes it is." Against B4's ask, "Want the next 3
that are still open?", it is unambiguous.

It is **not in the desk ledger yet** (252 entries tonight, and this reply is not
among them), which is ordinary ingest lag on a reply that arrived today, not a
fault.

### The accept backlog is now the worst thing in the pipeline

The provisioning gate still holds the same three accepts it has held since 11-16,
and the oldest has now waited **fifteen days**:

| angle | reply | accepted | waiting |
|---|---|---|---|
| A5 | "Yes that would be great" | 2026-11-05 | **15 days** |
| B4 | "Yes please" | 2026-11-13 | 7 days |
| A2 | "Yes" | 2026-11-13 | 7 days |

None has a staged proposal. Add today's "Send" and that is **four people who
said yes and have been answered with nothing.** Every one of them replied to a
promise — the next three open solicitations, or the list of what would
disqualify them — and the pipeline's whole purpose is to deliver that.

The gate itself is right: an accept row authorises creating an account at a real
person's address off a model classification, and `--apply` asks a human to read
the quotes first. The three quotes above are about as unambiguous as replies get.
Running it is one command and is not mine to run unasked, because it provisions
for real people:

```
node scripts/outreach/sync-proposal-accepts.mjs --apply
```

Measured against the rest of this file, this is worth more than any queue number
in it. A missed day of sending costs 75 strangers an email they did not ask for.
Fifteen days of silence costs someone who said yes.

### The rest

Bounce **137 / 7,172 = 1.91%**, flat on 1.90%: A1 1.16%, A2 2.18%, A4 2.11%,
A5 1.68%, **B4 2.20%**, **B2 0 of 17**. Nothing near either gate.

Push: B4 **75** exactly, B2 8. Jobs: `opportunities_2` took a 500 at 03:30 and
its guarded retry recovered at 03:38; everything else first-attempt 2xx. The
03:45 slot is clean for a **third** morning since awards moved to 03:58.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 516 B4, 17 B2 and 5,913 A-line leads. The 453 flagged are the
B-line raw-caps company names (435 B4, 16 B2) plus A5's known pair, still
unexposed because neither B campaign interpolates `companyName`.

Suppression cross-check clean for a third day: **79 of 79 enforced, 0 still
mailable.** Desk ledger **252** emails, `needs_human` **9**, `drafted` **45**.

## 2026-11-23 / 11-24 — three replies never reached our own tables, one of them an opt-out

Monday's check arrived 7 hours late, at 06:44 UTC Tuesday, so this covers both
days and Tuesday's completed runs.

### Three B4 replies are in Instantly and not in `outreach.outcomes`

Seven B4 leads carry a reply flag in Instantly. Four are in `outcomes`. Reading
the three that are not:

| received | reply | what it is |
|---|---|---|
| 11-23 | "Hello Earl **\"Send\"**" + signature | accept by rule |
| 11-20 | "**Sure! Send me info**" | accept |
| 11-23 | "**Please remove from list.** Thanks" | opt-out |

**The reply desk had seen two of the three**, which narrows this a long way
from where it first looked. Checked rather than assumed: the desk holds the
opt-out as `suppressed / unsubscribe` and the 11-20 accept as `drafted /
accept`. Only the 11-23 "Send" is in neither the desk nor `outcomes`.

So the opt-out was classified correctly and what was missing was enforcement on
the company row — the same recurring gap, not a blind spot. Suppressed now, that
person only, with reason and date; the count went 217 → 218. Their Instantly
lead was already `status 3`, so `stop_on_reply` had halted the sequence and no
further mail would have gone out.

That leaves `outcomes` missing 3 of 7 B4 replies and the desk missing 1 of 7.
`outcomes` is the table item 7's B-against-A comparison reads from, so a third
of B4's replies are invisible to the only measurement that is supposed to decide
whether the B line works.

**Cause not established.** The ingest is incremental — `since` is derived from
the last *successful* run minus a margin — and `metrics` returned 504 on 11-22
but 200 on both 11-21 and 11-23, so a failed run alone does not explain a
missing 11-20 reply. One lead worth noting: the 11-20 opener addressed
"Yajaira" and the reply came from Toby Feldman, President, which would be a
shared mailbox answering from a different address than the lead's. If the ingest
matches a reply to a company by sender address, that class of reply cannot
land. Those three addresses are the test cases.

**And `reply_count` is not the cross-check for this.** It reads *lower* than
`outcomes` on every A campaign:

| | A1 | A2 | A4 | A5 | B4 |
|---|---|---|---|---|---|
| Instantly `reply_count` | 20 | 56 | 19 | 17 | 5 |
| `outcomes` replied | 23 | 75 | 30 | 37 | 4 |

So it counts something narrower than all-time replies and cannot be differenced
against our table in either direction. The gap above was found lead by lead —
`email_reply_count > 0` on the campaign's leads against `outcomes` — and that is
the comparison worth running daily, not the campaign total.

### The accept backlog is now six people

The three at the provisioning gate since 11-16, plus the 11-20 "Send", plus the
two found tonight. The oldest has waited **nineteen days**. None has a staged
proposal. Every one replied to a specific promise — the next three open
solicitations, or the disqualifier list.

### assign: fixed in code, not deployed

The stall is total — **0 rows written on both 11-23 and 11-24**, with
`bline.no_signal` 1,199 of 1,200 considered on each.

That refines the 11-18 diagnosis. The predicate was `byCompany.has(c.id)`: true
for any signal row at status new/approved, including ones past their close date
and `rfp_match` rows the fit judge rated mismatch or never judged. Of 11,899
B-line `rfp_match` signals only a few hundred are both live and rated usable, so
roughly 11,000 companies that can never be assigned sort ahead of the 1,130
holding a live `competitor_award`.

The predicate now asks what the per-company loop asks: inside the angle's
close-date buffer, and for an `rfp_match`, a usable fit verdict ("require" on the
B line, `a2_fit_gate` on the A line). `today` moved above the split so the buffer
check has it. **It only reorders `todo`** — every gate that decides what a
company is actually sent still runs unchanged below, so a mistake there costs a
worse choice of 1,200 companies and cannot produce a wrong email.

`assign-priority.test.mjs` pins the predicate to those gates, including that
`today` is declared before the split, because declared after it would read
undefined and every company would sort identically — the stall again, wearing a
fix. Written against the unchanged source and watched to fail on all four checks
first. 26 of 26 guards pass.

**The deploy was refused** (`Destructive or Unwanted Actions`), as the 11-17 one
was until it was asked for:

```
npx -y supabase@2.118.0 functions deploy outreach-assign \
  --project-ref iqekrwearenblsmhvdjn --use-api --no-verify-jwt
```

Queues refilled by hand a **third** time (`?limit=8000`, wrote 195 — B4 173,
B2 22): B4 **358 ready**, B2 **61**. Wednesday is the only remaining send day
this week (11-26 and 11-27 are in `no_push_dates`), so this covers Wednesday and
Monday 11-30.

### A merge I nearly broke, and a better fix than mine

`git merge origin/main` conflicted and I had suppressed its output, so I worked
on a conflicted tree for several minutes and only found it when `run-all` failed
with `SyntaxError: Unexpected token '<<'` — conflict markers in
`close-floor.test.mjs`. Suppressing the output of a merge is how that happens;
the exit status was there to be read.

Both conflicts were in files I changed on 11-16, and **the other session's
versions are better than mine on both.** Where I set `A2_FLOOR_DAYS = 16`, they
replaced the floor with a window — `FIT_WINDOW_MIN_DAYS = 16`,
`FIT_WINDOW_MAX_DAYS = 30` — matching push's, and reordered the selection to
`ascending: false`, latest close first. That is exactly the residual I recorded
on 11-16 and declined to fix ("a signal admitted at exactly the floor can be a
day under it by the time assign looks"). Their guard checks both ends of the
window, that the max agrees with the opportunities window and push's ceiling,
that the query uses both bounds, and that the ordering is latest-first; mine
checked the floor alone. Resolved both in their favour.

### The rest

Bounce **138 / 7,197 = 1.92%**, flat: A1 1.16%, A2 2.18%, A4 2.11%, A5 1.68%,
**B4 2.42%**, B2 0 of 41. Nothing near either gate. Push: B4 75 on both days,
B2 24 Monday and 18 Tuesday, A2 1 Monday. Jobs: `opportunities` took a 500 at
03:00 Monday and its retry recovered at 03:08; the 03:45 slot is clean for a
fourth and fifth morning.

`signals_loaded` still reads **20000**, so the 20-page cap recorded on 11-18 is
unchanged and about 1,500 signals remain invisible to assign. Separate from the
predicate fix and smaller.

### 2026-11-24 23:32 — correcting this morning's reply-gap count

This morning's entry says three B4 replies are in Instantly and not in
`outreach.outcomes`. Re-checked tonight, it is **two**, and the third was a lag
rather than a loss:

| reply | this morning | tonight |
|---|---|---|
| 11-23 "Send" (2 TEKS) | missing | **recorded**, `replied_at` 11-24 02:47 |
| 11-23 opt-out (Raken) | missing | still `replied = false` |
| 11-20 "Sure! Send me info" | missing | still `replied = false` |

The 2 TEKS row carries the reply's own timestamp, not its write time, so it was
ingested somewhere between 06:44 and 23:30 today and stamped 02:47 — the ingest
caught up with a lag of roughly twelve to twenty hours. I had no way to see that
at 06:44 and should have said "not recorded yet" rather than implying the
ingest had dropped it.

The other two stand at **one and four days** unrecorded, and both outcomes rows
exist with `replied = false`, so the company is matched and it is the reply event
that failed to attach. The four-day-old one is the case where the opener
addressed one name and a different person answered from a different address,
which is still the best hypothesis and still unproven.

`metrics` — the ingest — returned **504** again at 23:00, its third: 11-18,
11-22 and 11-24, three of thirteen runs since 11-12. Not a weekend pattern.
Three failed ingest runs and two replies that never attached are suggestive but
not the same claim, and I have not connected them.

### The rest, quiet

Three replies since this morning, all autoresponders, none a stop or a decline,
so nothing suppressed. Two are repeats worth noting rather than acting on: the
dead BioCircuit mailbox answered for a **third** time (11-13, 11-18, 11-24) and
is still `no_action` at the desk, and the National Fuse autoresponder came back a
second time, still flagged `human_reply = true`.

Queues unchanged since this morning's refill, because today's push ran at 06:00
before it: B4 **358 ready** (4.8 days), B2 **55**. Wednesday is the last send day
before the 11-26 and 11-27 holidays, so this covers through 11-30. Every other
job 2xx on first attempt.

## 2026-11-25 — the fit judge has been dead since Monday and the status codes all said 200

### The API credit ran out again, and this time it ran for three days

| date | fit runs | unknown verdicts |
|---|---|---|
| 11-23 | 9 | **356 of 360** |
| 11-24 | 9 | **360 of 360** |
| 11-25 | 9 | **360 of 360** |

**369 live `rfp_match` signals** carry
`judge HTTP 400: ... "Your credit balance is too low to access the Anthropic
API"`. Same cause as 11-17, which lasted about ninety minutes. This one started
Monday and has run three full days.

**I missed it on Monday and Tuesday.** Both checks reported every job 2xx and
moved on, and that is exactly the trap: the judge **returns 200 while writing
API errors into the signal payload**, so `job_health` is clean and nothing in
item 4 can see it. A status-code check cannot detect a function that fails
successfully. The fit tally is the only place the failure shows, and it belongs
in the daily run next to the job statuses:

```sql
select fired_at::date, count(*) as runs,
       sum((substring(body from 'unknown":([0-9]+)'))::int) as unknowns
from outreach.job_health where job = 'fit' and fired_at >= current_date - 2
group by 1 order by 1;
```

Three days at 40 per run is about 1,080 model calls' worth of selection spent
producing nothing.

**What it cost: B2's supply.** Eligible unassigned B2 companies have collapsed as
the existing verdicts were consumed and aged out with nothing replacing them:

| | 11-19 | 11-25 |
|---|---|---|
| B2-eligible unassigned companies | 197 | **45** |
| fit/plausible signals with >= 16 days runway | 197 | 174 |

B2 has 37 rows ready and sends about 18 a day, so it runs dry in the middle of
next week with nothing queued behind it. A manual assign run at `limit=8000`
wrote **177 B4 rows and 0 B2** tonight, which is the proof that B2's constraint
is now supply and not the walk.

**Recoverable, on the same mechanism as 11-17.** Of the signals carrying the
credit error, **358 sit on unassigned companies**, and `replace_signals` rewrites
their payloads on the harvester's next run, which clears the bogus verdict. All
four opportunity shards have returned 2xx every day through this, so that path is
healthy. 69 are on already-pushed companies and 6 on ready ones; those stay
stuck and do not matter, because the lead has already gone.

So nothing needs undoing. The credit needs topping up, and the judge resumes on
its own.

### assign: seventh day of the stall, fix still undeployed

`written: 0` again — 11-18, 11-23, 11-24 and 11-25 all zero. The fix is
committed and its guard passes; the deploy has been refused twice:

```
npx -y supabase@2.118.0 functions deploy outreach-assign \
  --project-ref iqekrwearenblsmhvdjn --use-api --no-verify-jwt
```

Queues topped up by hand a fourth time. B4 is **459 ready** (6.1 days), which
covers Monday through Thursday next week; B2 is **37** and cannot be topped up
until the judge works again.

### The two unattached replies are losses, not lags

Settled by waiting, which is the only way it could be settled:

| reply | age | `outcomes.replied` |
|---|---|---|
| 11-23 "Send" (2 TEKS) | — | recorded, caught up within a day |
| 11-23 opt-out | **2 days** | still false |
| 11-20 "Sure! Send me info" | **5 days** | still false |

An ingest lag resolves; these have not. Both companies have `outcomes` rows, so
the company is matched and it is the reply event that failed to attach.

### The rest

Bounce **139 / 7,389 = 1.88%**, down from 1.92%: A1 1.11%, A2 2.18%, A4 2.11%,
A5 1.68%, **B4 2.12%**, **B2 0 of 83**. Push: B4 **75** exactly, B2 18. Every
job 2xx on first attempt, the 03:45 slot clean for a sixth morning, and `metrics`
recovered after yesterday's 504.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 741 B4, 83 B2 and the A line. The 709 flagged are the B-line
raw-caps company names (627 B4, 80 B2) plus A5's known pair.

Three replies, all out-of-office autoresponders, none a stop or an accept. One
B4 is flagged `human_reply = true` while reading "I will be away from the office
starting Thursday 11/20 and returning Monday 11/30" — the tenth shape to be
miscounted that way.

Today was the last send day before the 11-26 and 11-27 holidays; the next push
is Monday 11-30.

## 2026-11-26 — a holiday with sends in it, and the nightly report had been dying every other night

Thanksgiving. A `no_push_dates` day, so push created nothing: three runs, all
`{"pushed":0,"note":"holiday (no_push_dates)"}`. Everything else about today was
quiet in the way that hides things, so this is the long entry.

### Cold emails went out on Thanksgiving morning

112 people received a first email today, and one of them replied at 20:39:

> Happy Thanksgiving?

That is the whole reply, quoting an opener sent at 08:00 on Thanksgiving Day.

Push honoured the holiday. The campaigns did not, because they were never
asked to: all six were ACTIVE all day, and Instantly sends from the queue it
already holds whether or not we add to it. `no_push_dates` is a rule about
our writes, not about the mail.

**This is the file's own recurring bug, shape (b): a guarantee asserted on one
code path must be asserted on every path that reaches the same place.** The
guarantee is "we do not mail people on federal holidays". Push asserts it.
Campaign state does not. The precedent for asserting it in both places already
exists and is two weeks old — on 11-10 at 21:16 UTC A1, A2 and A4 were paused
on purpose for Veterans Day and resumed the next evening. Nobody did that for
11-26, and 11-27 is also in `no_push_dates` with every campaign still active
and B4's schedule still Mon–Fri 09:00–16:00 America/Detroit.

I have not paused anything. The daily routine scopes pausing a campaign without
asking to one trigger, a bounce breach, and bounce is fine; campaign scheduling
belongs to whoever set the Veterans Day pause. The lever, if it is wanted
before 09:00 Detroit tomorrow, is the same one they used.

### The nightly report has been dying every other night since 11-18

`metrics` returned 504 `{"code":"IDLE_TIMEOUT","message":"Request idle timeout
limit (150s) reached"}` tonight — and on 11-24, 11-22 and 11-18. Four of the
last nine nights, alternating. I treated last night's recovery as a one-off and
said so in yesterday's entry; it was a pattern with a cause.

A killed run writes no body at all, so `job_health` held a bare 504 with
nothing in it. The cause was a budget that did not cover the run.
`FETCH_DEADLINE_MS` was applied as `Date.now() + 115_000` **at the start of the
email feed**, so everything before and after the feed was free. Measured today:

| phase | cost |
|---|---|
| prelude: 1 analytics call, 6 daily calls, 6 × `PACE_MS` | ~21.0 s |
| fetch budget as written | 115.0 s |
| post-fetch DB paging: 24 company pages + 11 assignment pages | ~4.6 s |
| **total** | **~140.6 s** against a 150 s cut |

Nine seconds of headroom, and one Instantly 429 costs about 12 s of backoff.
That is the whole of the alternating pattern: it fails on the nights a retry
fires.

Both halves grew the familiar way — a constant that was safe at this size until
the universe grew. The prelude was 4 × `PACE_MS` when four campaigns existed and
is 6 × with the B-line's two. The company paging was 8 pages when companies held
7,659 unsuppressed rows and is **24** now that the 11-07 B-line load took that to
23,732.

It is now `RUN_BUDGET_MS`, 125 s, anchored at the top of `handle()`.

**No reply data was lost, and it is worth being exact about why**, because I
nearly wrote the opposite. The watermark is the last run with `outcome = 'ok'`,
so a killed run does not advance it and the next success re-reads with a 3-day
margin. And the function kept running after the gateway gave up: two replies
that arrived today, at 15:22 and 20:39, are both in `outcomes` tonight, written
by the run that 504'd. What a 504 costs is the report, not the record.

### Seven autoresponders had been counted as human replies

Reply rate is the only metric this programme is judged on. I read the text of
all 105 replies flagged `human_reply` instead of trusting the flag, which is
what the routine says to do, and seven of them were machines:

| shape | why it got through |
|---|---|
| "I will be away from the office starting Thursday 11/20 and returning Monday 11/30" | "away from", not "out of" — and its second clause missed too, because both return patterns want the preposition and this one wrote a bare weekday |
| "…want to thank you for e-mailing us and will try to respond…" | `thank you for your email` was in `AUTO_SUBJECT` **only** |
| "Thank you for contacting [company]. Please be advised…" | same |
| "Thank you for contacting [company]. We've received your request and assigned it Ticket #13544" | same, a ticketing robot |
| "I will be out of the country from September 29, 2026 to December 20, 2026" | left the country, not the office |
| "please expect responses to be delayed up to 1 week" | `expect delays` was in `AUTO_SUBJECT` only |
| "I've recently updated my email address to …" | the address-change pattern was future tense only |

`human_reply` read 105 against a true **98** — a 6.7% overstatement, the same
error as the Lexset delegation and Widescope address-change notices at seven
times the scale. The seven stored rows were corrected in place, because the
classifier re-reads only three days and they would have kept the wrong flag
forever. `outcomes` now reads 98 human / 78 auto of 176.

Two things about the fix are worth keeping:

**A case that passes for the wrong reason proves nothing.** Custom Case Pros has
been in the classifier test since 10-01 with exactly the auto-acknowledgement
body shape, and it was passing on its `Automatic reply` **subject** alone. Its
positive branch never exercised the body patterns, so three more of the same
shape walked through for seven weeks. The new cases all carry ordinary `Re:`
subjects.

**A pattern verified against a hand-typed test case is verified against the
wrong text.** The address-change pattern was written with a straight apostrophe.
The reply it was written for arrived with U+2019, as Gmail and Outlook both
emit. The test passed and the sweep over all 176 stored replies flipped six of
the seven shapes, leaving the seventh human on one character. Every new pattern
containing an apostrophe now accepts both.

New guard `scripts/outreach-tests/metrics-budget.test.mjs`; nine new cases in
`reply-classifier.test.mjs`, six of them these replies verbatim and three of them
negative controls — a person thanking the sender, a person out of town who still
answers, and the curly-apostrophe form. 28 cases, 27/27 guards pass. Committed
`5908b2e7`. **Not deployed:** the deploy was refused, so the live function still
carries both defects and tomorrow night's report may 504 again.

### The A line is out of supply, and that is now the structural fact

A1's queue is **0** against a cap of 37. A2's is **1** against 125. A4's is 0
against 55 — and GH-A4-CompetitorWon has gone to Instantly status 3,
**completed**. 217 slots a day, and this is the whole A-line pool behind them:

| kind | live signals, A line, unassigned |
|---|---|
| `rfp_match` | 5 |
| `recompete` | 0 |
| `competitor_award` | 0 |

Five. The `recompetes` job is working — it wrote 8 signals on each of six runs
today — but 3,481 of the 3,492 live `recompete` signals are on B-line companies
and the handful on A-line companies already have final assignments. A1 is not
stalled; its audience is finished. From Monday, essentially all sending is
B-line: B4 75 a day plus B2 50, against the A line's nominal 217.

This also settles a question I could have got wrong: A1's zero is **not** the
undeployed assign fix. I checked the supply directly rather than inferring it
from `tally.A1 = 0`.

### The fit judge is still dead — day four, and it is the binding constraint

360 of 360 verdicts came back `unknown` again today, same as 11-24 and 11-25,
all of them `judge HTTP 400: … "Your credit balance is too low to access the
Anthropic API"`. 382 live `rfp_match` signals now carry a poisoned verdict.

The damage stays almost entirely repairable: **369 of the 382 are on companies
with no final assignment**, and the harvester rewrites those payloads, so the
verdict clears and is re-judged the moment credit returns. The 13 stuck ones are
all on companies that already have an assignment and do not need a new verdict.

And the supply behind the judge is much larger than B2's queue suggests. There
are **11,319 live B-line `rfp_match` signals**. B2's problem is not 39 companies;
it is 11,319 signals waiting on a judge with no credit. At 40 per run and nine
runs a day, one working day produces roughly 290 verdicts, ~80% of them fit or
plausible — about six days of B2 sending at cap 50. **Topping up the Anthropic
API credit is the single highest-value thing available.**

### The rest

Bounce **141 / 7,501 = 1.88%**, unchanged, under the 2% gate. A1 1.07%, A2
2.18%, A4 2.11%, A5 1.68%, B4 2.18%, B2 **0 of 83**. No campaign near the 5%
line. B4's lifetime figure is still carried by its 11-12 launch cohort (5 of 75);
its last two judgeable cohorts are 0 of 75 and 0 of 75, so there is no
deterioration behind the lifetime number.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 741 B4, 83 B2 and the A line. The 709 flagged are the known
raw-caps company names (627 B4, 80 B2) and A5's unfixable pair.

Queues after a hand-run refill at `?limit=8000`: B4 **471** ready (6.3 days at
cap), B2 **39**. The refill wrote only 14 rows against yesterday's 177, with
`bline.no_signal` at 7,978 of 8,000 considered — the assignable pool is now
drained down to what the judge can replenish. `signals_loaded` reported
**20,000** again, which is still the hard page ceiling against 21,483 rows.

Every job 2xx on first attempt except `metrics`. The 03:45 slot was clean for a
seventh morning.

Replies: 13 B-line repliers at lead level (12 B4, 1 B2 — B2's first, an
out-of-office). Reply desk **needs_human 10, drafted 48**. Nothing new is an
accept or a stop. The two replies that never reached `outcomes` are now **3 and
6 days** old and are confirmed losses rather than lags; the opt-out among them
was honoured by hand on 11-24, so no one is waiting on a removal — what is lost
is the bookkeeping, and the accept among them is visible to the accept sync
because that script reads the reply desk rather than `outcomes`.

### Waiting on a person

1. **Top up the Anthropic API credit.** Day four. Nothing else moves B2.
2. **Two deploys, both refused by the auto-mode classifier.** `outreach-assign`
   (fix committed `8606fd8b`, guard passing, refused three times — it is why the
   queues are refilled by hand each night) and now `outreach-metrics`
   (`5908b2e7`), without which the nightly report keeps dying every other night.
3. **Six accepts behind `node scripts/outreach/sync-proposal-accepts.mjs
   --apply`**, oldest 21 days, three of them B-line. All six read unambiguously
   as accepts. The gate is deliberate and I have not run it.
4. **Whether to pause the campaigns on `no_push_dates`**, starting with 11-27
   tomorrow.

## 2026-11-27 — the holiday sends were twice what I said, and tonight's report reverted yesterday's fix

Second `no_push_dates` day. Push created nothing again (three runs, all
`{"pushed":0,"note":"holiday (no_push_dates)"}`). Three things to correct or
add; everything else is unchanged from yesterday.

### Correction: 224 people, not 112, and it is not a drain-down

Yesterday I reported 112 cold first-touches on Thanksgiving. The daily series
for both holidays:

| | 11-26 | 11-27 |
|---|---|---|
| A1 first-touched | 37 | 37 |
| B4 first-touched | 75 | 75 |
| B2 first-touched | 0 | 0 |
| **total** | **112** | **112** |

**224 people, and both numbers are exactly the daily caps.** That is the part I
should have seen yesterday and did not: 37 is `daily_caps.A1` and 75 is
`daily_caps.B4`. Instantly holds its own queue of pushed-but-not-yet-emailed
leads and drains it at the campaign's own daily limit, so a holiday that stops
our writes does not slow the mail at all. About 400 emails went out across the
two days.

It is also not a backlog finishing. A1 has ~90 untouched leads left, but B4 has
**471 ready** in our queue behind whatever Instantly already holds, so this
repeats on every future `no_push_dates` day at full cap. The next one is
**2026-12-24**, then 12-25, 12-31, 01-01, 01-18 and 02-15.

I have still not paused anything, and tonight that is the easy call rather than
a close one: the next affected day is four weeks out, so the decision has time
to be made deliberately instead of by me at 23:30. The lever is the one the
Veterans Day pause used on 11-10.

### The undeployed metrics fix cost something new tonight

`metrics` 504'd again, as expected with the fix unshipped — five of the last ten
nights now. But it also did something I had not thought through.

Yesterday I corrected seven `outcomes` rows whose autoresponders had been scored
as human replies. Tonight's run re-ingested with its 3-day margin and **reverted
two of the seven**, because the live function still carries the old patterns:

| reply | `replied_at` | state tonight |
|---|---|---|
| "…urgent family matters; expect responses to be delayed" | 10-30 | still corrected |
| "I've recently updated my email address to…" | 10-30 | still corrected |
| "out of the country from September 29 to December 20" | 11-02 | still corrected |
| "Thank you for contacting [company]… Ticket #13544" | 11-09 | still corrected |
| "Thank you for contacting [company]. Please be advised" | 11-11 | still corrected |
| "…want to thank you for e-mailing us…" | **11-24** | **reverted to human** |
| "I will be away from the office starting Thursday 11/20" | **11-25** | **reverted to human** |

The five older rows fall outside the re-read window and kept my write. The two
recent ones were re-upserted at 23:02:33 tonight by the old classifier.
`outcomes` reads 100 human / 78 auto of 178, where it should read 98.

**A hand correction inside the re-read window is not a correction; it is a
correction with a three-day expiry.** I am not re-doing it tonight, because
tomorrow's run would undo it again. But there is a deadline in it: on about
11-29 those two rows fall out of the window, and whichever value they hold then
is the one they keep. If the deploy has not landed by then they need correcting
by hand, and that time it will stick.

Incidentally the 23:02:33 timestamp confirms yesterday's reading of the 504 from
the other direction: the run was killed by the gateway at 23:00 and was still
writing two minutes later. A 504 costs the report, not the record.

### `awards` took a 500, and it is transient — but it exposed a real gap

One of four `awards` runs failed at 09:45:

```
{"job":"awards","error":"signals page 0: canceling statement due to statement timeout"}
```

No work was lost: the 15:45 and 21:45 runs both came back 200 with
`pairs_still_unscanned: 0`.

I was ready to call this the signals table outgrowing its access paths, which
would have fitted the week's pattern, and measured it instead. The query the
job runs — `kind = ? and status in ('new','approved') and valid_until >= today`,
ordered by `id`, first page — plans as an index scan on `signals_pkey` with a
filter and **executes in 25.8 ms** with 1,847 rows removed by filter. That is
not a plan problem and does not want an index. A statement timeout on a 25 ms
query is contention or a one-off spike.

What it did expose is an asymmetry worth naming, and it is this file's shape
(b) again — a guarantee asserted on some paths and not others. `opportunities`
and its three shards, `assign` and `push` all have `retry_job_if_failed` crons.
`awards`, `recompetes`, `fit`, `stage` and `advance` do not, which is harmless
because they run four to 288 times a day and the next run picks the work up.
**`metrics` runs once a day and has no retry.** It is the single least redundant
job in the system and the one that has failed five nights in ten. Once the
budget fix is deployed, a `retry_job_if_failed('metrics','/outreach-metrics')`
at about 23:20 would mean a bad night still produces a report. Adding it before
the deploy would only double a failure, so it belongs with the deploy.

### The signals page ceiling is getting worse, not holding

`assign` reported `signals_loaded: 20000` again — its hard ceiling of 20 pages
of 1,000. `outreach.signals` now holds **32,704 rows, 23,257 of them `new` or
`approved`**, so roughly **3,257 signals are invisible to assign**, against the
~1,500 I recorded a few days ago. The table is growing faster than the entry
for it has been updated.

### The rest, all unchanged

Fit judge dead for a **fifth day**: 360 of 360 verdicts `unknown`, same credit
error. 381 live poisoned signals, **368 of them on unassigned companies** and so
self-healing, 13 stuck on companies that already have assignments and do not
need a verdict. The count is stable day over day, so the harvester is clearing
them as fast as the judge poisons them.

Bounce **142 / 7,613 = 1.87%**, under the gate and slightly better than
yesterday. A1 1.03%, A2 2.18%, A4 2.11%, A5 1.68%, B4 **2.09%** (improving), B2
**0 of 83**. Nothing near the 5% line.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers**. The 709 flagged are the known raw-caps names and A5's pair.

Queues unchanged with no push: B4 **471** (6.3 days at cap), B2 **39**, A1 0,
A2 1, A4 0, A5 727 frozen at cap 0. A-line assignable supply is **6** live
signals, one more than yesterday — the A line is still finished.

Replies: two new, both out-of-office, both classified correctly by the live
patterns. Reply desk **needs_human 10, drafted 49**. No new accept and no stop.

Every job 2xx on first attempt except `awards` (above) and `metrics`. The 03:45
slot clean for an eighth morning.

### Waiting on a person — unchanged, with one new deadline

1. **Top up the Anthropic API credit.** Day five. 11,319 live B-line
   `rfp_match` signals are waiting on it; one working judge day is about six
   days of B2 at cap 50.
2. **The two deploys** (`outreach-assign` `8606fd8b`, `outreach-metrics`
   `5908b2e7`), both refused by the auto-mode classifier. The metrics one now
   has a date on it: **by about 11-29**, or two reply rows freeze at the wrong
   value.
3. **Six accepts** behind `sync-proposal-accepts.mjs --apply`, now oldest 22
   days.
4. **Whether to pause the campaigns on `no_push_dates`.** Next affected day
   2026-12-24.

## 2026-11-30 — first send day back: B4 on cap, B2 four days from empty

Push as a set, which is the thing to read on a Monday after a four-day gap:
**B4 75 — exactly cap — and B2 17 against a cap of 50.** A1, A2 and A4 pushed 0,
which is correct with queues of 0, 1 and 0. `rows_in_database` agreed with
`per_angle` on both angles, `reconciled: true`, and the 06:50 and 07:15 runs each
read `already_pushed_today_before_this_run {B4: 75, B2: 17}` and pushed nothing.
The budget-reading rule is holding.

### The holiday weekend cost 47 queued assignments to staleness

| angle | ready at 05:00 | ready now | pushed today | newly stale |
|---|---|---|---|---|
| B4 | 476 | **372** | 75 | ~29 |
| B2 | 39 | **5** | 17 | **17** |

B2 lost 17 of its 39 to solicitation close windows that passed over Thursday
through Sunday. **B2 now has 5 ready against a cap of 50**: it sends about five
tomorrow and then stops. B4 is at 372, which is 5.0 days at cap — exactly the
line the routine says to flag.

This is the second-order cost of a holiday that nobody paused for, and it runs
the opposite way to the first. The sends did not stop (224 people were
first-emailed across the two days), and the queue behind them decayed anyway,
because an A2/B2 assignment is only valid inside a 16–30 day close window and
four days is a seventh of it.

### A1 is finished, not merely queue-empty

A1's `new_leads_contacted_count` has been stuck at **973** since Friday while
`sent` rose 3,221 → 3,332. It first-emailed nobody today. Its queue is 0, and
the pushed-but-not-yet-emailed pool inside Instantly that was still draining at
37/day over the holidays is now empty too. From here A1 only sends follow-ups to
people already contacted.

With A2 at 0 ready, A4's campaign `completed`, and A-line assignable supply at
six live signals, the whole A line is now a follow-up tail. Everything new is
B4 75 plus whatever B2 can get, and B2 cannot get anything until the judge runs.

### The hand correction froze, exactly on schedule

On 11-27 I wrote that two reverted `outcomes` rows would leave the 3-day re-read
window about 11-29 and keep whatever value they held. Checked tonight:

- **"I will be away from the office starting Thursday 11/20"** — last touched
  11-28 23:02, untouched since, frozen at `human_reply = true`. Corrected
  tonight, and this time it is durable.
- **"…want to thank you for e-mailing us…"** — its `replied_at` has moved from
  11-24 to **11-30**. That is not a revert: the robot answered again today, as
  it answers every email in the sequence. So this row's `replied_at` keeps
  advancing and it **never leaves the re-read window**. A hand correction would
  be undone tomorrow. It needs the deploy, not a write, and I have left it
  alone.

That second case is worth keeping as a shape: an autoresponder that replies to
every step is permanently inside any incremental window, so for that row the
classifier version in production is the only version that matters.

`outcomes` reads 100 human / 79 auto of 179, against a true 99.

### Two new accepts, one of them from Thanksgiving

- **A1, today 22:28:** "Earl Lets try the 3 minute video thanks" — a clear yes.
- **B4, 11-26:** "I'm intrigued 🤔 Happy Holidays" — which I did not see on the
  26th or 27th; it had no lead-level reply flag when I looked.

`sync-proposal-accepts.mjs` now reports **insert=7**, and tonight's A1 yes is not
yet among them because the script reads the reply desk and the desk has not
ingested a reply that arrived 34 minutes ago. Call it **eight** once it catches
up. Oldest is still 11-05, now 25 days.

### The rest

Fit judge dead for an **eighth day**: 360 of 360 `unknown`, same credit error.

`opportunities` shard 0 took a 500 and **its guarded retry fired and succeeded** —
the retry machinery doing its job, and a useful contrast with last Friday's
`awards` 500, which had no retry to fall back on. Every other job 2xx on first
attempt. `metrics` came back **200** tonight, which is the coin flip landing
heads rather than a fix: `RUN_BUDGET_MS` is still unshipped.

Bounce **144 / 7,630 = 1.89%**, under the gate. A1 1.03%, A2 2.18%, A4 2.11%,
A5 1.68%, B4 **2.23%** (its highest, still far under the 5% per-campaign line),
B2 **1 of 100** — its first bounce.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 816 B4, 100 B2 and the A line. The 761 flagged are the known
raw-caps names (663 B4, 96 B2) and A5's pair; the count rose only because 92
leads were pushed.

Reply desk **needs_human 10, drafted 49**, unchanged.

### Waiting on a person

1. **Top up the Anthropic API credit.** Day eight, and now it is the binding
   constraint on nearly all new sending: B2 has four days of queue and the A
   line has no new supply at all.
2. **The two deploys** (`outreach-assign` `8606fd8b`, `outreach-metrics`
   `5908b2e7`). The metrics deadline I set has passed — one row froze and was
   fixed by hand, and the National Fuse row cannot be fixed any other way.
3. **Seven accepts** behind `sync-proposal-accepts.mjs --apply`, eight once the
   desk ingests tonight's, oldest 25 days.
4. **Whether to pause the campaigns on `no_push_dates`** — now with both sides
   of the cost measured: 224 people mailed, 47 queued assignments decayed.

## 2026-12-01 — I was wrong about the signals index, and B4's queue was never a supply problem

### Correcting 11-27: the query does want an index

Two jobs have now died on the same error, three send days apart, each on the
first page of a signals read:

```
2026-11-27 09:45  awards      {"error":"signals page 0: canceling statement
                               due to statement timeout"}
2026-12-01 01:00  recompetes  the same error, same shape
```

On 11-27 I measured the page-0 query at **25.8 ms** and wrote in this file that
it "does not want an index". **That 25.8 ms was a warm cache.** Re-measured
tonight, on a table that had grown by 171 rows — which is to say not at all:

| predicate | page 0 | rows removed by filter |
|---|---|---|
| `kind='rfp_match'` | **818 ms** | 2,015 |
| `kind='recompete'` | **695 ms** | 8,686 |
| `kind='competitor_award'` | **550 ms** | 32,130 |

That is one page, and `fetchAllRows` pages until a short batch while ordering by
`id` with a growing offset, so each page re-walks everything before it.
`competitor_award` shows the shape plainest: awards are about 2% of the table,
so the planner walks all 32,875 rows through `signals_pkey` to collect 745 —
every page, every run.

No existing index can serve these. `signals_company_kind_status_idx` leads with
`company_id`, which none of these queries constrain.
`signals_valid_until_idx` covers the range, but 17,000 of 32,875 rows match
`valid_until >= today`, far too little selectivity for the planner to prefer
it. So every read falls back to a full pkey walk with a filter.

The predicate is identical at all three call sites — `outreach-signals`'
`a2Covered` set and `companiesToSkip()`, and `outreach-assign`'s loader — so one
index serves all of them:

```sql
create index concurrently if not exists signals_kind_status_valid_idx
  on outreach.signals (kind, status, valid_until)
  include (company_id);
```

`INCLUDE (company_id)` makes it index-only, because every one of those call
sites selects `company_id` alone. Committed as a migration
(`20261201233000_signals_kind_status_index.sql`, `b51d4a37`). **Creating it was
refused**, so it is a statement ready to run, not a change in effect.

The lesson is cheaper than the bug: **one timing on a hot cache is not a
measurement.** I had the right instinct on 11-27 — measure before prescribing —
and then trusted a single reading of a query I had just run twice.

### B4's four-day queue was assign, not supply

This morning B4 pushed its full 75 and dropped to **300 ready — 4.0 days**,
under the flag line, and B2 pushed 4 and fell to **1 ready**. On the face of it
both angles were running out.

B4 was not. There are **441 live `competitor_award` signals on unassigned
B-line companies**, and the awards job is accelerating hard:

| day | award signals written |
|---|---|
| 11-25 | 2 |
| 11-26 | 4 |
| 11-27 | 5 |
| 11-28 | 0 |
| 11-29 | 28 |
| 11-30 | 47 |
| 12-01 | **87** |

The 05:00 `assign` run wrote **1** row against all that. A hand run at
`?limit=12000` wrote **317** — 304 B4, 10 B2, and one each for A1, A2 and A4.
B4's queue went 300 → **604**, which is 8.1 days at cap.

So B4's queue was never short of supply; `assign` could not reach it. At its
cron limit of 1,200 companies the sample is almost entirely B-line companies
with no usable signal, and the companies holding those 441 awards are past it.
That is the slot-priority fix committed as `8606fd8b` on 11-18 and refused for
deployment four times since. **It is now the only thing standing between a
4-day queue and an 8-day one, and it has to be hand-run every night to keep
B4 sending at cap.**

B2's 10 is the honest number: its supply needs fit verdicts, and the judge has
none to give.

Also worth noting: A1, A2 and A4 each took their first new assignment in days,
off those six live A-line signals. The A line is a tail, not quite a flat line.

### A process correction: merge the desk before running the accept sync

I first read tonight's accept backlog as **seven** and it is **eight**.
`sync-proposal-accepts.mjs` reads the working-copy file at
`/home/user/govhub-marketing/data/reply-desk.json`, not `origin/main`, and the
working copy was a day stale. After merging, it reports
`accepts: 39 addresses (of 271 entries)` and `insert=8`.

The eighth is Monday's A1 yes — "Earl Lets try the 3 minute video thanks" —
which the desk holds as `category: accept`, `status: drafted`, `playbook: A1`,
`deliverable: recompete`. I had briefly concluded the desk was missing it
because I searched the file for the company name rather than the address; it
was there under the lead's own address all along. **Merge
govhub-marketing's main before running the sync, or the count is yesterday's.**

### The rest

Fit judge dead for a **ninth day**: 360 of 360 `unknown`.

`metrics` **504'd again** — the budget fix is still unshipped. `opportunities_2`
took a 500 and its guarded retry fired and succeeded. `recompetes` took the 500
above and has no retry, so that run was simply lost; it runs six times a day, so
nothing was left behind.

Push as a set: **B4 75 — exactly cap — and B2 4** against a cap of 50, with
`rows_in_database` agreeing on both and the 06:50 and 07:15 runs reading the day
as already spent and pushing nothing. `held_for_award_pace` 11, which is the
`award_daily_max = 5` guard doing its job against a day with 87 new awards.

Bounce **145 / 7,659 = 1.89%**, under the gate. A1 1.03%, A2 2.18%, A4 2.11%,
A5 1.73%, B4 **2.16%**, B2 **1 of 104**. Nothing near the 5% line.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 891 B4, 104 B2 and the A line. The 823 flagged are the known
raw-caps names and A5's pair, up only because 79 leads were pushed.

One new reply, an out-of-office, classified correctly. Reply desk
**needs_human 10, drafted 50**.

The `outcomes` human/auto split still reads one high (100 against a true 99):
the National Fuse autoresponder answers every step of the sequence, so its
`replied_at` keeps advancing and it never leaves the classifier's re-read
window. That row cannot be fixed by hand.

### Waiting on a person

1. **Top up the Anthropic API credit.** Day nine. B2 has one day of queue.
2. **Deploy `outreach-assign`** (`8606fd8b`). Tonight quantified it: 1 row on
   the cron against 317 by hand. Every night it is not deployed is a night
   B4 runs on a queue I topped up manually.
3. **Deploy `outreach-metrics`** (`5908b2e7`). Five 504s in eleven nights, and
   one reply row that only the deploy can correct.
4. **Apply the signals index** (`20261201233000`, refused tonight). Two lost
   job runs so far.
5. **Eight accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 26 days.
6. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-02 — B2's queue is at zero, and A1 was not finished after all

### B2 has run out

B2 pushed its last **11** this morning and `assign` wrote **0** for it, both on
the cron and on a hand run at `?limit=12000`. Its queue is **0**. From tomorrow
B2 sends no new leads at all; the three-step sequences already in flight carry
on.

This is day **ten** of the fit judge returning 360 of 360 verdicts `unknown` on
a credit error, and B2 is the first thing to actually stop because of it. The
supply is there — 11,000-odd live `rfp_match` signals — and not one of them can
become a B2 assignment without a verdict.

### B4 held, because the queue is hand-filled

Push took B4's full **75** (`rows_in_database` agreeing, `held_for_award_pace`
5, the 06:50 and 07:15 runs reading the day as spent and pushing nothing). The
05:00 `assign` cron wrote **6**; a hand run at `?limit=12000` wrote **108**,
taking B4 from 535 to **643 ready — 8.6 days at cap**.

Second night running that the nightly hand run is the difference between a
B4 queue that lasts a week and one that lasts four days. Push also carried
A1 1 and A4 1 out of last night's refill, which is the only reason those two
angles sent anything new today.

### Correcting 12-01: A1 was not finished

Yesterday I wrote that A1 was "finished, not merely queue-empty", on the
grounds that its `new_leads_contacted_count` had been stuck at 973 since Friday
while `sent` kept climbing — so its pushed-but-not-yet-emailed pool inside
Instantly must be empty too.

It was not empty. The daily first-touch series:

| date | sent | first-touched |
|---|---|---|
| 11-25 | 101 | 37 |
| 11-26 | 42 | 37 |
| 11-27 | 41 | 37 |
| 11-30 | 111 | **0** |
| 12-01 | 111 | **0** |
| 12-02 | 88 | **37** |

A1 stalled for exactly two days and today resumed at its cap of 37. It holds
1,064 leads of which 1,010 are contacted, so **54 are still waiting**.

I do not have a cause, and the obvious one does not survive the data. "High
follow-up volume crowds out first sends on a halved mailbox pool" fits 11-30
and 12-01 (111 sent, 0 first-touched) until you put 11-25 next to it (101 sent,
37 first-touched). So: a two-day stall, cause unknown, 54 leads outstanding,
and I will watch whether it holds at 37.

**This is the second time in a week I read a short flat reading as a steady
state** — the first was timing the signals query once on a warm cache and
declaring it needed no index. Two points are not a trend, and a plateau is not
an end. Both calls were made in the direction of "this thing is done", which is
the comfortable direction, and both were wrong.

### The rest

`metrics` returned **200** tonight; the budget fix is still unshipped, so this
is the coin flip, not a repair. `opportunities` shard 0 took a 500 and its
guarded retry fired and succeeded. Every other job 2xx on first attempt.

Bounce **146 / 7,783 = 1.88%**, under the gate. A1 0.99%, A2 2.18%, A4 2.11%,
A5 1.73%, B4 **2.08%**, B2 **1 of 115**. Nothing near the 5% line.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 966 B4, 115 B2 and the A line. The 902 flagged are the known
raw-caps names and A5's pair, up only because 88 leads were pushed.

**No replies at all today.** Reply desk **needs_human 10, drafted 50**,
unchanged. Accepts behind `--apply` still **eight** (desk merged first, per
yesterday's note), oldest 27 days.

### Waiting on a person

1. **Top up the Anthropic API credit.** Day ten, and B2 is now stopped, not
   merely short.
2. **Deploy `outreach-assign`** (`8606fd8b`). Two nights measured: 6 rows on
   the cron against 108 by hand tonight, 1 against 317 last night.
3. **Deploy `outreach-metrics`** (`5908b2e7`).
4. **Apply the signals index** (`20261201233000`). No failure today.
5. **Eight accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 27 days.
6. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-03 — the fit judge is back, and a failure class the daily check cannot see

### The judge is working again

The Anthropic credit was topped up. Today's runs, after ten days of 360-of-360
`unknown`:

| run | fit | plausible | mismatch | unknown |
|---|---|---|---|---|
| 03:12 | 4 | 6 | 30 | 0 |
| 03:32 | 0 | 8 | 32 | 0 |
| 03:52 | 2 | 11 | 27 | 0 |
| 04:12 | 11 | 4 | 25 | 0 |
| 04:32 | 12 | 5 | 22 | 1 |
| 04:52 | 5 | 10 | 24 | 1 |
| 09:12 | 15 | 8 | 15 | 2 |
| 13:12 | 25 | 7 | 8 | 0 |
| **total** | **74** | **59** | **183** | **4** |

**133 usable verdicts from 320 judged — 42%**, below the 80% the instructions
quote but on real signals rather than a stalled queue.

And the self-healing held exactly as recorded on 11-26: poisoned `unknown`
verdicts on live `rfp_match` signals have fallen **381 → 18**. Nothing had to be
repaired by hand. The live usable pool is now **140 fit + 140 plausible**.

### B2 is back from zero

Yesterday B2's queue was 0 and I wrote that it would send nothing new from
today. It pushed **4** this morning off a cron run that found 10, and the
nightly hand run at `?limit=12000` has now written **108 B2 rows** — the first
real B2 supply in eleven days. Queue **6 → 114**, which is 2.3 days at cap 50.

B4 the same night: 108 written, queue **680 — 9.1 days**. Push took its full 75
with `rows_in_database` agreeing and the 06:50 and 07:15 runs reading the day as
spent. A1, A2 and A4 each picked up one or two as well.

### A failure class this check has never been able to see

`job_health` reported every job 2xx today. It was wrong, and it could not have
been right: **`job_health` only holds rows for jobs that started.**

The fit judge ran **eight** times today, not nine. The 17:12 run never reached
the function, so it wrote no `job_health` row at all, and the only record of it
is in `cron.job_run_details`:

```
jobid 55  17:12  failed  "job startup timeout"
```

On the first day the judge worked in eleven, that is **40 verdicts lost in
silence**. Checking that "every job is 2xx" cannot catch a job that never
produced a status code at all — the positive branch was unreachable, which is
the same shape as the test case that had been passing on its subject line since
10-01.

It was not one run. Today pg_cron failed to start **37 runs across seven jobs**:

| job | runs | failed |
|---|---|---|
| 47 `advance` (every 5 min) | 282 | 12 |
| 80 `pg_prewarm` (every 5 min) | 282 | 12 |
| 31 `harvest_job_results` (every 10 min) | 141 | 6 |
| 1 (every 30 min) | 48 | 2 |
| 59 (GitHub dispatch) | 22 | 2 |
| 48 `stage` (hourly) | 24 | 1 |
| 55 `fit` | 3 | **1** |

And it started today. Cron-level failures over the previous eight days:

| date | runs | failed |
|---|---|---|
| 11-25 | 858 | 0 |
| 11-26 | 858 | 0 |
| 11-27 | 858 | 1 |
| 11-28 → 12-02 | ~850/day | 1/day |
| **12-03** | 843 | **37** |

0.12% for a week, **4.39% today**. The frequent jobs absorb it — `advance` runs
288 times and losing 12 costs nothing — but a job that runs three times a day
loses a third of itself, and a job that runs once would lose the day.

`queue_bid_alerts` (jobid 77, once daily) also failed today, on a statement
timeout rather than a startup one. I checked whether it collides with the fit
judge's 17:12 slot, which would have echoed the 03:45 collision fixed on 11-17;
it does not — `17 12 * * *` is 12:17, not 17:12.

**The daily check now has to read `cron.job_run_details` as well as
`outreach.job_health`.** The first says whether a job ran; the second only says
how it went if it did. I have no fix for the startup timeouts themselves — that
is cluster-level, it began today, and one day is not a trend — but it needs
watching, and the jobs most exposed are the ones that run fewest times.

### The rest

Push: **B4 75 — cap — and B2 4**, `held_for_award_pace` 2. `opportunities`
shard 0 took a **546** (a worker resource limit, not the 500s of the last two
days) and its guarded retry fired and succeeded. `metrics` returned **200**;
the budget fix is still unshipped, so that remains a coin flip.

Bounce **148 / 7,899 = 1.87%**, under the gate, and the best overall figure yet.
A1 1.05% (its first new bounce in a fortnight), A2 2.18%, A4 2.11%, A5 1.73%,
B4 **2.02%**, B2 **1 of 119**.

A1 first-touched **37** again, a second day at cap after the two-day stall, and
now holds 1,047 of 1,064 contacted — **17 left**. Having called it finished on
12-01 and been wrong, I will say only that: 17 uncontacted, two days at cap.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 1,041 B4, 119 B2 and the A line. The 955 flagged are the known
raw-caps names and A5's pair, up only because 79 leads were pushed.

**No replies for a second day.** Reply desk **needs_human 10, drafted 50**,
unchanged. Accepts behind `--apply` still **eight**, oldest 28 days.

### Waiting on a person

1. **Deploy `outreach-assign`** (`8606fd8b`). Now the most expensive item on
   this list: tonight the cron wrote 14 and the hand run wrote **220**, and B2
   only has supply at all because of the hand run.
2. **Deploy `outreach-metrics`** (`5908b2e7`).
3. **Apply the signals index** (`20261201233000`). No signals timeout today.
4. **Eight accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 28 days
   — and the judge working again means the pipeline behind them is moving too.
5. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

The credit item is closed.

## 2026-12-04 — the new cron check found an eight-day silent outage on its first full day

### `queue_bid_alerts` has failed every day since 11-27

Yesterday's entry added `cron.job_run_details` to this check, because
`job_health` can only report jobs that started. Today it earned its place:

```
jobid 77  public.queue_bid_alerts()   17 12 * * *   (12:17 UTC, once a day)

11-24  succeeded        11-30  failed
11-25  succeeded        12-01  failed
11-26  succeeded        12-02  failed
11-27  failed           12-03  failed
11-28  failed           12-04  failed
11-29  failed
```

**Eight consecutive days**, every one `ERROR: canceling statement due to
statement timeout`, inside a `with base as …` and twice naming `opp_cert_*` or
`opp_level`. It succeeded through 11-26 and has not succeeded since.

`queue_bid_alerts` is a plain SQL cron job, not an edge function, so it has
never written a `job_health` row in its life. **No version of this check before
yesterday could have seen it**, and nothing else reports it. Eight days of bid
alerts have not been queued.

This is the bid-alerts product feature rather than the outreach pipeline, so it
sits just outside what this routine covers and I have not touched it. But it is
a real eight-day outage, it is the same statement-timeout family as the signals
reads that killed `awards` on 11-27 and `recompetes` on 12-01, and it has the
worst exposure of any job in the system: it runs once a day, so each failure
loses the whole day.

### Yesterday's cron storm was a one-day event

37 failed starts yesterday against 0–1 a day for the eight days before. Today:
**1**, and that one is jobid 77 above. So the `job startup timeout` burst has
cleared on its own. Yesterday I wrote that one day is not a trend and declined
to call it anything more; that was the right call.

### The judge is fully back

Nine runs, **176 fit + 108 plausible from 360 judged — 79%**, which is the 80%
the instructions quote. Yesterday's first day back was 42% on 320; two days in,
the rate is where it should be.

### B2 has gone from zero to seven days in 48 hours

| | 12-02 | 12-03 | 12-04 |
|---|---|---|---|
| B2 ready | **0** | 114 | **357** |
| B2 pushed that day | 11 | 4 | 33 |

Tonight's hand run at `?limit=12000` wrote **279** rows, **261 of them B2**.
The 05:00 cron wrote 16. B4 is at **620 ready**, 8.3 days.

### B2 is now paced by solicitation diversity, not queue depth

All three push runs reported `held_for_solicitation_pace: 96`, where it has been
1–5 every other day. B2 pushed **33** against a cap of 50 because of it, and the
reason is in the queue's shape:

| solicitation | ready rows |
|---|---|
| N6247026R0022 | **36** |
| W9127N27BA007 | 15 |
| W911SA27QA012 | 14 |
| 1331L524R13OS0005 | 7 |
| …9 more | 1–6 each |

That is the concentration guard doing exactly its job — 36 people were not all
told about the same Navy solicitation on one morning. It is not a fault. What it
means going forward is that **B2's daily rate is bounded by how many distinct
solicitations the judge has cleared, not by how deep the queue is**, so a 357-row
queue does not imply 7 days at cap if it stays this concentrated.

### A1's pool is finished — now, not on 12-01

A1 reads **1,066 contacted of 1,066 leads**. Zero uncontacted.

I called this on 12-01 and was wrong by three days: it had 91 leads left then,
stalled for two days, and ran 37, 37, 17 through them. The conclusion was right
and the evidence for it was not, which is worth separating. It is true today.

### The rest

Push: **B4 75 — cap — B2 33, A1 2, A2 1, A4 1**, 112 in all, `rows_in_database`
agreeing on every angle and the 06:50 and 07:15 runs reading the day as spent.
`held_for_award_pace` 13. Every job 2xx in `job_health`, no edge-function
retries fired, and `metrics` returned **200** for a third night — still the coin
flip, since the budget fix is unshipped.

Bounce **152 / 8,028 = 1.89%**, under the gate. A1 1.03%, A2 2.18%, A4 2.20%,
A5 1.73%, B4 **2.17%**, B2 **1 of 152 (0.66%)**. Nothing near the 5% line.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 1,116 B4, 152 B2 and the A line. The 1,025 flagged are the
known raw-caps names and A5's pair.

Read five B4 openers that went out today (166–197 characters, all under the 200
ceiling, no links): Westat out of Rockville in 541715, Crfs out of Chantilly in
334515, Agile4vets out of Weston in 541611, Southern Aire Contracting out of
Jacksonville in 236220, Sphere Defense Systems out of Washington in 541512.
Every competitor is a real firm and every NAICS matches the reader's.

**No replies for a third day.** Reply desk **needs_human 10, drafted 50**,
unchanged since 12-01. Accepts behind `--apply` still **eight**, oldest 29 days.

### Waiting on a person

1. **Deploy `outreach-assign`** (`8606fd8b`). Still the most expensive item: 16
   rows from the cron tonight against **279** by hand, and B2's recovery from
   zero is entirely hand-run.
2. **Deploy `outreach-metrics`** (`5908b2e7`).
3. **Apply the signals index** (`20261201233000`) — and note that
   `queue_bid_alerts` is failing on the same class of statement timeout, so
   whatever is slow about this database is not only the signals table.
4. **Eight accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 29 days.
5. **`queue_bid_alerts`**, eight days down. Outside this routine's scope, so
   flagging rather than fixing.
6. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-07 — both caps hit for the first time, and 12 of 75 B4 leads named a competitor that isn't one

Covers Friday evening through Monday; 12-05 and 12-06 were the weekend, when the
push crons (`* * 1-5`) do not run.

### Push hit both caps for the first time

**B4 75 and B2 50 — both exactly on cap** — plus A4 1, for 126 in all.
`rows_in_database` agreed on every angle and the 06:50 and 07:15 runs read the
day as spent and pushed nothing. `held_for_award_pace` 38, `held_for_solicitation_pace` 4.

This is the first day B2 has reached its cap since it launched on 11-17. Tonight's
hand run wrote **273** (238 B2, 32 B4, 1 A1, 2 A2) against **11** from the 05:00
cron; B2 is at **584 ready** and B4 at **586**.

### Item 8: 12 of today's 75 B4 leads named something that is not a peer firm

Reading the lines that actually went out, as the routine says to:

| what was named | leads today |
|---|---|
| The Johns Hopkins University | 5 |
| Andrew Kloeppel (an individual) | 3 |
| Loma Linda University Medical Center | 1 |
| University Of Wisconsin Hospitals And Clinics Authority | 1 |
| University Of Pittsburgh Physicians | 1 |
| Citibank, N.A. | 1 |
| **total** | **12 of 75 — 16%** |

The copy is "*[X] out of [city] just won $21K from [agency] in NAICS 541990.
Most firms in your lane only hear about these after award. Want the next 3 that
are still open?*" Addressed to a small government contractor, with Johns Hopkins
or Citibank in the blank, the premise does not hold — and "Andrew Kloeppel just
won $47K" reads as a person, which is precisely what `NOT_A_COMPANY` exists to
stop. That list covers the literal bucket `/^individuals?$/` but not an actual
person's name.

Across every B4 and A4 lead ever pushed (2,287), the same shapes account for
**71 leads over 32 distinct names**, about 3.1% — today was a bad day, not the
norm.

**I am not shipping a filter for this, and the reason is worth recording.** My
first-pass pattern (`university|college|medical center|hospital|academy|
foundation|research institute|…`) catches three real companies out of the 32:

- **Environmental Systems Research Institute, INC.** — that is Esri, and
  telling a reader Esri won work in their NAICS is good copy
- **Air Academy Associates, LLC** — a real consultancy
- **The Henry M. Jackson Foundation** and **South Texas Lighthouse For The
  Blind Foundation** — both genuine federal contractors

The file's own comment above `NOT_A_COMPANY` already anticipated this: "a
heuristic on word shape would also throw away real firms called Miscellaneous
Supply or National Industries. The bucket names are stable and few, so a list is
the honest filter." Losing a real competitor costs supply and credibility;
naming Johns Hopkins costs an email that reads oddly. **The second is the
cheaper mistake, so a filter I am not confident in is worse than no filter.**
How aggressive to be here is a copy judgement, with the measurement above and
the false positives named.

Award concentration itself is clean: the most any single competitor was named
today is **5**, which is exactly `award_daily_max`.

### One solicitation consumed the judge's entire day

Today's fit yield was the worst since the judge came back — **6 fit + 44
plausible from 360, 14%** — and the cause is one notice:

| solicitation | NAICS | judged today | mismatch |
|---|---|---|---|
| **36C10B27R0003** | 541511 | **343** | **303** |
| 127EAX27Q0017 | 212321 | 17 | 0 |

343 of 360 slots went to a single VA solicitation in custom computer
programming, and the judge rejected 303 of them. **The judge did its job** —
that is 303 wrong-NAICS emails it stopped — but it spent 95% of a day's capacity
doing it.

`outreach-fit` selects by `valid_until desc, id asc` and takes the first `limit`
unassigned companies. **There is no per-solicitation cap.** Push has
`held_for_solicitation_pace`, award staging has `award_daily_max = 5`, and the
judge has nothing — **the recurring shape (b) again: a guarantee asserted on
some paths and not every path that reaches the same place.** The instructions
already record the award-side version of this ("one award once matched 348
companies"); this is the solicitation-side twin.

I have not changed the selection, because the fix has a real trade-off rather
than an obvious answer: `valid_until desc` judges the soonest-closing
solicitations first, which is deliberate, and interleaving for diversity would
reorder who gets emailed and could let a near-closing notice expire unjudged.
That is a supply-ordering decision, not a bug fix.

Worth noting the yield is **volatile, not declining**: 79% (12-04), 32%
(12-05), 64% (12-06), 14% (12-07). Four points in one direction would have
tempted me to call a trend a week ago; it swings with whatever the stager
surfaced overnight, and B2 hit cap today on a 14% day.

### `queue_bid_alerts` is now eleven days down

Still failing every day on a statement timeout — 11-27 through 12-07, including
both weekend days. Unchanged otherwise, and still outside this routine's scope,
so still flagged rather than fixed. The `job startup timeout` burst of 12-03 has
not returned: jobid 77 is the only cron-level failure on any of the last three
days.

### The rest

Every job 2xx in `job_health`, no edge-function retries fired, and `metrics`
returned **200** for a fourth night — the budget fix is still unshipped, so that
remains luck rather than repair.

Bounce **154 / 8,083 = 1.91%**, under the gate. A1 1.03%, A2 2.18%, **A4 2.29%**
(its highest), A5 1.73%, B4 2.16%, B2 **2 of 202**. Nothing near the 5%
per-campaign line. The overall has read 1.87, 1.89, 1.91 over three checks; the
numerator moved 148 → 154 and the denominator 7,899 → 8,083, so that is drift
rather than deterioration, and I am not calling three points a trend.

A4's bounces rose 23 → 25 while its contacted count moved 1,092 → 1,094, so it
is accruing bounces on follow-ups to people already contacted rather than on new
addresses.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers** across 1,191 B4, 202 B2 and the A line. The 1,116 flagged are the known
raw-caps names and A5's pair.

**No replies since 12-02** — five days, two of them the weekend. Reply desk
**needs_human 10, drafted 50**, unchanged since 12-01. Accepts behind `--apply`
still **eight**, oldest 32 days.

### Waiting on a person

1. **Deploy `outreach-assign`** (`8606fd8b`). 11 rows from the cron tonight
   against **273** by hand.
2. **Deploy `outreach-metrics`** (`5908b2e7`).
3. **Apply the signals index** (`20261201233000`).
4. **Eight accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 32 days.
5. **Two judgement calls, both measured above and neither mine:** whether to
   filter institutional "competitors" out of B4/A4, and whether the fit judge
   should cap how much of a run one solicitation can take.
6. **`queue_bid_alerts`**, eleven days down.
7. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-08 — B2's first accept, and a bounce number I nearly got wrong

Mostly green. Push hit **B4 75 and B2 50 — both caps, second day running** —
plus A1 1 and A2 2, `rows_in_database` agreeing on every angle and the 06:50 and
07:15 runs reading the day as spent. Every job 2xx, no retries fired, and
`metrics` returned 200 for a fifth night. Audit clean: **0 incomplete, 0 missing
first name, 0 leaked `{{token}}`, 0 bad openers**. Award concentration exactly at
the guard — 75 leads over 30 competitors, **max 5 each**.

### B2's first accept

> *"Sure please send it"*

22:54 today, three weeks after B2 launched on 11-17 and its first positive
reply. A bare yes is an accept by rule, and the reply desk has already filed it
as `B2 accept needs_human`. `sync-proposal-accepts.mjs` now reports
**insert=9**; desk `needs_human` 10 → **11**, `drafted` 50.

One other reply, an out-of-office, classified correctly by the live patterns.

### The bounce arithmetic I nearly reported

Overall bounce is **157 / 8,196 = 1.92%**, the fourth consecutive rise (1.87,
1.89, 1.91, 1.92). Four points in one direction is harder to wave away than
three, so I worked out the marginal rate: +9 bounces against +297 newly
contacted over those four days = **3.0%**, well above the 2% gate, which would
have meant the recent cohorts were bouncing badly and the lifetime average was
hiding it.

That number is wrong, and the per-cohort read is why:

| B4 cohort | leads | bounced | % |
|---|---|---|---|
| 11-30 | 75 | 2 | 2.67 |
| 12-01 | 75 | 2 | 2.67 |
| 12-02 | 75 | 2 | 2.67 |
| 12-03 | 75 | 1 | 1.33 |
| 12-04 | 75 | **0** | 0 |
| 12-07 | 75 | **0** | 0 |
| 12-08 | 75 | **0** | 0 |

B4's newest cohorts are the *cleanest* it has had. B2's last two are 1 of 50
each.

**The numerator and the denominator move on different clocks.** The denominator
counts people first-emailed today; the numerator counts bounces that arrived
today, most of them from step 2 and step 3 going to cohorts first contacted
days earlier. Dividing one delta by the other attributes old cohorts' bounces to
new cohorts' contacts. The lifetime figure drifts up because the pool
accumulates follow-up sends, not because the list is getting worse.

The routine says to read bounce per cohort and this is why: the aggregate delta
is not a rate. Per cohort nothing is deteriorating, and overall is still under
the gate. Per campaign: A1 1.03%, A2 2.18%, A4 2.29%, A5 1.73%, B4 2.23%, B2 3
of 252 (1.19%) — nothing near the 5% line.

### The 25 `unknown` verdicts today are the judge working, not failing

Yesterday's unknowns were 7 and today's are 25, which a fortnight ago meant the
credit had run out. Read the reasons and they are nothing of the kind:

> *"No past contracts; website text only says geoConvergence, too thin to judge
> PACS imaging capability."*
> *"Only past contract is Army dental and audiology program management; no
> engineering or IT systems evidence, no website."*
> *"no award history or website text"* (×3)

That is the judge declining to guess — a reader that **can** say "I don't know",
which is one of this file's own recurring shapes, working the right way round
for once. Fit yield recovered to **59 fit + 159 plausible of 360, 61%**, after
yesterday's 14%: the volatility holds, and yesterday's dip is still fully
explained by the one solicitation that ate the day.

### B2 is now saturated inside its close-date window

Tonight's hand run wrote only **33** (16 B4, 16 B2, 1 A2) against 273 last
night, and the reason is not thin supply: `b2_left_close_date_full: 250`. B2 has
**534 ready** and 250 more candidates waiting for room inside the 16–30 day
window. B4 is at **512**, 6.8 days.

So the hand run writing less is the queue being full, not the pipeline being
empty — the first night since 11-18 that assign's limit has not been the binding
constraint on B2. The 05:00 cron still wrote **1**.

### `queue_bid_alerts`, twelve days

Still the only cron-level failure, still a statement timeout, 11-27 through
12-08. Unchanged and still outside this routine's scope.

### Waiting on a person

1. **Deploy `outreach-assign`** (`8606fd8b`). 1 row from the cron tonight.
2. **Deploy `outreach-metrics`** (`5908b2e7`).
3. **Apply the signals index** (`20261201233000`).
4. **Nine accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 33 days,
   newest B2's first.
5. **The two judgement calls from 12-07**, both measured there: filtering
   institutional "competitors" out of B4/A4, and whether the fit judge should
   cap one solicitation's share of a run.
6. **`queue_bid_alerts`**, twelve days down.
7. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-09 — green

Nothing worth a long entry. Recorded because two of them close open questions.

**Both caps for a third day:** B4 75, B2 50, 125 in all, `rows_in_database`
agreeing and the 06:50 and 07:15 runs reading the day as spent.
`held_for_award_pace` 34, `held_for_solicitation_pace` 3, award concentration
**max 5 per competitor** over 36 competitors.

**The bounce rise reversed: 1.91%** (159 / 8,313), down from 1.92%. That closes
the four-day climb I declined to call a trend on 12-07 and showed was an
artifact of dividing deltas on 12-08. A1 1.03%, A2 2.18%, A4 2.29%, A5 1.73%,
B4 2.19%, B2 4 of 302 (1.32%). Nothing near the 5% line.

**Queues healthy and no longer assign-limited at the margin.** Tonight's hand run
wrote **110** (61 B4, 49 B2) against **7** from the cron; B4 **520**, B2 **550**,
with `b2_left_close_date_full: 192` — B2 is still queue-full rather than
supply-short, a second night running.

Every job 2xx. `opportunities_2` took a 546 worker-resource limit and its guarded
retry succeeded. Fit yield **30 fit + 107 plausible of 360, 38%** — inside the
range the last week has established (79, 32, 64, 14, 61, 38). Audit **0
incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad openers**.

**No replies today.** Desk **needs_human 11, drafted 50**, accepts **nine**,
oldest 34 days. `queue_bid_alerts` is **thirteen days** down, still the only
cron-level failure and still outside this routine's scope.

The waiting-on-a-person list is unchanged from 12-08.

## 2026-12-10 — B4's constraint has flipped from assign to award supply

Both caps for a fourth day (B4 75, B2 50), `rows_in_database` agreeing, every
job 2xx with no retries, audit clean (**0 incomplete, 0 missing first name, 0
leaked `{{token}}`, 0 bad openers**), bounce **161 / 8,433 = 1.91%** and flat.
Two things are worth the space.

### B2's second accept

> *"Please send free disqualifyer list"*

20:24 today, an unambiguous yes on B2's disqualifier-list playbook, two days
after its first. The accept backlog behind `--apply` is now **ten**, oldest 35
days. Desk **needs_human 11, drafted 51**.

B2's bounce reads 1.70% (6 of 352) and its cohorts are **2%, 2%, 2%** for 12-07
through 12-09 with today's at **4%** — but today's is 50 leads a few hours old,
and the routine's rule is that only cohorts 48 hours or older are judgeable. It
is worth watching tomorrow, not acting on tonight.

### B4 is now supply-limited, which is the opposite of last week

Through 12-01 B4's short queue was `assign` failing to reach 441 award signals
sitting on unassigned companies. That has inverted:

| | 12-01 | 12-10 |
|---|---|---|
| award signals available to B4 | **441** | **157** |
| hand-run assign wrote, B4 | 304 | **10** |

Tonight's hand run wrote 11 rows in total, and not because it could not find
them — because there are only 157 left to find. The queue is draining:

| night (after refill) | B4 ready |
|---|---|
| 12-06 | 627 |
| 12-07 | 586 |
| 12-08 | 528 |
| 12-09 | 520 |
| 12-10 | **453** |

174 down over five days, about 35/day net. Push takes 75 a day and the awards
job is returning far less than that:

| day | award signals written |
|---|---|
| 12-05 | 24 |
| 12-06 | 10 |
| 12-07 | 10 |
| 12-08 | 20 |
| 12-09 | 79 |
| 12-10 | 14 |

Every run today reported **`pairs_still_unscanned: 0`**, and `naics_state_pairs`
fell 31 → 1 → 0 → 0 across the four runs. The job has scanned every NAICS/state
pair it has and is now releasing work only as its `RECHECK_DAYS` window expires.
That is a designed throttle against hammering USASpending, not a fault.

**Arithmetic, not a diagnosis:** 453 queued plus 157 available is about 610
leads, which at 75 a day is **roughly 8 days**. After that B4 can only send at
whatever the awards job turns up — volatile, 10 to 140 a day, averaging about 40
over the fortnight and about 26 over the last six days. At that rate B4 would
run at a third to a half of its cap.

**A mechanism I checked and discarded.** The awards job deliberately skips
companies an A2/B2 signal already covers, so my first guess was that B2's
recovery had starved B4 by growing that skip set. The numbers say no:
`skipped_a2_covered` rose 3,659 → ~9,800 between 11-28 and 12-02 and has sat
around 9,000–9,800 since, while B4's hits were at their **highest** (140, 128)
on 12-02 and 12-03 when the skip count peaked. The skip set is flat and the
hits are volatile; one does not explain the other. Had I written that up it
would have been a tidy story and the wrong one.

So: no action tonight, a date to watch, and the caveat that B4's daily yield has
swung by a factor of fourteen inside a week, so "8 days" is an order of
magnitude rather than a forecast.

### The rest

`queue_bid_alerts` is **fourteen days** down, still the only cron-level failure,
still outside this routine's scope. B2 remains queue-full rather than
supply-short (`b2_left_close_date_full: 359`, 500 ready). Per campaign bounce:
A1 1.03%, A2 2.18%, A4 2.29%, A5 1.73%, B4 **2.06%**, B2 1.70%. Nothing near the
5% line.

### Waiting on a person

1. **Deploy `outreach-assign`** (`8606fd8b`) — worth noting its value has fallen
   this week, because the binding constraint on B4 has moved upstream of it. It
   is still what keeps B2 topped up.
2. **Deploy `outreach-metrics`** (`5908b2e7`).
3. **Apply the signals index** (`20261201233000`).
4. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 35 days,
   two of them B2's.
5. **The two judgement calls from 12-07**: institutional "competitors", and a
   per-solicitation cap on the fit judge.
6. **`queue_bid_alerts`**, fourteen days down.
7. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-11 — B4 crosses the 5-day flag, and a pattern I wrote two weeks ago missed its own shape

Fifth day at both caps (B4 75, B2 50, plus A2 1), `rows_in_database` agreeing,
every job 2xx with no retries, audit clean, bounce **162 / 8,526 = 1.90%** and
falling for a second day.

### B4 is at the flag line the routine names

**378 ready against a cap of 75 — 5.0 days.** This is the first night the
routine's own condition is met ("flag B4 or B2 under about five days of
fit/plausible or award supply").

Yesterday's arithmetic held, and the supply side got worse rather than better:

| | 12-10 | 12-11 |
|---|---|---|
| B4 ready | 453 | **378** |
| award signals available to B4 | 157 | **150** |
| award signals written that day | 14 | **2** |
| hand-run assign wrote, B4 | 10 | **2** |

Tonight's hand run wrote **three rows in total**. There is nothing left for it
to assign — which is why the undeployed `outreach-assign` fix no longer moves
B4's number, though it is still what keeps B2 topped up.

378 queued plus 150 available is about 528 leads, **seven days at cap**. After
that B4 sends at whatever the awards job releases as its `RECHECK_DAYS` window
turns pairs over, which has been 2 to 140 a day and averaged about 26 over the
last week. No action available to me here: the levers are the cap, the recheck
window and the breadth of the NAICS/state scan, and all three are strategy.

### The ninth autoresponder shape, and it was my own pattern that missed it

Today's single reply, flagged `human_reply = true`, was a company-wide
address-change notice: a welding firm announcing that it *"has updated our
primary email addresses"* and giving a new one.

On 11-26 I added a pattern for exactly this notice and wrote in this file that
the trade was deliberate. What I did not do was write it for the shape of the
thing rather than for the one example in hand: it anchored on the first person
singular, **"I have updated MY email address"**, and this arrived in the third
person, plural, with the firm as the subject — **"has updated OUR PRIMARY email
addresses"**.

A bulk notice signed by a company is *more* obviously a machine than the
first-person form the pattern already caught. That is what makes it worth the
entry: not that a regex was incomplete, but that I fitted it to a sample of one
while writing a comment about having thought the trade through.

Widened to `(has|have|i've|i have) (recently|just)? (updated|changed)
(my|our|its|their) (primary)? email address(es)?`. The verb is still required,
so a person writing *"use my new address … from now on"* while answering stays
human, and that case is now the negative control. Swept over all 184 stored
replies: **two rows flip and no false positives** — today's, and the National
Fuse auto-acknowledgement already recorded as deploy-only. Reported human
replies **103, true 101**.

Neither row can be corrected by hand: both replied inside the classifier's
3-day re-read window, so a write would be undone by tomorrow's run, as happened
on 11-27. Committed `5f5e0bf`, 30 classifier cases, 27/27 guards. Not deployed.

The notice is not a stop or a decline, so nobody is suppressed for it.

**And a second mistake on top of the first.** The test case I added quoted the
sender's real address, and the first attempt to push this entry quoted it here
too — which the push guard refused, correctly. That is the third time in this
log (11-13, 11-17, tonight) that I have put a real contact's address into
something durable. The pattern under test never looks at the address, so an
example-domain one does the same work; redacted in `b50f487`, and the address
remains in `5f5e0bf`'s history because `--amend` is blocked here. **Standing
rule for this file and for fixtures: quote the wording, never the address.**

### B2's 4% cohort was noise

12-10's cohort is 48 hours old now and still **2 of 50 (4%)** — it did not
deteriorate — and 12-11 came in at 2%. The run reads 2, 2, 2, **4**, 2: one
extra bounce on fifty leads. Under the 5% line, nothing to do, and the right
call was to wait a day rather than report a spike.

### The rest

B2 **450 ready**, still queue-full rather than supply-short
(`b2_left_close_date_full: 445`). Per campaign bounce: A1 1.03%, A2 2.18%, A4
2.29%, A5 1.73%, B4 **1.99%**, B2 1.74%. `queue_bid_alerts` is **fifteen days**
down, still the only cron-level failure. Desk **needs_human 13, drafted 51**;
accepts behind `--apply` still **ten**, oldest 36 days.

### Waiting on a person

1. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`) — now
   carrying two reply rows that only the deploy can correct, plus the 504
   budget fix.
2. **Deploy `outreach-assign`** (`8606fd8b`) — still what keeps B2 topped up.
3. **Apply the signals index** (`20261201233000`).
4. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 36 days.
5. **B4's supply**, seven days out: cap, recheck window, or scan breadth.
6. **The two judgement calls from 12-07**: institutional "competitors", and a
   per-solicitation cap on the fit judge.
7. **`queue_bid_alerts`**, fifteen days down.
8. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-14 — a removal request honoured, and B2's cohorts kept climbing after I called them noise

### Someone asked to be removed, and has been

A B2 reply at 22:27 UTC:

> *"I'm not sure how you got my information, But I don't appreciate the spam.
> Lose my information."*

Suppressed that person's row with the reason and the date. **The company is not
suppressed** — Omega Marine Refrigeration stays in the universe, per the
standing rule that a no from one contact is a no for that contact.

Checked that the request is actually honoured end to end rather than just in our
books: their Instantly lead reads status 3, finished, because a reply ends the
sequence, so no step 2 or 3 will reach them. Suppression stops any future push.
Nothing further outstanding.

### Correcting 12-11: B2's 4% cohort was not noise

On Friday I wrote that B2's 12-10 cohort at 4% was "one extra bounce on fifty
leads… under the 5% line, nothing to do". It kept going:

| B2 cohort | 12-11 | 12-14 |
|---|---|---|
| 12-07 | 2% | 2% |
| 12-08 | 2% | 2% |
| 12-09 | 2% | 2% |
| 12-10 | 4% | **6%** (3 of 50) |
| 12-11 | 2% | **4%** (2 of 50) |
| 12-14 | — | 0% |

Waiting a day was right; the conclusion I drew after waiting was wrong. Two
cohorts have now moved in the wrong direction after passing 48 hours, which is
the first time that has happened on either B angle.

**No gate is breached.** B2 overall is **2.24%** (9 of 402) against the 5%
per-campaign line, and overall bounce is **1.95%** (166 / 8,526) against the 2%
gate. B4's last four cohorts are **0 of 75 each**. So this is a leading
indicator to watch, not an action.

### What is different about B2, measured rather than guessed

The two B angles do not share mailboxes — B2 sends from A2's 21 boxes, B4 from
A5's 12 — so the routine says to check the shared-domain partner. A2 cannot
tell us anything: it has contacted nobody new in weeks, so its 2.18% is frozen
history.

The nine bounced B2 leads land on **nine different recipient domains**, no
clustering, and Instantly does not expose the sending mailbox on the lead
object, so there is no sending-side pattern to see from here. Four of the nine
are consumer mailboxes, which pointed at a difference in who each angle reaches:

| angle | pushed leads | consumer-mailbox addresses | share |
|---|---|---|---|
| **B2** | 452 | 164 | **36.3%** |
| B4 | 1,566 | 350 | **22.3%** |

B2 reaches consumer-mailbox contacts at **1.6× B4's rate**, which is a standing
structural difference in what the two sourcing paths surface — B2 comes off the
fit judge and solicitation matching, B4 off award matching.

**This is a correlation, not a cause, and nine bounces cannot carry one.**
Bounced B2 leads are 4 of 9 on consumer domains against 36% of the population,
which is barely over-represented. The consumer share is worth recording because
it is stable and structural; it is the hypothesis to test if B2's cohorts keep
climbing, not tonight's explanation.

### Both B campaigns first-contacted nobody today — probably lag, confirming tomorrow

B4 and B2 sent 63 and 150 emails today and show `new_leads_contacted: 0`, while
holding **357 and 50 pushed-but-uncontacted leads**. The sending window (Mon–Fri
09:00–16:00 Detroit) closed hours before this check.

I am not calling it a stall. The same metric backfills: B4's 12-07 read **4** on
the day and **61** appeared against 12-08. Through 12-11 both angles were
contacting at or near cap. On 12-01 I read exactly this shape on A1 as
exhaustion and was wrong by three days, so the entry is: zero today, the number
has backfilled before, confirm tomorrow.

### The rest

Push as a set: **B4 75 — cap — and B2 50**, reached across two runs (40 at 06:00
then 10 at 06:50, the second reading the day as already part-spent, which is the
budget rule working). `dropped_stale` 39 over the weekend. `rows_in_database`
agreed on both. Every job 2xx, no retries.

Tonight's hand run wrote **156** (152 B2, 2 B4, 2 A2): B2 **533 ready**, B4
**307 — 4.1 days**, below the flag line and still falling, with **134** award
signals available and the awards job writing 14, 2, 3, 2, **0** over the last
five days. Unchanged from Friday in kind, worse in degree.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers**. `queue_bid_alerts` is **eighteen days** down, still the only
cron-level failure. Desk **needs_human 13, drafted 51**; accepts behind
`--apply` still **ten**, oldest 39 days.

### Waiting on a person

1. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
2. **Deploy `outreach-assign`** (`8606fd8b`) — what keeps B2 topped up.
3. **Apply the signals index** (`20261201233000`).
4. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 39 days.
5. **B4's supply**, now about four days of queue plus 134 signals.
6. **B2's cohort bounce**, if 12-14's cohort follows 12-10 and 12-11 upward.
7. **The two judgement calls from 12-07**: institutional "competitors", and a
   per-solicitation cap on the fit judge.
8. **`queue_bid_alerts`**, eighteen days down.
9. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-15 — 21 of 52 mailboxes are dead, and B4 has first-emailed nobody for three days

### Nine of B4's twelve mailboxes are status -1

Yesterday both B campaigns showed zero first-contacts and I declined to call it,
on the grounds that the metric had backfilled before. **It did not backfill.**
12-14 still reads 0 for B4 today, and 12-15 reads 0 as well:

| B4 | sent | first-contacted |
|---|---|---|
| 12-08 | 138 | 61 |
| 12-09 | 75 | 67 |
| 12-10 | 69 | 69 |
| 12-11 | 72 | 42 |
| 12-14 | 63 | **0** |
| 12-15 | 63 | **0** |

The cause is in the mailboxes. B4's twelve accounts:

| domain | boxes | status |
|---|---|---|
| govhubhq.com | 3 | **1 — live** |
| govhubnow.com | 3 | **-1** |
| govhubsubmittals.com | 3 | **-1** |
| govhubrfp.com | 3 | **-1** |

Three live boxes at 25/day is **75/day of capacity**, and B4 is spending 63 of it
on follow-ups — 84% — which leaves nothing for a first email. Its `daily_limit`
is 225, so the campaign is not the constraint; the boxes are.

Across the whole workspace, **21 of 52 accounts are status -1, and they are seven
entire domains** with every box on each one down: buildwithgovhub, govhubbids,
govhubcapture, govhubnow, govhubrfp, govhubsubmittals, trygovhub. That is **40%
of sending capacity**. Nothing is scattered or partial, which is what says
domain rather than account.

Two caveats, because I could not establish either way:

- **I cannot date it from the API.** Every account carries
  `timestamp_updated: 2026-10-16`, the live ones included, so that field is a
  bulk artifact. What dates it is the send volume: B4 ran 138 / 75 / 69 / 72 on
  12-08 to 12-11 and a flat **63 on both 12-14 and 12-15**. 138 is more than three
  boxes can send, so the capacity was there on 12-08 and gone by 12-14 — over
  the weekend.
- **The routine's own note is out of date in the other direction.** It records
  "the 3 usegovhub.com boxes (half of A1's) are disconnected"; usegovhub reads
  **0 down** today. So the disconnected set has turned over since 11-10.

**The consequence compounds daily.** B4 has 1,641 leads pushed and 1,209
contacted: **432 sitting in Instantly that nobody has emailed**, growing by 75 a
day while push keeps filling at cap and our own queue drains to 232 ready — 3.1
days. The pipeline is converting queue into backlog.

I have not touched it. Reconnecting a mailbox needs Instantly-side credentials,
and moving B4's volume onto the healthy domains is a deliverability decision on
boxes shared with other campaigns — both belong to whoever runs the B line. The
list above is what they need.

B2 is the control that makes the diagnosis: it showed zero on 12-14 too, but for
a different and benign reason — it sent **150 against a `daily_limit` of 150**,
so follow-ups exhausted the budget. Today it sent 124 and first-contacted **50**,
back at cap. B2's 21 boxes are all live.

### Two declines honoured, and a gap that turned out to be small

A B2 reply overnight: *"I appreciate your text but I'm not interested in any
contract that isn't in … Bloomington and Bedford Indiana."* The desk classified
it `not_interested` and marked it suppressed.

Checking whether that propagates: of the desk's **85** suppressed lead
addresses, 83 match a company row and **81 were already suppressed** in
`outreach.companies`. Two were not — today's, and one other. I expected a
systemic split and it is a two-row tail; both are now suppressed with the reason
and the date, **that person's row only** in each case.

Worth stating plainly because I was a paragraph away from writing up a broken
consent path. 81 of 83 is a working path with a lag, not a hole.

### `queue_bid_alerts` is back

**No cron-level failures at all today** — the first clean day since 11-26.
`queue_bid_alerts` succeeded after nineteen consecutive statement timeouts
(11-27 through 12-14). Nobody told me it was fixed; the check that found it is
the one that now says it works.

### The rest

Push hit both caps across two runs each (B4 70+5, B2 48+2, A2 2), with
`rows_in_database` agreeing on every angle. Every job 2xx, no retries.

Bounce **168 / 8,578 = 1.96%**, under the gate but the highest reading yet.
**B2 is 2.43%** (11 of 452) and climbing — 1.74%, 2.24%, 2.43% over three checks
— against the 5% per-campaign line. A1 1.03%, A2 2.17%, A4 2.29%, A5 1.73%, B4
2.15%. Nothing requires a pause, and B2 stays the one to watch; its consumer
mailbox share of 36.3% against B4's 22.3% is recorded from yesterday as the
hypothesis, still not the established cause.

Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers**. Desk **needs_human 13, drafted 51**; accepts behind `--apply` still
**ten**, oldest 40 days.

### Waiting on a person

1. **21 dead mailboxes across seven domains**, nine of them B4's — the new top
   item, and the reason B4 has emailed nobody new since 12-11.
2. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
3. **Deploy `outreach-assign`** (`8606fd8b`).
4. **Apply the signals index** (`20261201233000`).
5. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 40 days.
6. **B2's cohort bounce**, third rise in a row.
7. **The two judgement calls from 12-07.**
8. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-16 — day three of the mailbox outage, and B2's cohort step is now five readings old

### Nothing has been reconnected

**21 of 52 accounts still status -1, the same seven domains, every box on each.**
Unchanged from yesterday. B4 sent a flat **63 again** and first-contacted
**nobody for a third straight day**.

The cost, measured rather than projected:

| | 12-14 | 12-15 | 12-16 |
|---|---|---|---|
| B4 pushed (cumulative) | 1,491 | 1,641 | **1,716** |
| B4 contacted | 1,209 | 1,209 | **1,209** |
| **uncontacted, sitting in Instantly** | 282 | 432 | **507** |
| B4 ready in our queue | 307 | 232 | **157 — 2.1 days** |

Push is doing its job and the job has become harmful: it converts 75 queued
assignments a day into an Instantly backlog that three mailboxes cannot send.
Our queue empties in two days; the backlog does not empty at all.

**But the signals are not burning, which is the part I checked rather than
assumed.** Of the 225 leads pushed on 12-14, 12-15 and 12-16 — all certainly
uncontacted — **none have an expired award signal** and only 13 expire within
seven days (earliest 12-18). B4's award windows are long. So the damage is
delay and an emptying queue, not destroyed supply. I was ready to write "we are
burning signals" and the numbers do not support it.

B2 remains the control and remains healthy: 50 first-contacts today and
yesterday, all 21 of its boxes live, its 12-14 zero explained by its own
150/day limit.

### B2's cohort bounce is a step, not noise — five cohorts now

| B2 cohort | bounce |
|---|---|
| 12-07 | 2% |
| 12-08 | 2% |
| 12-09 | 2% |
| 12-10 | **6%** |
| 12-11 | **4%** |
| 12-14 | **4%** |
| 12-15 | **4%** |
| 12-16 | 0% (hours old) |

On 12-11 I called the first 4% noise and was wrong. It is now four consecutive
cohorts at 4% or above, all 50 leads each, against three at 2% before 12-10 —
the same cohort size, so not a volume artifact. Something changed around 12-10.

**No gate is breached and I am not pausing anything.** B2 overall is **2.59%**
(13 of 502) against the 5% per-campaign line, and overall bounce is **1.97%**
(170 / 8,628) against the 2% gate — the closest it has come. If a B2 cohort
crosses 5%, or overall crosses 2%, that is the trigger the routine names and I
will act on it without asking.

I am not naming a cause. The consumer-mailbox share recorded on 12-14 (B2
36.3% against B4 22.3%) is still the only candidate and still only a
correlation; nothing in B2's sourcing visibly changed on 12-10, and I have
guessed at mechanisms twice this month and been wrong both times.

### The rest

Push hit both caps across two runs each (B4 44+31, B2 30+20). **Every one of
335 job rows 2xx and no cron-level failures for a second day** — the
`queue_bid_alerts` recovery is holding after its nineteen-day outage.

Per campaign bounce: A1 1.03%, A2 2.17%, A4 2.29%, A5 1.73%, B4 2.15%, B2
2.59%. Audit: **0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers**.

One reply, to A4: a firm inviting GovHub to bid on their own project, with a
PDF attached. A human reply, correctly flagged, and neither an accept nor a
stop — the desk has it. Desk **needs_human 14, drafted 51**; accepts behind
`--apply` still **ten**, oldest 41 days.

### Waiting on a person

1. **21 dead mailboxes across seven domains**, nine of them B4's. Third day. B4
   has 507 people queued who cannot be emailed and 2.1 days of queue left.
   Worth deciding alongside it: whether to hold B4's cap until capacity returns,
   since pushing at 75/day now only grows the backlog.
2. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
3. **Deploy `outreach-assign`** (`8606fd8b`).
4. **Apply the signals index** (`20261201233000`).
5. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 41 days.
6. **B2's cohort step**, four cohorts at 4-6%.
7. **The two judgement calls from 12-07.**
8. **Whether to pause the campaigns on `no_push_dates`.** Next: 2026-12-24.

## 2026-12-17 — B4 first-emailed 14 people, and its queue is down to a day

Fourth day with **21 of 52 accounts at status -1**, the same seven domains,
nothing reconnected.

### B4 is sending first emails again, at a fifth of cap

| B4 | sent | first-contacted |
|---|---|---|
| 12-14 | 63 | 0 |
| 12-15 | 63 | 0 |
| 12-16 | 63 | 0 |
| 12-17 | 66 | **14** |

Three live boxes give about 75 emails a day. Follow-ups took 63 of that for
three days and nothing was left; today they took 52 and **14 first emails got
through**. So the throttle is working exactly as the arithmetic said: first
touches get whatever the follow-up load leaves, and that figure will keep
creeping up as in-flight sequences finish — but at 14 a day against a 75 a day
push, the backlog still grows by about 60.

**568 people are now pushed and uncontacted**, up from 507.

### The cap question is resolving itself, downward

**B4's queue is 82 ready after push, 95 after tonight's hand run — 1.3 days.**
Behind it sit 105 available award signals and an awards job that wrote **2**
today. That is roughly 200 leads, under three days at cap, and then push has
nothing to push.

So the question I raised yesterday — whether to hold B4's cap to stop feeding a
backlog — is being answered by supply rather than by a decision. It is still
worth making deliberately if the mailboxes come back before the queue empties,
because then cap and capacity both matter again; if they do not, the queue
empties first and the point is moot.

I have changed nothing. No answer came back on the cap, and a cap is an outward
sending decision.

### B2 is steady and its bounce eased

50 first-contacts for a third straight day, all 21 boxes live, and bounce
**2.36%** (13 of 552) — down from 2.59%, because the numerator held at 13 while
50 more people were contacted. Its newest cohort contributed nothing. Four
cohorts at 4-6% remain on the record from 12-10 to 12-15; this is the first
reading that does not extend the step.

Overall bounce **170 / 8,692 = 1.96%**, under the gate. A1 1.03%, A2 2.17%, A4
2.29%, A5 1.73%, B4 2.13%, B2 2.36%.

### First appearance of a counter: two B2 leads past their close date

The audit reports **`queued to state a passed date 0 (of 2 already past
close)`** for B2 — every previous day read `(of 0)`. Two leads now exist whose
solicitation close date has passed, and the guard did its job: **zero** of them
are queued to a state page with a passed date, so no email went out naming a
closed solicitation.

This is what a 382-row B2 queue against a 16-30 day close window eventually
produces — leads age out while they wait. The guard catches it, so it is worth
recording rather than fixing, but if that second number grows it means the queue
is holding leads longer than their solicitations last.

### The rest

Push hit both caps (B4 75, B2 43+7), `rows_in_database` agreeing. **All 335 job
rows 2xx and no cron-level failures for a third day.** Audit otherwise clean: 0
incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad openers.

**No replies today.** Desk **needs_human 14, drafted 51**; accepts behind
`--apply` still **ten**, oldest 42 days.

### Waiting on a person

1. **21 dead mailboxes across seven domains.** Fourth day. B4 is at a fifth of
   cap with 568 people queued and unemailed.
2. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
3. **Deploy `outreach-assign`** (`8606fd8b`).
4. **Apply the signals index** (`20261201233000`).
5. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 42 days.
6. **B4's award supply**: 95 queued plus 105 available, 2 written today.
7. **The two judgement calls from 12-07.**
8. **Whether to pause the campaigns on `no_push_dates`.** Next: **2026-12-24,
   one week away.**

## 2026-12-18 — B4's first touches are recovering on their own; its queue is empty

Fifth day with **21 of 52 accounts at status -1**, same seven domains, nothing
reconnected.

### First touches are coming back as the sequence backlog drains

| B4 | sent | first-contacted |
|---|---|---|
| 12-14 | 63 | 0 |
| 12-15 | 63 | 0 |
| 12-16 | 63 | 0 |
| 12-17 | 66 | 14 |
| 12-18 | 63 | **46** |

Exactly the mechanism the arithmetic predicted, now visible three days running:
three live boxes give about 75 emails a day, follow-ups take what they take, and
first touches get the remainder. As the cohorts first-emailed in early December
finish their three steps, the follow-up load falls and the remainder grows —
0, 14, 46 without anything being fixed.

The uncontacted backlog has nearly stopped growing as a result: **581** today
against 568 yesterday, because B4 pushed 59 and contacted 46. A week ago it was
adding 75 a day.

### B4's queue is empty, so push missed cap for the first time

**B4 pushed 59 against a cap of 75** — the first time it has come in under cap
since launch — because the queue only held 95. It is now **35 ready, 37 after
tonight's hand run which wrote 2**, with **88** available award signals and the
awards job writing **2** today.

So the cap question has answered itself: B4 cannot push 75 a day any more
regardless of what the cap says, and the backlog it was feeding has stopped
growing. Nothing to decide and nothing I have changed.

B2 is unaffected: 50 pushed, 652 leads, 332 ready. Its first contacts dipped to
**28** today for the benign reason — it sent **150**, its full daily limit, so
follow-ups took 122 and 28 slots were left. Same throttle, different cause.

### B2's past-close count doubled

The audit's B2 line now reads **`queued to state a passed date 0 (of 4 already
past close)`**, against 2 yesterday and 0 before that. **Zero are queued to a
passed date**, so the guard is holding and no email has named a closed
solicitation. But the second number has doubled in a day, which is the thing I
said to watch: a 332-row queue against a 16-30 day close window ages leads out
faster than it drains them.

Not yet a fault and not yet actionable — the guard is the point and it works —
but if it keeps doubling it means B2's queue depth has outrun its window, and
the fix would be a shallower queue rather than a better guard.

### The rest

Bounce **171 / 8,768 = 1.95%**, under the gate. A1 1.03%, A2 2.17%, A4 2.29%,
A5 1.73%, **B4 2.05%** (its lowest since launch), B2 2.41%. All 335 job rows
2xx, **no cron-level failures for a fourth day**. Audit otherwise clean: 0
incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad openers.

One reply: the same company-wide address-change autoresponder from 12-11, fired
again by a later step of the sequence and flagged `human_reply = true` again.
This is the row recorded on 12-11 as fixable only by deploying
`outreach-metrics` — its `replied_at` keeps advancing, so it never leaves the
classifier's three-day re-read window and a hand correction cannot stick. Seven
days on, it is still mis-flagged for that reason.

The reply desk shows a new status value, **`failed: 1`**, which has not appeared
before. The desk is another session's; recorded, not touched.

Desk **needs_human 14, drafted 51**; accepts behind `--apply` still **ten**,
oldest 43 days.

### Waiting on a person

1. **21 dead mailboxes across seven domains**, fifth day. Less urgent than it
   was — B4 is recovering first touches on its own — but it is still 40% of
   sending capacity and B4 is at three boxes.
2. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`) — the
   mis-flagged reply above is now a week old and nothing else can fix it.
3. **Deploy `outreach-assign`** (`8606fd8b`).
4. **Apply the signals index** (`20261201233000`).
5. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 43 days.
6. **B4's award supply**: 37 queued, 88 available, 2 a day arriving.
7. **The two judgement calls from 12-07.**
8. **Whether to pause the campaigns on `no_push_dates`** — **2026-12-24 is next
   Thursday**, and on 11-26 and 11-27 this cost 224 cold first-touches on
   federal holidays.

## 2026-12-21 — the outage spread into B2's domains, and Friday's "recovery" was not one

### 24 of 52 now, and the new domain is one of B2's

`bidwithgovhub.com` went down over the weekend — all three boxes — taking the
count from **21 to 24 of 52**, across eight whole domains. This is the first
addition since the outage began and it matters because of which domain it is:

| campaign | domains | boxes live |
|---|---|---|
| A1 | buildwithgovhub (down), usegovhub | 3 of 6 |
| A2 / **B2** | **bidwithgovhub (down today)**, **govhubbids (down)**, **govhubcapture (down)**, govhubcontracts, govhubprocurement, govhubproposal, **trygovhub (down)** | **9 of 21** |
| A4 | getgovhub, govhubteam, winwithgovhub | 9 of 9 |
| A5 / B4 | govhubhq, **govhubnow (down)**, **govhubrfp (down)**, **govhubsubmittals (down)** | 3 of 12 |

**B2 has one domain of headroom left.** Nine live boxes at 25/day is 225 a day
against a `daily_limit` of 150, so B2 is not capacity-constrained yet — it sent
its full 150 today. One more domain takes it to six boxes and **exactly** 150,
and the one after that puts it under its own limit, at which point B2 starts
behaving like B4.

That is the number worth watching this week, and it is new: until today the
outage had not touched a B2 domain.

### Correcting Friday: B4's first touches are not recovering

On Friday I wrote that B4's 0, 0, 0, 14, **46** was "the predicted mechanism,
visible three days running" — follow-ups draining and first touches filling the
gap. Today:

| B4 | sent | first-contacted |
|---|---|---|
| 12-16 | 63 | 0 |
| 12-17 | 66 | 14 |
| 12-18 | 63 | **46** |
| 12-21 | 63 | **0** |

Back to zero, same 63 sent. So the 46 was not a trend: B4's three live boxes
send about 63 a day whatever happens, and whether any of it is a *first* email
depends on how many sequence steps happen to fall due that morning. Steps fire
three and five days apart, so the follow-up load is lumpy, and Friday simply had
a light day — 17 follow-ups instead of 63.

**Third time this month I have read a short run as a trend** — after the signals
query timed once on a warm cache (11-27, corrected 12-01) and B2's first 4%
cohort called noise (12-11, corrected 12-14). The shape is always the same: two
or three readings moving one way, a mechanism that would explain them, and no
test of whether the mechanism is actually what is moving. Here the test was
cheap and I did not run it: if first touches were tracking a draining
follow-up load, the follow-up count should fall steadily, and it has not — it
went 63, 52, 17, 63.

B4 pushed **17** against a cap of 75 and holds **20 ready, 46 after tonight's
hand run**. B2's first touches fell to **18** for the same reason, having sent
its full 150.

### Overall bounce is at 1.98%, its closest to the gate

**174 / 8,786 = 1.98%**, with the numerator up 3 today. A1 1.03%, A2 2.17%, A4
2.29%, A5 1.73%, **B4 2.21%**, **B2 2.51%**. No campaign is near the 5% line and
the gate has not been crossed, so nothing is paused — but this is the first
reading within 0.02 of it, and the thing the routine says to act on without
asking. If it crosses tomorrow I will pause and say so.

### B2's past-close count keeps climbing

`queued to state a passed date 0 (of 7 already past close)`, against 4 on 12-18
and 2 on 12-17. **Zero queued to a passed date** every day, so the guard has
held seven times out of seven. The count tripling in four days says B2's queue
depth is outrunning its 16-30 day close window, as recorded on 12-18.

### The rest

`opportunities` shard 0 failed at 03:00 with **`WORKER_RESOURCE_LIMIT`** — the
11-08 failure mode — and **its guarded retry succeeded at 03:08**. `opp_mem_trace`
shows the run reaching 26 MB of heap while streaming 32,768 records. One failure
out of 336 job rows, self-healed, and the retry machinery is the reason it cost
nothing. No cron-level failures for a fifth day.

`dropped_stale` 54 over the weekend. Audit otherwise clean: 0 incomplete, 0
missing first name, 0 leaked `{{token}}`, 0 bad openers. **No replies since
12-18.** Desk **needs_human 14, drafted 51**; accepts behind `--apply` still
**ten**, oldest 46 days.

### Waiting on a person

1. **24 dead mailboxes across eight domains**, now including one of B2's. B4 is
   at 3 of 12 boxes; B2 at 9 of 21 with one domain of headroom.
2. **Whether to pause the campaigns on `no_push_dates`** — **2026-12-24 is this
   Thursday**. On 11-26 and 11-27 this cost 224 cold first-touches on federal
   holidays, and the question has been open since.
3. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
4. **Deploy `outreach-assign`** (`8606fd8b`).
5. **Apply the signals index** (`20261201233000`).
6. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 46 days.
7. **The two judgement calls from 12-07.**

## 2026-12-22 / 12-23 — the 2% gate was crossed, and B2 is paused

Two checks in one: 12-22's fired and went unread for about a day while this
session was idle, so the numbers below cover both nights. Nothing in 12-22's own
data was actionable at the time — all 340 job rows 2xx, no cron failures, push
B4 35 / B2 50 — and the gate was still 1.98% then.

### B2 is paused. The overall bounce gate is crossed.

**179 / 8,886 = 2.01%**, against the 2% gate the routine names as the one thing
to act on without asking. So I acted: **GH-B2-MatchedRFP is paused** (Instantly
status 1 → 2, confirmed on a re-read). A1, A2, A5 and B4 are untouched and
still active; A4 remains `completed` as it has been since 12-04.

I attributed the breach before touching anything, because "pause that campaign"
needs to name one:

| campaign | bounced 12-21 → 12-23 | contacted 12-21 → 12-23 |
|---|---|---|
| A1 | 11 → 11 | 1,067 → 1,067 |
| A2 | 62 → 62 | 2,854 → 2,854 |
| A4 | 25 → 25 | 1,094 → 1,094 |
| A5 | 33 → 33 | 1,904 → 1,904 |
| B4 | 28 → 28 | 1,269 → 1,269 |
| **B2** | **15 → 20 (+5)** | **598 → 698 (+100)** |

**All five new bounces are B2's, and B2 is the only campaign that contacted
anyone new.** The overall figure went 1.98% → 2.01% entirely on its account.
B2's own rate is **2.87%** (20 of 698), the highest of any campaign, and has
climbed 1.74 → 2.24 → 2.43 → 2.51 → 2.87 over nine days.

This is a threshold crossed on a measured value, not a projection — which is
why it is being acted on where the trend readings of 11-27, 12-11 and 12-18
were not. B2's cohorts over the last ten readings are 6, 4, 4, 4, 0, 4, 6, 4, 0,
0: an average near 3.2% with two at 6%, and no single cohort over the 5%
per-campaign line, so the campaign gate was never the trigger. The overall one
was.

**What I have not done:** `daily_caps.B2` is still 50, so push will keep
creating B2 leads into a paused campaign and build the same backlog B4 has been
carrying for a week. The caps are what the B-line session set and the routine
says not to undo them, so that one is the owner's: **pausing on the bounce gate
is explicitly mine, changing a cap is not.** If B2 stays paused past tomorrow,
the cap wants setting to 0.

### B4 is out of queue

**3 ready.** It pushed 35 on 12-22 and **10** today, both far under its cap of
75, and has first-contacted nobody since 12-18 — 0 on 12-21, 12-22 and 12-23,
with a flat 63-66 sent each day. The mailbox arithmetic has not changed.

### bidwithgovhub came back

The mailbox count is **21 of 52 again**, down from 24: `bidwithgovhub.com`
recovered over the weekend. That restores B2's headroom to 12 of 21 live
boxes — academic now that B2 is paused, but it means the seven-domain outage
is not strictly one-way, and a domain can come back without anyone saying so.
The seven still down are unchanged since 12-15.

### The rest

**No replies since 12-18** — five days. Desk **needs_human 14, drafted 51**,
with `failed` now at **2**; accepts behind `--apply` still **ten**, oldest 48
days. B2's past-close count holds at **7** with zero queued to a passed date.

All 335 job rows 2xx today and 340 yesterday, no cron-level failures either day.
Audit otherwise clean: 0 incomplete, 0 missing first name, 0 leaked `{{token}}`,
0 bad openers.

**Tomorrow, 2026-12-24, is a `no_push_date`.** Push will create nothing; B4 is
active with 3 queued and B2 is now paused, so the holiday-send exposure that
cost 224 cold first-touches on 11-26 and 11-27 is much smaller this time — but
by accident rather than by decision, and the question has been open since 11-26.

### Waiting on a person

1. **B2 is paused on the bounce gate.** Deciding when it resumes, and whether
   `daily_caps.B2` goes to 0 meanwhile, is the first thing.
2. **21 dead mailboxes across seven domains.** B4 is at 3 of 12 boxes.
3. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`).
4. **Deploy `outreach-assign`** (`8606fd8b`).
5. **Apply the signals index** (`20261201233000`).
6. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 48 days.
7. **The two judgement calls from 12-07.**
8. **Whether to pause the campaigns on `no_push_dates`** — moot for tomorrow,
   open for 12-25, 12-31, 01-01, 01-18 and 02-15.

## 2026-12-24 — the gate is still breached, and pausing cannot fix it

Christmas Eve, a `no_push_date`. Push created nothing (three runs, all
`{"pushed":0,"note":"holiday (no_push_dates)"}`), and **the B2 pause is
working**: B2 first-contacted nobody today, against 50 a day before it.

### The overall rate went up, not down, and that is the point

**180 / 8,904 = 2.02%**, against 2.01% last night. B2 is paused and the number
still rose.

That is not a failure of the pause, it is the shape of the measure. **The gate
is a lifetime ratio and pausing cannot lower it.** Pausing stops new first
touches, which freezes the denominator, while late bounces from people already
contacted keep arriving — so the measured rate drifts *up*. Nothing I can do
tonight moves it down; only contacting more good addresses does, by growing the
denominator.

What the pause does do, and what the gate is actually for, is stop the inflow of
bad addresses. That was right for B2: its own rate is **2.87%** and its recent
cohorts ran 4-6%. It is not right for B4, and this is the number that settles
it:

| B4 cohort | leads | bounced |
|---|---|---|
| 12-11 → 12-23, nine cohorts | **496** | **0** |

**Zero bounces in 496 leads.** B4's 2.25% lifetime figure is entirely its early
cohorts — 11-12 came in at 6.67% — and nothing it has sent in two weeks has
bounced at all. Pausing it would stop the cleanest sending in the programme to
improve a number it is not driving, and would push the overall rate further up
by freezing another denominator.

**So: no further pause. B2 stays paused, B4 stays running, and I am saying
plainly that the gate will not come back under 2% by anything in my reach.** It
recovers when clean contacts accumulate, which needs the mailboxes back.

If the intent behind the 2% gate was "stop sending when the list goes bad", the
measure that tracks that is the per-cohort rate, not the lifetime one — B2's
cohorts told the story nine days before the lifetime figure crossed, and B4's
say it is fine today while its lifetime figure says otherwise. Worth considering
whether the gate should read cohorts.

### B4 first-emailed 18 people on Christmas Eve

Sent 60, first-contacted **18**. Push honoured the holiday and the campaign did
not, which is the same split as 11-26 and 11-27 — just 18 people this time
rather than 112, because B4 is nearly out of queue (**6 ready**). The
holiday-pause question has been open since 11-26 and the next dates are 12-25,
12-31, 01-01, 01-18 and 02-15.

### A tenth autoresponder shape, and it is seasonal

> *"The offices are closed from December 21 - January 1. We will reopen at
> 8:30am on January 4."*

Flagged `human_reply = true`. None of the nine patterns in `AUTO_BODY` reach it,
and the reason is worth keeping: every one of them describes a **person** being
away, delegating, changing an address, acknowledging receipt or announcing a
delay. A closed office is none of those — it is the firm itself shut, with
nobody named.

Added `(office|offices) (are|is|will be) closed (from|until|through|for|on|
between)` and `will reopen (on|at)`, both requiring the range or the reopening
so that "our office is closed today, but yes — send the list" stays human; that
is the negative control. Fixed now rather than in January because a fortnight of
holidays is still to run.

Swept over all 188 stored replies: **three rows flip, no false positives** —
today's, plus the auto-acknowledgement and the address change already recorded
as deploy-only. All three sit inside or keep re-entering the classifier's
three-day re-read window, so none can be hand-corrected durably. Reported human
replies **106, true 103**. Committed `cc3af17`, 32 cases, 27/27 guards.

### The rest

`opportunities_3` took a **`WORKER_RESOURCE_LIMIT`** at 03:45 and **its guarded
retry succeeded at 03:53** — second time this week, self-healed both times. No
cron-level failures. Audit otherwise clean: 0 incomplete, 0 missing first name,
0 leaked `{{token}}`, 0 bad openers.

Per campaign: A1 1.03%, A2 2.17%, A4 2.29%, A5 1.73%, **B4 2.25%**, **B2 2.87%
(paused)**. Queues B4 **6**, B2 **133**. Desk **needs_human 14, drafted 51**,
`failed` now **3**; accepts behind `--apply` still **ten**, oldest 49 days.

### Waiting on a person

1. **B2 is paused.** When it resumes, and whether `daily_caps.B2` goes to 0
   meanwhile — push will refill it into a paused campaign on the next send day.
2. **Whether the 2% gate should read per-cohort rather than lifetime.** Tonight
   is the case for it: the lifetime figure says pause B4, its cohorts say B4 is
   the cleanest thing running.
3. **21 dead mailboxes across seven domains.** The only thing that brings the
   overall rate down is clean sending, and that needs the boxes.
4. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`, `cc3af17`)
   — three mis-flagged replies now, none fixable any other way.
5. **Deploy `outreach-assign`** (`8606fd8b`).
6. **Apply the signals index** (`20261201233000`).
7. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 49 days.
8. **Whether to pause the campaigns on `no_push_dates`** — 18 people today;
   12-25 is tomorrow.

## 2026-12-25 — 66 cold emails went out on Christmas Day

Push created nothing (three runs, all `{"pushed":0,"note":"holiday
(no_push_dates)"}`), every job 2xx, no cron-level failures, B2 still paused and
contacting nobody. One thing happened.

### B4 first-emailed 66 people on Christmas Day

| B4 | sent | first-contacted |
|---|---|---|
| 12-22 | 63 | 0 |
| 12-23 | 66 | 0 |
| 12-24 | 60 | 18 |
| **12-25** | **66** | **66** |

**All 66 of Christmas Day's emails were first touches** — not one follow-up was
due, so the entire day's capacity went to people being contacted cold for the
first time, on Christmas Day. With Christmas Eve's 18 that is **84 over the two
days**.

This also settles yesterday's reading for good. B4's first-touch series —
0, 0, 0, 14, 46, 0, 0, 0, 18, **66** — is not a recovery and never was. It is
*total capacity minus follow-ups due*, and the follow-up schedule is lumpy
because steps fire three and five days apart. On a holiday with no steps due,
every slot is a first touch. The reversal I flagged on 12-21 and the surge today
are the same mechanism read from opposite ends.

Push honours `no_push_dates`. The campaigns do not, because nothing asks them
to. That is the gap recorded on 11-26 and it has now cost **224 + 84 = 308**
cold first-touches on federal holidays, Christmas Day included. The precedent
for closing it is two months old — A1, A2 and A4 were deliberately paused for
Veterans Day on 11-10 and resumed the next evening — and the remaining dates are
**12-31, 01-01, 01-18 and 02-15**.

I have not paused anything for it. The routine scopes my unilateral pausing to
the bounce gate, and campaign scheduling belongs to whoever set the Veterans Day
pause. But a month of asking has produced 308 emails, so it is worth saying
plainly: the next one is **New Year's Eve, six days away**, and nothing in the
system will stop it.

### The gate is holding, not climbing

**181 / 8,970 = 2.02%**, against 2.02% yesterday and 2.01% the day before. The
numerator rose 1 and the denominator 66, so the ratio flattened — which is the
arithmetic from yesterday's entry working in the other direction: clean contacts
grow the denominator and pull the rate down. Sixty-six of them did that today.

Per campaign: A1 1.03%, A2 2.17%, A4 2.29%, A5 1.73%, **B4 2.22%** (down from
2.25%), **B2 2.87%, paused**. Nothing near the 5% line.

### The rest

Two replies, both out-of-office autoresponders and **both classified correctly
by the live patterns** — one of them a "Happy Holidays!" closure of exactly the
shape fixed yesterday, though it matched an older pattern on "out of the office"
rather than the new closure one.

Audit clean: 0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers. B2's past-close count holds at 7 with zero queued to a passed date.
Queues B4 **8**, B2 **133**. Desk **needs_human 14, drafted 51**, `failed` now
**4** and rising a day at a time; accepts behind `--apply` still **ten**, oldest
50 days.

### Waiting on a person

1. **Whether to pause the campaigns on `no_push_dates`.** 308 cold emails on
   federal holidays so far. Next: **12-31**.
2. **B2 is paused.** When it resumes, and whether `daily_caps.B2` goes to 0
   meanwhile.
3. **Whether the 2% gate should read per-cohort rather than lifetime** — B4's
   last nine cohorts are 0 bounces in 496 leads against a 2.22% lifetime figure.
4. **21 dead mailboxes across seven domains.**
5. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`, `cc3af17`).
6. **Deploy `outreach-assign`** (`8606fd8b`).
7. **Apply the signals index** (`20261201233000`).
8. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 50 days.

## 2026-12-28 — push fed the paused campaign, and the resource limit is back

Covers the weekend too. Overall bounce **181 / 8,970 = 2.02%**, unchanged for
four days because nobody has been first-emailed since Christmas Day: B4's
contacted count is frozen at 1,353 and B2's at 698.

### The cap question stopped being hypothetical

Today was the first ordinary send day since B2 was paused on 12-23, and push
put **13 B2 leads into the paused campaign**.

| date | B2 leads pushed | campaign state |
|---|---|---|
| 12-23 | 50 | active until that evening, then paused |
| 12-24, 12-25 | 0 | holidays |
| 12-26, 12-27 | 0 | weekend |
| **12-28** | **13** | **paused** |

`daily_caps.B2` is still 50 and B2 has **133 ready** behind it, so this repeats
every send day: leads created, charged against the queue, delivered to a
campaign that will not send them. It is the B4 backlog pattern starting over
from scratch, and the only reason it is 13 rather than 50 is that B2's queue is
close-date limited.

I raised this on 12-23 and have not acted on it, for the reason given then: the
caps are what the B-line session set and the routine says not to undo them,
while pausing on the bounce gate is explicitly mine. That still holds. What has
changed is that the cost is now measured rather than predicted — 13 leads, and
the same again on each of 12-29, 12-30 and the New Year days that are not
holidays.

### `WORKER_RESOURCE_LIMIT` has come back, about one a day

| date | shard | retry |
|---|---|---|
| 12-19 | opportunities | succeeded |
| 12-20 | opportunities_3 | succeeded |
| 12-21 | opportunities | succeeded |
| 12-24 | opportunities_3 | succeeded |
| 12-26 | opportunities | succeeded |
| 12-27 | opportunities | succeeded |

**Six failures in ten days**, across two shards, every one caught by the guarded
retry eight minutes later. Nothing has been lost. But this is the 11-08 failure
mode that the 11-10 fix closed, and it was absent until 12-19.

This is a frequency, not an extrapolation: six of the last ten days, each a
single run, mostly shard 0. I am saying it carefully because three of my
corrections this month were trend-readings off two or three points — here there
are ten days and the pattern is a rate, not a direction.

**The retry is now load-bearing.** It has absorbed all six, but a 546 whose
retry also fails loses that shard's day silently, and the opportunities job is
what makes B2's supply. Worth either raising the function's memory or
re-checking whatever the 11-10 fix did, before the retry misses one.

### The rest

No replies since 12-25 — three days. Push today: **B4 5, B2 13**, both far under
cap; B4 has **8 ready** and first-contacted nobody on 60 sent, which is the
follow-up schedule consuming its three boxes as usual.

Mailboxes unchanged at 21 of 52 across seven domains. Audit clean: 0 incomplete,
0 missing first name, 0 leaked `{{token}}`, 0 bad openers; B2's past-close count
holds at 7 with zero queued to a passed date. Desk **needs_human 14, drafted
51**, `failed` steady at **4** after four days of rising — it has stopped.
Accepts behind `--apply` still **ten**, oldest 53 days.

### Waiting on a person

1. **`daily_caps.B2` while B2 is paused.** 13 leads today, repeating every send
   day.
2. **Whether to pause the campaigns on `no_push_dates`.** 308 cold emails so
   far; **12-31 is Thursday**.
3. **The opportunities resource limit**, six days in ten, retry catching all of
   them so far.
4. **When B2 resumes**, and **whether the 2% gate should read per-cohort**.
5. **21 dead mailboxes across seven domains.**
6. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`, `cc3af17`).
7. **Deploy `outreach-assign`** (`8606fd8b`).
8. **Apply the signals index** (`20261201233000`).
9. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 53 days.

## 2026-12-29 — the API credit ran out on Christmas Eve and I missed it for six days

### The fit judge has been dead since 12-24

360 of 360 verdicts `unknown` on **every day from 12-24 to 12-29**, 331 of the
live ones carrying `judge HTTP 400: … "Your credit balance is too low to access
the Anthropic API"`. Zero fits and zero plausibles for six days.

**I missed it, and the reason is that I stopped running the check I wrote for
exactly this.** On 11-25, after missing the first credit outage for two days, I
recorded in this file: *"A function can fail with status 200: the fit judge
returns 200 while writing API errors into the signal payload, so job_health
based checks cannot see it. The fit-tally query is required."* I ran that query
nightly for a fortnight, stopped somewhere around 12-21, and reported "all jobs
2xx" on 12-24, 12-25 and 12-28 while the judge was returning nothing but errors
underneath it.

Six days against two the first time. The lesson was written down and the
practice lapsed, which is worse than not having noticed the trap at all — the
check exists, it works, and I simply left it out of the rounds once the
headline moved to mailboxes and bounce gates. **The fit tally goes back in,
every night, whatever else is happening.**

Damage is contained the same way as last time: of the 338 poisoned verdicts,
**331 are on unassigned companies** and the harvester rewrites those payloads,
so they clear and re-judge when credit returns; 7 sit on companies that already
have a final assignment and do not need a verdict. **B2-eligible supply is down
to 36.**

### The audit guard flipped: 20 B2 leads are queued to name a closed solicitation

| date | queued to a passed date | leads past close |
|---|---|---|
| 12-17 | 0 | 2 |
| 12-18 | 0 | 4 |
| 12-21 → 12-28 | 0 | 7 |
| **12-29** | **20** | **29** |

For twelve days the guard held at zero while the second number crept up, and I
wrote on 12-18 that if it kept growing it would mean the queue was outrunning
its window. It has: all 20 are queued for a step stating *"Custodial Services
for IA058 … closes Dec 28"* and similar — solicitations that closed yesterday.

**B2 is paused (status 2, verified tonight), and that is the only reason none of
this has gone out.** If B2 resumes as it stands, those 20 send copy naming a
closed solicitation. So clearing or re-rendering them is now a **precondition on
resuming B2**, not a separate task.

### Both B queues emptied

B2 **0 ready**, B4 **0** before tonight's hand run, which wrote **46** (all B4).
Push created a single B4 lead this morning. B4 has 113 award signals available;
B2 has the 36 above and cannot grow them until the credit returns.

Yesterday's cap concern resolved itself in the least satisfying way: push put
nothing into the paused campaign today because there was nothing left to put.

### The rest

`metrics` **504'd** — first since 12-02, and expected: the budget fix has been
sitting undeployed since 11-26.

Overall bounce **181 / 8,982 = 2.02%**, unchanged for a fifth day. A1 1.03%, A2
2.17%, A4 2.29%, A5 1.73%, **B4 2.20%**, **B2 2.87% (paused)**. B4
first-contacted 12 today. No cron-level failures and no resource limit today,
breaking the run of six in ten days.

No replies since 12-25 — four days. Desk **needs_human 14, drafted 51**,
`failed` **5**. Accepts behind `--apply` still **ten**, oldest 54 days. Audit
otherwise clean: 0 incomplete, 0 missing first name, 0 leaked `{{token}}`, 0 bad
openers.

### Waiting on a person

1. **Top up the Anthropic API credit.** Six days dead; B2's supply engine
   cannot refill without it.
2. **Before B2 resumes:** 20 of its leads are queued to name a closed
   solicitation. The pause is containing them.
3. **Whether to pause the campaigns on `no_push_dates`** — **12-31 is Thursday**,
   308 cold emails so far.
4. **Whether the 2% gate should read per-cohort rather than lifetime.**
5. **21 dead mailboxes across seven domains.**
6. **Deploy `outreach-metrics`** (`5908b2e7`, `5f5e0bf`, `b50f487`, `cc3af17`)
   — it 504'd again tonight.
7. **Deploy `outreach-assign`** (`8606fd8b`).
8. **Apply the signals index** (`20261201233000`).
9. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 54 days.

## 2026-12-30 — assign could not see 52 of B4's 75 live signals

Ran the fit tally first, as promised on 12-29. The credit is still out: 9 runs,
**360/360 `unknown`**, `HTTP 400: "Your credit balance is too low"`. Day seven.

### The thing worth finding: a 20,000-row ceiling eating supply

`outreach-assign` paged its signal loader `for (let page = 0; page < 20;
page++)` — 20,000 rows — written when the live table held a few thousand. The
table now holds **23,257 rows with status new/approved**, so every run silently
dropped 3,257 of them.

`id` is a **UUID**, so ordering by it is effectively random. The dropped rows
were not the oldest or the newest but a random 14% of all supply, and the cost
landed where it hurt: **52 of B4's 75 live `competitor_award` signals fell past
the cut.** Assign saw 23, wrote **1** assignment, and the B4 queue emptied to 0
while the awards job kept writing hits. Nothing said so, because
`signals_loaded: 20000` reads like a fact rather than a truncation.

This is the recurring shape, and this file's third instance of it: a constant
that was right at one size and silently wrong at the next. The PostgREST
1,000-row cap documented *directly above it in the same function* is the same
bug. Being in the room with the lesson is not the same as applying it.

Fixed in `9b8725e`: the ceiling is a named constant far above the universe (200
pages against 24 of live signals), and reaching it now sets `signals_truncated`
on **every path that reports `signals_loaded`**, preview included. A loader that
truncates must never again do it quietly.
`assign-signal-loader.test.mjs` holds both rules; verified to fail on the old
code and pass on the new. **Undeployed — the deploy was refused again, a fifth
time.** Until it lands, B4 pushes from 23 visible signals instead of 75.

### The audit was 99% noise and nobody had noticed

`verify-live-leads` reported **2,085 problems**, 1,421 of them "ALL-CAPS name"
on B4 and 641 on B2. It checks `firstName + companyName` for every campaign.
Read the actual sequence copy: **`{{companyName}}` appears in A1's copy and
nowhere else** — not A2, A4, A5, B4 or B2. The push writes SAM.gov's raw
ALL-CAPS name into a field those campaigns never interpolate, so **2,062 of
2,085 "defects" were over text no reader will ever see.** A5's two "known and
unfixable" shouts are the same artifact.

That is this file's 10-23 lesson one check along — an audit that cries FAIL
every morning teaches everyone to scroll past it — and 2,062 lines of noise is
exactly how the 21 real stale-step leads underneath them get missed.

The inverse was true at the same time: A4 sends `{{competitor_name}}`, B4
embeds the competitor name inside `{{opener}}`, and **none of it was checked**.
The check guarded the field nobody reads and left the read ones unguarded.

`d8b0155` derives the checked set from the campaign's own copy, so it cannot
drift. **The first pass of that fix made things worse** — it included the
agency shorts and the audit went from 2,085 problems to 2,775, because "DOT",
"USDA", "DOI" and "DHS" are not shouting, they are those agencies' names. A
field that is *supposed* to be an acronym can never fail a shouting check.
Caught by running it, not by reading it. **Write that down: a fix to a noisy
check has to be measured against the noise, not reasoned about.**

The audit now reports **21 problems — all of them the one real defect.**

### Ninth autoresponder shape

> "I'm currently out of office and will return January 4, 2027. For urgent
> matters, please contact Genji Jacobs at …"

Only its `Automatic reply:` subject caught it. On the body alone `AUTO_BODY`
read it as a **human reply**: "away from the office" has been in the list since
the second shape, "out of office" never was. `436cd2a` adds it, requiring the
return-or-span clause so it cannot eat "I'm out of the office this week but
happy to talk" — a person saying yes. 37 cases, both controls holding.

### State

Bounce **182 / 9,024 = 2.02%**, unchanged a sixth day. A1 1.03%, A2 2.17%, A4
2.29%, A5 1.73%, **B4 2.20%**, **B2 2.87% (paused, verified status 2)**.

**A2 has gone to `completed`.** With A4 already completed and A5 retired at cap
0, **B4 and A1 are the only campaigns that can still send** — and A1 has
contacted nobody new since before 12-20. B4 contacted 42 today. The whole
programme now rests on B4: **3 of its 12 mailboxes up, queue 0, and 52 of its 75
signals invisible until the deploy lands.**

All 335 `job_health` rows 2xx, no guarded retry fired, and **877 cron runs, all
succeeded** — no startup timeouts, and no `WORKER_RESOURCE_LIMIT` for a second
day. `metrics` returned **200 ok**, its first clean run in days.
`queue_bid_alerts` (jobid 77) shows nothing since 12-14 because **it was
replaced**, not revived: `prepare-bid-alerts` (95) and `queue-bid-alerts` (96)
both ran clean today. Not a fault; closing that item.

Push as a set: **B4 47** against cap 75, every other angle 0 against caps it has
no supply for. Read today's B4 openers — competitor title-cased, real company,
reader's NAICS and state matched on all sampled, 0 over 200 characters, 0 links.
The 13 B2 leads pushed 12-28 carry all seven `REQUIRED_BLINE` fields and close
2027-01-13, not a passed date.

No human replies since 12-25 — five days. Desk **needs_human 14, drafted 51**,
`failed` **5**, unchanged. Accepts behind `--apply` still **ten**, oldest 55
days.

### Waiting on a person

1. **Deploy `outreach-assign`** (`9b8725e`, `8606fd8b`) — this is now the one
   that costs sends every morning: 52 of B4's 75 signals, on the only campaign
   still feeding the funnel. Refused five times.
2. **Top up the Anthropic API credit.** Seven days dead; B2 cannot refill.
3. **Before B2 resumes:** **21** of its leads are queued to name a solicitation
   that closed 12-28. The pause is containing them.
4. **Whether to pause campaigns on `no_push_dates`** — **12-31 is tomorrow**,
   and it is in the list. 308 cold first-touches on holidays so far.
5. **Whether the 2% gate should read per-cohort rather than lifetime.**
6. **21 dead mailboxes across seven domains**; B4 is at 3 of 12.
7. **Deploy `outreach-metrics`** (`436cd2a` and the four before it).
8. **Apply the signals index** (`20261201233000`) — the table is 34,999 rows now.
9. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 55 days.

## 2026-12-31 — the holiday skip stops push, not the sending

Fit tally first: **day eight**, 9 runs, 360/360 `unknown`, same credit error.

Push did exactly the right thing: all three runs returned
`{"pushed":0,"note":"holiday (no_push_dates)"}` and created no leads. **B4 still
first-contacted 61 people on New Year's Eve.** Instantly's own step-1 queue
fires for leads pushed on earlier days, so the `no_push_dates` guard stops the
pipeline from *adding* holiday sends and does nothing about the ones already
queued. That is the measured answer to the open question: the guard cannot do
this job, and **pausing the campaign is the only thing that would**. Holiday
cold first-touches now **369** — 224 on 11-26/27, 18 on 12-24, 66 on 12-25, 61
tonight.

`signals_loaded: 20000, signals_truncated: null` in tonight's assign run — the
null is the proof the fix is still undeployed, since the deployed build has no
such field. B4's live award supply is **24 visible, 51 hidden**, queue 0, wrote
0. Live signals 23,273.

Bounce **182 / 9,085 = 2.00%**, sitting exactly on the gate: unchanged
numerator, denominator grown by B4's 61. A1 1.03%, A2 2.17%, A4 2.29%, A5
1.73%, **B4 2.11%**, **B2 2.87% (paused)**.

The audit's scoping fix is holding: **0** ALL-CAPS across all six campaigns, 0
incomplete, 0 missing names, 0 leaked tokens, 0 bad openers. The one real
finding is the only thing it reports, and it is **growing: 24 B2 leads queued to
state a passed date, of 35 now past close** (21 of 30 yesterday). The pause
contains them; the pool does not stop filling.

All jobs 2xx, no retries, **875 cron runs all succeeded**. One new autoresponder
("Our office is closed between the Holidays … returning tothe office on January
4th") — caught on both subject and body, no new shape. **No human replies for
six days.** Desk 295 emails, `needs_human` **14**, `drafted` **51**, `failed`
**5**, unchanged; the new autoresponders landed in `no_action`. Mailboxes
unchanged at 21 of 52 down.

### Waiting on a person — unchanged, and reordered by what it costs

1. **Deploy `outreach-assign`** (`9b8725e`, `8606fd8b`) — 51 of B4's 75 signals,
   on the only campaign still feeding the funnel. Refused six times.
2. **Top up the Anthropic API credit** — eight days.
3. **Whether to pause campaigns on `no_push_dates`.** Now answered on the
   mechanism, still a decision: only a pause stops it, and 369 have gone.
4. **Before B2 resumes: 24** leads queued to name a solicitation that closed
   12-28.
5. **Whether the 2% gate should read per-cohort rather than lifetime** — the
   overall number is on the gate exactly.
6. **21 dead mailboxes**; B4 at 3 of 12.
7. **Deploy `outreach-metrics`** (`436cd2a` and the four before it).
8. **Apply the signals index** (`20261201233000`).
9. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 56 days.

## 2027-01-01 — the bounce gate "improved" because we emailed on a holiday

Fit tally first: **day nine**, 9 runs, 360/360 `unknown`, same credit error.

Overall bounce **182 / 9,134 = 1.99%** — under the 2% gate for the first time.
**That is not an improvement and should not be read as one.** The numerator has
not moved since 12-30; every bit of the fall came from the denominator growing,
and what grew it was B4 first-contacting **49 people on New Year's Day** and 61
on New Year's Eve — the holiday sending flagged yesterday as the thing to stop.
The gate looks better because of the defect, which is the divide-on-different-
clocks trap wearing new clothes. Holiday cold first-touches now **418**.

Push did the right thing for the second day running: three runs, all
`{"pushed":0,"note":"holiday (no_push_dates)"}`.

**B4's queue is 2.** Assign wrote 2 today and `signals_loaded: 20000,
signals_truncated: null` again — the null still proving the fix is undeployed.
Supply is **33 visible, 51 hidden**. The push crons are weekday-only, so the next
push is Monday 01-04, and on today's rate B4 will push **single digits against a
cap of 75** while 51 of its signals sit on the far side of the ceiling.

Nothing else moved. All jobs 2xx, no retries, **875 cron runs all succeeded**.
**No received mail at all today, and no human reply for seven days** (since
12-25). Desk 295, `needs_human` **14**, `drafted` **51**, `failed` **5**.
Mailboxes 21 of 52 down. The audit's only finding is still its one real one, and
still climbing: **27 B2 leads queued to state a passed date, of 40 past close**
(24 of 35 yesterday, 21 of 30 the day before) — contained by the pause, filling
at about three a day.

### Waiting on a person — unchanged

1. **Deploy `outreach-assign`** (`9b8725e`, `8606fd8b`) — refused seven times.
   Monday's B4 push is the cost.
2. **Top up the Anthropic API credit** — nine days.
3. **Whether to pause campaigns on `no_push_dates`** — 418 sent, and it is now
   also distorting the bounce gate.
4. **Before B2 resumes: 27** leads queued to name a closed solicitation.
5. **Whether the 2% gate should read per-cohort rather than lifetime** — today is
   the argument for it.
6. **21 dead mailboxes**; B4 at 3 of 12.
7. **Deploy `outreach-metrics`** (`436cd2a` and the four before it).
8. **Apply the signals index** (`20261201233000`).
9. **Ten accepts** behind `sync-proposal-accepts.mjs --apply`, oldest 57 days.
