// The data guides: blog posts written as Astro pages (src/pages/blog/<slug>.astro)
// rather than Markdown, because their figures are counted from GovHub's live
// bid listings at build time (src/lib/bids/guides.ts). The blog index and
// /llms.txt list them next to the Markdown posts.
//
// `reviewed` is when the text was last written or checked: the post's
// dateModified and sitemap <lastmod>. The figures change with every build; that
// alone is not a new version of the page, so it does not move this date.

export interface DataGuide {
  slug: string;
  title: string;
  description: string;
  publishDate: string;
  reviewed: string;
}

export const DATA_GUIDES: DataGuide[] = [
  {
    slug: 'how-to-find-and-bid-on-government-contracts',
    title: 'How to Find and Bid on Government Contracts',
    description:
      'Where federal, state and local bids are posted, how long you get to respond and what to file, with live counts from the bids GovHub reads every day.',
    publishDate: '2026-12-31',
    reviewed: '2026-12-31',
  },
  {
    slug: 'e-rate-for-vendors',
    title: 'E-Rate for Vendors: Finding and Answering Form 470s',
    description:
      'How E-Rate works for service providers: the Form 470, the 28-day wait, the 498 ID and Form 471, with live counts of open Form 470s by state.',
    publishDate: '2026-12-31',
    reviewed: '2026-12-31',
  },
];

export const dataGuide = (slug: string): DataGuide => {
  const g = DATA_GUIDES.find((x) => x.slug === slug);
  if (!g) throw new Error(`no data guide "${slug}"`);
  return g;
};
