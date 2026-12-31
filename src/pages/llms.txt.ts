// /llms.txt: a plain-text map of the site for AI assistants and answer engines
// (llmstxt.org). Built from the same data as the pages, so it lists every
// solution, comparison, guide, glossary topic and FAQ there is, and the bid
// directory with today's counts.
//
// It used to be a hand-written file in public/. By 2026-12-06 it described
// GovHub only as a proposal writer and never mentioned /bids/, the directory
// that brought in about three in four signups since November, nor any page
// added after September, while ChatGPT referrals fell from 22-25 a day
// (mid-November) to 5-12.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { DATA_GUIDES } from '../data/guides';
import { solutions } from '../data/solutions';
import { competitors } from '../data/competitors';
import { audiences } from '../data/audiences';
import { caseStudies } from '../data/case-studies';
import { faqPages } from '../data/faqPages';
import { pillars } from '../data/glossary';
import { ALERTS_PLAN, FREE_PLAN, PLANS, TRIAL_DAYS, formatUsd, opportunitiesADay, proposalsLabel } from '../data/pricing';
import { COMPANY } from '../data/legal';
import { CATEGORIES } from '../lib/bids/categories';
import { DLA_SEGMENT, FEDERAL_SEGMENT, getBidIndex, placeName } from '../lib/bids/load';

const SITE = 'https://www.govhub.online';
const n = (x: number) => x.toLocaleString('en-US');
const link = (label: string, path: string, note?: string) => `- [${label}](${SITE}${path})${note ? `: ${note}` : ''}`;

