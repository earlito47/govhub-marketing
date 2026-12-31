// "Before you bid" on a bid page: the Insights pages and guides that answer
// what a contractor asks next about this bid (who wins this work, how this
// notice type works), so searchers and crawlers have somewhere useful to go
// from a bid besides back to Google. Only pages that exist and are indexed.

import type { Bid } from './load';
import { INSIGHTS_NAICS_CODES, INSIGHTS_STATE_SLUGS } from './load';
import { hrefForTerm } from '../../data/glossary';

export interface RelatedLink {
  label: string;
  href: string;
  note: string;
}

const indexed = (files: Record<string, { noindex?: boolean }>) =>
  new Set(Object.entries(files).filter(([, p]) => !p.noindex).map(([path]) => path.split('/').pop()!.replace('.json', '')));
const AGENCY_PAGES = indexed(import.meta.glob<{ noindex?: boolean }>('../../data/insights/agency/*.json', { eager: true, import: 'default' }));
const SET_ASIDE_PAGES = indexed(import.meta.glob<{ noindex?: boolean }>('../../data/insights/setaside/*.json', { eager: true, import: 'default' }));

const SMALL = new Set(['of', 'the', 'and', 'for']);
const titleFromSlug = (slug: string) =>
  slug
    .split('-')
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' ');

/** "Dept of Defense / ..." or "Veterans Affairs, Department of / ..." -> "department-of-defense". */
function departmentSlug(agency: string | null): string | null {
  const top = (agency ?? '').split(/\s*\/\s*/)[0].toLowerCase().trim();
  if (!top) return null;
  return top
    .replace(/^(.*),\s*(department|dept) of( the)?$/, 'department of$3 $1')
    .replace(/\bdept\b/g, 'department')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const SET_ASIDES: [RegExp, string, string][] = [
  [/8\s*\(?a\)?/i, '8a', '8(a)'],
  [/hubzone/i, 'hubzone', 'HUBZone'],
  [/service.?disabled|sdvosb/i, 'sdvosb', 'SDVOSB'],
  [/women|wosb/i, 'wosb', 'WOSB'],
];

export function insightsFor(bid: Bid): RelatedLink[] {
  const out: RelatedLink[] = [];
  const naics = bid.federal ? bid.naics.find((n) => INSIGHTS_NAICS_CODES.has(n.code)) : undefined;
  if (naics) {
    out.push({
      label: `Who wins NAICS ${naics.code} contracts`,
      href: `/insights/naics/${naics.code}/`,
      note: `Federal spending, top agencies and top contractors for ${naics.title ?? `NAICS ${naics.code}`}.`,
    });
  }
  const dept = bid.federal ? departmentSlug(bid.agency) : null;
  if (dept && AGENCY_PAGES.has(dept)) {
    out.push({
      label: `${titleFromSlug(dept)} contract awards`,
      href: `/insights/agency/${dept}/`,
      note: 'What the department buys, from whom, and how much it spends a year.',
    });
  }
  const sa = bid.setAside ? SET_ASIDES.find(([re]) => re.test(bid.setAside!)) : undefined;
  if (sa && SET_ASIDE_PAGES.has(sa[1])) {
    out.push({ label: `${sa[2]} set-aside awards`, href: `/insights/set-aside/${sa[1]}/`, note: `How much federal work goes to ${sa[2]} firms, and which agencies set it aside.` });
  }
  if (bid.federal && bid.stateSlug && INSIGHTS_STATE_SLUGS.has(bid.stateSlug) && out.length < 3) {
    out.push({ label: `Federal contracts in ${bid.stateName}`, href: `/insights/state/${bid.stateSlug}/`, note: `Federal spending in ${bid.stateName} by agency, industry and contractor.` });
  }
  return out.slice(0, 3);
}

const text = (b: Bid) => `${b.noticeType ?? ''} ${b.rawTitle}`;

export function guidesFor(bid: Bid): RelatedLink[] {
  const out: RelatedLink[] = [];
  // E-Rate and Rural Health Care forms (USAC) have their own guide; every other
  // bid starts with the general one. Both are the data guides of 2026-12-31.
  if (/\bUSAC\b/.test(bid.sourceName)) {
    out.push({ label: 'E-Rate for vendors', href: '/blog/e-rate-for-vendors/', note: 'The Form 470, the 28-day wait, the 498 ID and Form 471, with live counts by state.' });
  } else {
    out.push({ label: 'How to find and bid on government contracts', href: '/blog/how-to-find-and-bid-on-government-contracts/', note: 'Where each kind of buyer posts, how long you get, and what to file.' });
  }
  const t = text(bid);
  const ae = bid.naics.some((n) => /^5413[1-7]/.test(n.code)) || bid.documents.some((d) => /sf\s*-?330/i.test(`${d.name} ${d.tag ?? ''}`));
  if (/sources sought/i.test(t)) {
    out.push({ label: 'What a sources sought notice is', href: hrefForTerm('sources-sought'), note: 'Why agencies post them, and how a short reply can shape the solicitation.' });
  } else if (/presolicitation|pre-solicitation/i.test(t)) {
    out.push({ label: 'Federal solicitation types', href: '/glossary/solicitation-types/', note: 'From sources sought and presolicitation to the RFP or RFQ that follows.' });
  } else if (/\brfi\b|request for information/i.test(t)) {
    out.push({ label: 'What an RFI is', href: hrefForTerm('rfi'), note: 'What a request for information asks, and what to send back.' });
  } else if (/\brfq\b|request for quot/i.test(t)) {
    out.push({ label: 'What an RFQ is', href: hrefForTerm('rfq'), note: 'How a request for quotation differs from an RFP, and how quotes are judged.' });
  }
  if (ae) {
    out.push({ label: 'How to fill out an SF330', href: '/blog/how-to-fill-out-sf330/', note: 'The architect-engineer qualifications form, part by part.' });
  }
  if (bid.federal) {
    if (/solicitation/i.test(bid.noticeType ?? '') && !/pre-?solicitation/i.test(bid.noticeType ?? '')) {
      out.push({ label: 'How to read Sections L and M', href: '/blog/read-federal-rfp-section-l-m/', note: 'Where a federal solicitation says what to submit and how it will be scored.' });
    }
    out.push({ label: 'How to respond to a government RFP', href: '/blog/how-to-respond-to-a-government-rfp/', note: 'From solicitation intake and a compliance matrix to submission.' });
  } else {
    out.push({ label: 'The bid/no-bid decision', href: '/blog/bid-no-bid-decision/', note: 'Questions to answer before you spend time on a response.' });
    out.push({ label: 'SLED contracts explained', href: '/blog/sled-contracts/', note: 'How state, local and education bidding works, and where to find bids.' });
  }
  if (bid.setAside && /service.?disabled|sdvosb/i.test(bid.setAside)) {
    out.push({ label: 'SDVOSB eligibility and certification', href: '/blog/sdvosb/', note: 'Who qualifies for service-disabled veteran-owned set-asides.' });
  }
  return out.slice(0, 3);
}
