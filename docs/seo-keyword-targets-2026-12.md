# Keyword targets, priority 1 (2026-12-04)

Source: `GovHub_Keyword_Targets.xlsx` (82 keywords, 44 pages, three priorities).
This covers priority 1: 30 keywords the sheet mapped to 14 pages. Each one was
checked against what the site already has, Search Console (Windsor, 90 days to
Dec 3), and the live top 10 (Ahrefs SERP overview, US) before anything was built.

## What was built or changed

| Sheet page | Decision | URL | Why |
|---|---|---|---|
| Government contracting software | New buyer guide | /solutions/government-contracting-software/ | 1,000/mo, KD 12. SERP is product homepages plus Gartner and listicles. Page explains the six tool categories and where GovHub fits. |
| Government CRM | Not built as its own page; folded into the guide above as "Do you need a CRM for government contracting?" | /solutions/government-contracting-software/ | "government crm" SERP is agency constituent CRMs (Salesforce, Granicus, OpenGov). GovHub has no CRM. "crm for government contractors" (150/mo) is answered honestly in the section. |
| Government proposal management software | New product page | /solutions/government-proposal-management-software/ | 150/mo + "government proposal software" 100/mo, where the homepage sat at position 14 with nothing built for it. |
| Government proposal writing | Expanded existing post (1,046 to about 2,000 words), new title | /blog/how-to-write-a-government-proposal/ | Already the site's pillar post. Added: what makes government writing different, techniques, state and local, writing services vs software table, FAQ. |
| Capability statement template | New template page with a free in-browser builder (PDF via print) and guide | /templates/capability-statement/ | 700/mo, and the parent topic "capability statement" is 6,000/mo at KD 2: the largest opportunity in the sheet. |
| Compliance matrix | Expanded existing post | /blog/what-is-a-compliance-matrix/ | SERP is definitional. The solutions page ranks 22 to 48 for matrix queries and keeps the tool intent; the post now carries the definition and an example table. |
| Proposal management | New guide | /blog/what-is-proposal-management/ | 350/mo, KD 1. Ranking pages are generic commercial; ours is about government bids. |
| Color team reviews | Expanded existing post | /blog/color-team-reviews-pink-red-gold/ | Post existed at 421 words; "pink team review checklist" already had impressions at position 62. |
| Capability matrix | Not built as its own page; an H2 in the capture guide | /blog/capture-management/ | Google reads "capability matrix" as an HR skills matrix. The GovCon meaning gets a section with an example. |
| Capture management | New guide | /blog/capture-management/ | 650/mo across four variants, KD 0 to 2. |
| Teaming agreement | New guide | /blog/teaming-agreement/ | 500/mo across variants. |
| LPTA | New guide; glossary entry links to it | /blog/what-is-lpta/ | 850/mo. The evaluation-criteria pillar already reached position 9 for "lpta" on a few impressions. |
| FPR | Not built as its own page; glossary entry added | /glossary/evaluation-criteria/#final-proposal-revision | "what does fpr mean" SERP is air filter ratings (MERV, MPR, FPR). |
| SOO | New guide (SOO vs SOW vs PWS) | /blog/statement-of-objectives-soo/ | "soo vs sow" has parent topic "sow vs pws", so the comparison carries more than the definition. |

Internal links: footer (Product and Company columns), the solutions registry
(hub grid), the templates index, a "Proposal and capture guides" block on the
glossary hub, the compliance matrix generator, and cross-links between posts.

## Watch before building priority 2

The peers ranking for these terms are DR 44 to 78; govhub.online is DR 5. Check
in Search Console 4 to 6 weeks after deploy (mid-January 2027):

- Impressions for each new URL, and the average position on its head term.
- Whether /blog/what-is-a-compliance-matrix/ starts taking "compliance matrix"
  from /solutions/compliance-matrix-generator/ (wanted) or the two split it.
- Whether the new proposal management software page takes "government
  proposal software" from the homepage or competes with it.
- Builder use on the capability statement page: `capability_statement_started`,
  `capability_statement_example_loaded`, `capability_statement_downloaded`.

## Notes for priority 2 and 3

- The NTE cluster (eight variants, 2,600/mo combined, KD 0) is the largest in
  priority 2 and fits one page.
- Direct vs indirect costs (1,000/mo) and time and materials (1,400/mo) have KD 5
  to 12: stronger competition than the glossary terms.
- "nsn lookup" (4,300/mo) is a tool query; a page without a working lookup
  will not rank. Only worth it if the DLA parts data (/bids/dla-parts/) can
  back a real lookup.
- Check each priority 2 and 3 term's SERP before writing: two of the priority 1
  terms (FPR, capability matrix) turned out to mean something else on Google.