export const GET: APIRoute = async () => {
  const index = await getBidIndex();
  const posts = (await getCollection('blog', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime(),
  );

  const places = [...index.stateHubs]
    .filter(([slug]) => slug !== FEDERAL_SEGMENT)
    .sort((a, b) => placeName(a[0]).localeCompare(placeName(b[0])));
  const federal = index.stateHubs.get(FEDERAL_SEGMENT);
  const categories = CATEGORIES.filter((c) => index.categoryHubs.has(c.slug));
  const proposalPlans = PLANS.map((p) => `${p.name} ${formatUsd(p.monthlyUsd)}/month (${proposalsLabel(p)})`).join(', ');

  const lines = [
    '# GovHub',
    '',
    `> GovHub helps government contractors find bids and write the proposals that win them. A free directory lists ${n(index.openTotals.all)} open federal, state and local bids from ${n(index.sourceCount)} official sources, each with a plain-English summary, the agency and the deadline, updated twice a day. The proposal software drafts, reviews and formats RFP responses around Section L/M, FAR/DFARS clauses and Section 508. Built for solo consultants, small businesses (8(a), WOSB, SDVOSB, HUBZone) and system integrators.`,
    '',
    `GovHub is a product of ${COMPANY.legalName}, a private company. It is not a government agency or an official procurement site: every bid page links to the official notice.`,
    '',
    '## Find government bids',
    '',
    `Free to browse, no account needed. Bid pages at /bids/{state}/{bid}/ show the buying agency, due date, set-aside, NAICS code, a summary and a link to the official notice. Lists by state, by category, and by category within a state (/bids/{category}/{state}/) are sorted by deadline, soonest first.`,
    '',
    link('All open government bids', '/bids/', 'Browse by state or by category, with counts.'),
    ...(federal ? [link('Federal bids with no listed location', `/bids/${FEDERAL_SEGMENT}/`, `${n(federal.open.length)} open, from SAM.gov.`)] : []),
    ...(index.dlaParts.length ? [link('Defense Logistics Agency parts buys', `/bids/${DLA_SEGMENT}/`, `${n(index.dlaParts.length)} open spare-parts solicitations on one page, with NSNs.`)] : []),
    link('Newly posted bids (RSS)', '/bids/new.xml'),
    '',
    '### Bids by state',
    '',
    ...places.map(([slug, hub]) => link(`Government bids in ${placeName(slug)}`, hub.path, `${n(hub.open.length)} open`)),
    '',
    '### Bids by category',
    '',
    ...categories.map((c) => link(`${c.name} bids`, `/bids/${c.slug}/`, `${n(index.categoryHubs.get(c.slug)!.open.length)} open`)),
    '',
    '## Product',
    '',
    ...solutions.map((s) => link(s.name, `/solutions/${s.slug}/`, s.summary)),
    link('All solutions', '/solutions/'),
    '',
    '## Pricing',
    '',
    link(
      'Pricing',
      '/pricing/',
      `Every account starts with a ${TRIAL_DAYS}-day trial, then stays on the ${FREE_PLAN.name} plan (${opportunitiesADay(FREE_PLAN.opportunityViewsPerDay)} to open, ${FREE_PLAN.proposals} proposal) unless it upgrades. ${ALERTS_PLAN.name} is ${formatUsd(ALERTS_PLAN.monthlyUsd)}/month: ${ALERTS_PLAN.description} Proposal plans: ${proposalPlans}.`,
    ),
    '',
    '## Who it is for',
    '',
    ...audiences.map((a) => link(a.name, `/for/${a.slug}/`, a.headline)),
    '',
    '## Compare',
    '',
    'Side-by-side comparisons with dated, sourced facts about each product, and lists of alternatives with who each one suits.',
    '',
    ...competitors.flatMap((c) => [link(`GovHub vs ${c.name}`, `/vs/${c.slug}/`), link(`${c.name} alternatives`, `/alternatives/${c.slug}/`)]),
    '',
    '## Data (GovHub Insights)',
    '',
    'Free federal contract market data from USAspending.gov, refreshed weekly: spending by industry, agency, state, and set-aside program, plus contractor profiles and upcoming recompetes. Every figure is computed from public award data; see the methodology page for definitions and caveats.',
    '',
    link('Insights hub', '/insights/', 'Every dashboard: markets by NAICS code, agencies, states, set-asides, and top contractors.'),
    link('Methodology', '/insights/methodology/', 'How the numbers are computed, what obligations mean, and known reporting caveats.'),
    link('Top government contractors', '/insights/top-government-contractors/', 'The largest federal contractors by obligations this fiscal year.'),
    link('Expiring federal contracts (recompete watch)', '/insights/expiring-federal-contracts/', 'The largest contracts ending in the next 12 months, by incumbent, agency, and market.'),
    link('Federal spending by agency', '/insights/federal-spending-by-agency/', 'Which agencies obligate the most on contracts.'),
    link('Federal spending by state', '/insights/federal-spending-by-state/', 'Where federal contract dollars land, with a state-by-state map.'),
    link('Government contracts by NAICS', '/insights/government-contracts-by-naics/', 'The largest federal contract markets by industry code, linking each market dashboard.'),
    link('Fastest-growing federal markets', '/insights/fastest-growing-federal-markets/', 'Same-period year-over-year growth by industry.'),
    link('Top small-business contractors', '/insights/top-small-business-government-contractors/', 'The largest small-business federal contractors.'),
    link('Largest federal contracts', '/insights/largest-federal-contracts-fy2026/', 'The biggest contracts by total award value active this year.'),
    link('Weekly reports', '/insights/reports/', 'Dated weekly snapshots of newly reported contract activity (RSS available).'),
    '',
    'Vendor profiles live at /insights/vendor/{company}/ (top agencies, markets, largest awards, and expiring contracts per contractor); market dashboards at /insights/naics/{code}/, /insights/agency/{agency}/, /insights/state/{state}/, and /insights/set-aside/{program}/.',
    '',
    '## Guides',
    '',
    ...DATA_GUIDES.map((g) => link(g.title, `/blog/${g.slug}/`, g.description)),
    ...posts.map((p) => link(p.data.title, `/blog/${p.id}/`, p.data.description)),
    '',
    '## Glossary',
    '',
    link('Government contracting glossary', '/glossary/', 'Every term, grouped by topic, with links to the full guides.'),
    ...pillars.map((p) => link(p.h1, `/glossary/${p.slug}/`, p.metaDescription)),
    '',
    '## Questions',
    '',
    ...faqPages.map((f) => link(f.question, `/faq/${f.slug}/`, f.short)),
    link('All questions', '/faq/'),
    '',
    '## Templates',
    '',
    link('Capability statement template', '/templates/capability-statement/', 'Free builder: fill it in and download a one-page capability statement as a PDF.'),
    link('Government proposal templates', '/templates/'),
    '',
    '## Case studies',
    '',
    ...caseStudies.map((c) => link(c.title, `/case-studies/${c.slug}/`, c.outcome)),
    '',
    '## Company and trust',
    '',
    link('About GovHub', '/about/'),
    link('Security', '/security/'),
    link('Compliance', '/compliance/'),
    link('GovHub bots', '/bot/', 'What GovHubBot and GovHub-User fetch and how to control them.'),
    link('Contact', '/contact/'),
    '',
  ];

  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
