---
title: "Wrap Rate: Formula, Example and How to Calculate It"
description: "A wrap rate turns direct labor cost into a fully burdened rate. See the wrap rate formula, a step-by-step calculation, a worked example and what drives it."
publishDate: 2026-12-04
updatedDate: 2026-12-04
author: GovHub team
pillarSlug: how-to-respond-to-a-government-rfp
cover: "/brand/illustrations/illo-review-together.svg"
coverAlt: "Two colleagues reviewing pricing figures together"
draft: false
---

A **wrap rate** is the multiplier that turns a direct labor rate into a fully burdened rate. Multiply an employee's hourly wage by your wrap rate and you get what that hour really costs, or what you need to charge for it, once fringe, overhead, G&A and usually fee are added. If an analyst earns $50 an hour and your wrap rate is 1.85, you need to bill about $92.66 for each hour.

"Wrap rate" is an industry term, not a FAR-defined one. The Federal Acquisition Regulation does not use it. The closest it comes is [FAR 16.601](https://www.acquisition.gov/far/16.601), which says the fixed hourly rates in a time-and-materials contract "include wages, overhead, general and administrative expenses, and profit." That bundle is what a wrap rate measures.

## What is a wrap rate?

A wrap rate wraps your indirect costs, and usually your profit, around each dollar of direct labor. It is built from rates you already calculate:

- **Fringe:** payroll taxes, insurance, paid leave, retirement
- **Overhead:** facilities, equipment and supervision that support the people doing contract work
- **G&A:** running the company: executives, finance, contracts, HR, proposals
- **Fee or profit:** what you add on top of cost

For what goes into each pool and how each rate is computed, start with [direct vs indirect costs](/blog/direct-vs-indirect-costs/).

People use the term two ways. A **cost wrap rate** stops at G&A and tells you what an hour of labor costs you. A **price wrap rate** includes fee and tells you what to charge. When someone quotes a wrap rate, ask which one they mean.

## How do you calculate a wrap rate?

The rates compound, because each one is applied to a base that already includes the earlier ones. A common order:

1. **Start with direct labor:** the employee's hourly wage, before benefits.
2. **Add fringe:** fringe rate times direct labor.
3. **Add overhead:** overhead rate times direct labor plus fringe (or times direct labor alone, if that is your overhead base).
4. **Add G&A:** G&A rate times everything so far. On a total cost input base, G&A applies to all costs; on a value-added base, it skips subcontracts and materials.
5. **Add fee:** fee rate times total cost.
6. **Divide** the fully burdened rate by the direct labor rate. That ratio is your wrap rate.

Firms' bases differ. Some fold fringe into overhead, some apply overhead to direct labor only, and some small firms use a single indirect rate. For G&A on CAS-covered contracts, the Cost Accounting Standards allow total cost input, value-added cost input or a single element such as direct labor ([48 CFR 9904.410-50](https://www.ecfr.gov/current/title-48/section-9904.410-50)). The math only works if you apply each rate to the base you used to compute it.

## Wrap rate example

A fictional 25-person IT services firm has these rates: fringe of 30 percent of direct labor, overhead of 20 percent of direct labor plus fringe, G&A of 10 percent of total cost input, and a planned fee of 8 percent. Here is one hour of an analyst paid $50:

| Step | Calculation | Running total |
|---|---|---|
| Direct labor | | $50.00 |
| Fringe | 30% of $50.00 = $15.00 | $65.00 |
| Overhead | 20% of $65.00 = $13.00 | $78.00 |
| G&A | 10% of $78.00 = $7.80 | $85.80 |
| Fee | 8% of $85.80 = $6.86 | $92.66 |

- **Cost wrap rate:** $85.80 ÷ $50.00 = **1.716**
- **Price wrap rate:** $92.66 ÷ $50.00 = **1.853**

**Watch the adding mistake.** Adding the percentages (30 + 20 + 10 + 8 = 68 percent) gives a multiplier of 1.68 and a rate of $84.00, about $8.66 an hour short. On a 10,000-hour contract, that is roughly $86,600 you never priced in.

**The G&A base changes the answer.** This firm's $400,000 G&A pool sits on $4,000,000 of total cost input, including $880,000 of subcontracts and materials. On a value-added base, those drop out, the pool spreads over $3,120,000, and the G&A rate rises to about 12.8 percent. Labor's cost wrap rate moves from 1.716 to 1.76 (about 1.90 with fee), while subcontracts and materials carry no G&A. The total G&A recovered is the same; the base shifts where it lands.

## What does a typical wrap rate look like?

We could not find a credible, sourced benchmark for typical wrap rates, so this guide does not quote one. What you can control are the drivers behind yours:

- **Benefits:** richer health plans and retirement matches raise fringe.
- **Where people work:** [FAR 31.203](https://www.acquisition.gov/far/31.203) notes that separate cost groupings may be needed for costs allocable to offsite locations, so staff at client sites may carry a lower on-site overhead rate.
- **Indirect staff and utilization:** every non-billable role, and every billable hour spent on internal work, adds to the pools and shrinks the base.
- **Subcontract mix and G&A base:** as the example shows, these move G&A between labor and pass-through costs.
- **Fee:** the one input you set directly on each bid.

To see where the market prices, GSA's [CALC+ ceiling rates tool](https://buy.gsa.gov/pricing/qr/mas) lets anyone search awarded hourly labor rates on Multiple Award Schedule contracts without logging in. Those are hourly prices, so they show where competitors land, not how their wrap rates are built.

## Wrap rate vs multiplier vs billing rate

| Term | What it usually means | Watch for |
|---|---|---|
| Wrap rate | Multiplier from direct labor to a fully burdened cost or price | Whether fee is included |
| Multiplier | Often the same idea under another name | What is included: some stop at cost, some include fee |
| Billing rate (commercial sense) | The hourly rate you charge a client: direct labor times wrap rate | Also called a fully burdened or loaded rate |
| Billing rates (FAR sense) | Provisional indirect cost rates used for interim billing on cost-reimbursement contracts | Percentages, not hourly prices; adjusted once final rates are settled |

The last row trips people up. Under [FAR 42.704](https://www.acquisition.gov/far/42.704), billing rates are provisional indirect rates the contracting officer or auditor sets so you can bill indirect costs during the year. They are not labor rates.

## How do wrap rates show up in T&M labor rates?

On a [time-and-materials contract](/blog/time-and-materials-contract/), you propose a fixed hourly rate for each labor category, covering wages, overhead, G&A and profit. In practice, each labor category rate is a direct labor rate times your price wrap rate.

- **Use realistic direct labor rates.** Base each category on what the people you will actually staff earn, not your lowest-paid employee.
- **Expect rates to stay fixed.** Once awarded, you bill hours times the contract rate. If your fringe or overhead rises during performance, your margin shrinks. Build escalation into option-year rates where the solicitation allows it.
- **Mind the ceiling.** A T&M contract must include a ceiling price that the contractor exceeds at its own risk (FAR 16.601).

## How do wrap rates affect competitive pricing?

- **Price-driven awards:** under [lowest price technically acceptable](/blog/what-is-lpta/) evaluation, acceptable proposals compete on price alone, so your wrap rate can decide the award.
- **Cost-reimbursement contracts:** a low rate does not automatically help. Agencies must perform cost realism analysis "to determine the probable cost of performance for each offeror," and that probable cost, which may differ from what you proposed, is what they use to evaluate best value ([FAR 15.404-1(d)(2)](https://www.acquisition.gov/far/15.404-1)). Rates that look unrealistically low can be adjusted upward.
- **Fixed-price contracts:** cost realism is used only in limited cases, and offered prices are not adjusted as a result of it. A price below your real costs is a loss you absorb.

Agencies using the Revolutionary FAR Overhaul's [Part 15 deviation text](https://www.acquisition.gov/far-overhaul/far-part-deviation-guide/far-overhaul-part-15) place cost realism at 15.404-3, with the same rule for cost-reimbursement contracts.

Legitimate ways to lower a wrap rate: cut indirect costs you do not need, spread fixed costs over more billable hours, use an on-site rate where it fits, and take less fee where price decides. Changing your allocation bases or pools is an accounting practice change, not a pricing tactic: talk to your accountant first, and apply it to all your work.

Before you build rates, confirm what the solicitation wants. GovHub's [RFP shredding](/solutions/rfp-shredding/) pulls the pricing instructions and labor category requirements out of the RFP, so your rate build matches what evaluators will check. And the [bid inbox](/solutions/government-contract-search/) matches federal, state and local bids to your NAICS codes, states and set-asides, so you spend pricing time on work you fit.

## Wrap rate formula

```
Wrap rate = (1 + fringe rate) x (1 + overhead rate) x (1 + G&A rate) x (1 + fee rate)

Fully burdened hourly rate = direct labor rate x wrap rate

Wrap rate = fully burdened hourly rate / direct labor rate
```

Leave out the fee term for a cost wrap rate. The first formula assumes each rate is applied to a base that includes the earlier ones. If your overhead base is direct labor only, replace the first two terms with (1 + fringe rate + overhead rate).

**Build your own wrap rate calculator.** In a spreadsheet, enter direct labor in B1, then fringe, overhead, G&A and fee rates in B2 to B5 as decimals (30 percent is 0.30). Then:

- Wrap rate: `=(1+B2)*(1+B3)*(1+B4)*(1+B5)`
- Fully burdened rate: `=B1*(1+B2)*(1+B3)*(1+B4)*(1+B5)`

With the example inputs (50, 0.30, 0.20, 0.10 and 0.08), you get 1.853 and $92.66.

## FAQ

### Is a wrap rate the same as an indirect rate?

No. An indirect rate is one pool divided by its base, such as 20 percent overhead. A wrap rate combines all your indirect rates, and often fee, into one multiplier on direct labor.

### Does a wrap rate include profit?

It depends on who is talking. A cost wrap rate excludes fee; a price wrap rate includes it. Say which one you mean in any pricing discussion.

### What is a good wrap rate?

One that recovers all your costs and still wins. Compare it against your own history and against where competitors' hourly prices land, rather than a number from a forum thread.

### How often should you update your wrap rate?

At least once a year when you set your budget, and whenever something big changes: a large contract starts or ends, you move offices or your benefits change.

---

A wrap rate tells you what to charge per hour. On T&M and many other contracts, the total you can charge is capped too. Read [what NTE (not to exceed) means](/blog/nte-not-to-exceed/) next.
