// Solutions registry — single source of truth for the /solutions hub, the Nav
// and Footer product menus, the homepage solutions grid, and cross-links between
// feature pages and blog spokes. Detail pages keep their own long-form body copy
// but import their entry here for consistent name/title/description/breadcrumbs.
//
// `title`/`description` are SEO copy (ported from the product app's seo.ts where a
// matching route existed). `wave` maps to the keyword-research build order.

export interface Solution {
  slug: string;
  name: string; // nav / card label
  title: string; // <title> / H1 source
  description: string; // meta description
  primaryKeyword: string; // from GovHub_Keyword_Research.xlsx
  summary: string; // hub-card blurb
  wave: 1 | 2 | 3;
  featured?: boolean; // surfaced on the homepage grid
  relatedSlugs?: string[]; // sibling solution slugs
  relatedPosts?: string[]; // blog spoke slugs (bidirectional linking)
  icon?: string; // Gold Country brand icon (public/brand/icons/icon-<name>.svg)
  /**
   * When the page or this entry last changed (ISO date): the page's
   * dateModified and sitemap <lastmod>. Change it whenever you change either.
   */
  reviewed: string;
}

export const solutions: Solution[] = [
  {
    // First on purpose: finding the bid is step one of the lifecycle the
    // homepage walks through, and it is the newest capability (2026-10).
    // "government contract search" is 210/mo at KD 44 (Semrush US, 2026-10-31);
    // "government bid search" is near zero.
    slug: 'government-contract-search',
    reviewed: '2026-10-31',
    name: 'Government contract search',
    title: 'Government Contract Search: Find & Match Bids | GovHub',
    description:
      'Find federal, state and local bids matched to your NAICS codes, states and set-asides, each with a plain-English summary. Then GovHub writes the response.',
    primaryKeyword: 'government contract search',
    summary:
      'Federal, state and local bids in one inbox, matched to your NAICS codes, states and set-asides, each with a plain-English summary and its deadline.',
    wave: 1,
    featured: true,
    relatedSlugs: ['rfp-shredding', 'ai-proposal-generator', 'form-autofiller'],
    relatedPosts: [],
    icon: 'lantern',
  },
  {
    slug: 'compliance-matrix-generator',
    reviewed: '2026-12-04',
    name: 'Compliance matrix generator',
    title: 'Free RFP Compliance Matrix Generator',
    description:
      'Turn any government RFP into a Section L/M compliance matrix in seconds. Free and browser-based, paste your solicitation, export the matrix. No login.',
    primaryKeyword: 'RFP compliance matrix generator',
    summary:
      'Paste an RFP and get a structured compliance matrix, requirement, section, L/M category, you can export to CSV. Free and runs entirely in your browser.',
    wave: 1,
    featured: true,
    relatedSlugs: ['rfp-shredding', 'ai-proposal-generator'],
    relatedPosts: ['what-is-a-compliance-matrix', 'what-are-section-l-and-m'],
    icon: 'pan',
  },
  {
    slug: 'rfp-shredding',
    reviewed: '2026-07-28',
    name: 'RFP shredding',
    title: 'RFP Shredding Software for Government Proposals',
    description:
      "GovHub 'shreds' government solicitations, extracting every requirement, instruction, and evaluation factor into a structured compliance matrix.",
    primaryKeyword: 'RFP shredding software',
    summary:
      'Automatically break a solicitation down into every "shall," instruction, and evaluation factor, the first step to a compliant response.',
    wave: 1,
    featured: true,
    relatedSlugs: ['compliance-matrix-generator', 'ai-proposal-generator'],
    relatedPosts: ['what-is-rfp-shredding', 'what-are-section-l-and-m'],
    icon: 'pickaxe',
  },
  {
    slug: 'ai-proposal-generator',
    reviewed: '2026-07-21',
    name: 'AI proposal generator',
    title: 'AI Proposal Generator for Govt Contracts',
    description:
      "Draft compliant, RFP-tailored government proposal content in minutes with GovHub's AI proposal generator, Section L/M, FAR/DFARS, and Section 508 aware.",
    primaryKeyword: 'AI proposal writer for government contracts',
    summary:
      'Drafts full narrative sections (technical approach, management approach, past performance) against your solicitation and knowledge base.',
    wave: 2,
    featured: true,
    relatedSlugs: ['proposal-sections', 'technical-writer-review'],
    relatedPosts: ['how-to-write-a-government-proposal', 'what-are-section-l-and-m'],
    icon: 'cart',
  },
  {
    slug: 'form-autofiller',
    reviewed: '2026-07-21',
    name: 'Form autofiller',
    title: 'Government Form Autofiller (SF330, L-Forms)',
    description:
      "Auto-fill SF330s, L-forms, and federal compliance attachments straight from your company profile with GovHub's form autofiller. End manual data entry.",
    primaryKeyword: 'government form autofill',
    summary:
      'Reps & certs, SF-33, SF-1449, and SF330 autofilled from one shared company profile, no more retyping the same data on every response.',
    wave: 2,
    featured: true,
    relatedSlugs: ['sf330', 'ai-proposal-generator'],
    relatedPosts: ['how-to-fill-out-sf330'],
    icon: 'checklist',
  },
  {
    slug: 'sf330',
    reviewed: '2026-09-17',
    name: 'SF330 form',
    // Title and primary keyword follow the search, not the product. "sf330",
    // "sf330 form", "sf 330", "form sf330" and "sf330 forms" are the whole
    // query cluster this page ranks top-5 for; "sf330 software" is nobody's
    // search. See the note in src/pages/solutions/sf330.astro.
    title: 'SF330 Form: Download the Official PDF (Rev. 7/2021)',
    description:
      'Download the current SF330 architect-engineer qualifications form, a 14-page GSA PDF, plus what belongs in Part I, Part II, and Section E resumes.',
    primaryKeyword: 'SF330 form',
    summary:
      'A dedicated workflow for the SF330 A-E qualifications form, Parts I and II populated from your profile, resumes, and project data.',
    wave: 2,
    relatedSlugs: ['form-autofiller'],
    relatedPosts: ['how-to-fill-out-sf330'],
    icon: 'doc-search',
  },
  {
    slug: 'technical-writer-review',
    reviewed: '2026-07-21',
    name: 'Technical writer review',
    title: 'AI Technical Writer & Compliance Review',
    description:
      "GovHub's AI technical writing review checks government proposals for compliance drift, evaluation-criteria alignment, and clarity before you submit.",
    primaryKeyword: 'federal technical writing software',
    summary:
      'Reviews every section for compliance drift, Section M alignment, page-limit adherence, and clarity, the pass a senior reviewer would make.',
    wave: 3,
    relatedSlugs: ['ai-proposal-generator', 'proposal-sections'],
    relatedPosts: ['color-team-reviews-pink-red-gold', 'why-proposals-get-rejected'],
    icon: 'pen',
  },
  {
    slug: 'template-generator',
    reviewed: '2026-07-21',
    name: 'Template generator',
    title: 'Proposal Template Design Generator',
    description:
      'Apply agency-ready, compliant proposal templates instantly, correct formatting, section numbering, and page budgets without a designer.',
    primaryKeyword: 'government proposal template software',
    summary:
      'Compliant formatting, section numbering, and page-limit budgets applied automatically, turn a draft into a submission-ready document.',
    wave: 3,
    relatedSlugs: ['ai-proposal-generator'],
    relatedPosts: [],
    icon: 'library',
  },
  {
    slug: 'proposal-sections',
    reviewed: '2026-07-21',
    name: 'Proposal section generators',
    title: 'Proposal Section Generators for Government RFPs',
    description:
      "Generate executive summaries, technical and management approach, and staffing narratives tailored to your RFP's evaluation criteria with GovHub.",
    primaryKeyword: 'proposal executive summary generator',
    summary:
      'Section-by-section generators, executive summary, technical approach, management approach, staffing, each written to the evaluation factors.',
    wave: 3,
    relatedSlugs: ['ai-proposal-generator', 'technical-writer-review'],
    relatedPosts: ['how-to-write-a-government-proposal'],
    icon: 'workflow',
  },
  {
    // Buyer pages from GovHub_Keyword_Targets.xlsx (priority 1, 2026-12-04).
    // "government proposal management software" is 150/mo at KD 14 and
    // "government proposal software" 100/mo at KD 4, where the homepage sat at
    // position 14 in Search Console (90 days to Dec 3) with nothing built for it.
    slug: 'government-proposal-management-software',
    reviewed: '2026-12-04',
    name: 'Proposal management software',
    title: 'Government Proposal Management Software | GovHub',
    description:
      'Proposal management software for government bids: shred the RFP, build the compliance matrix, draft from your past performance, review and submit.',
    primaryKeyword: 'government proposal management software',
    summary:
      'One workspace for the whole government proposal: requirements, compliance matrix, drafting from your own content, review against Section M and the forms.',
    wave: 1,
    relatedSlugs: ['ai-proposal-generator', 'compliance-matrix-generator', 'technical-writer-review'],
    relatedPosts: ['what-is-proposal-management', 'how-to-write-a-government-proposal'],
    icon: 'hub',
  },
  {
    // "government contracting software" 1,000/mo at KD 12, plus contractor,
    // contract and govcon software variants (Ahrefs US, 2026-12). A category
    // guide rather than a feature page: see the page's header comment.
    slug: 'government-contracting-software',
    reviewed: '2026-12-04',
    name: 'Government contracting software',
    title: "Government Contracting Software: A Buyer's Guide",
    description:
      'The six kinds of government contracting software (search, CRM, proposals, pricing, accounting, contract management), what you need first and where GovHub fits.',
    primaryKeyword: 'government contracting software',
    summary:
      'A buyer’s guide to GovCon software: the six categories, which ones you need at each stage, and how GovHub covers finding bids and writing proposals.',
    wave: 1,
    relatedSlugs: ['government-contract-search', 'government-proposal-management-software'],
    relatedPosts: ['capture-management', 'how-to-write-a-government-proposal'],
    icon: 'map',
  },
];

export const getSolution = (slug: string) => solutions.find((s) => s.slug === slug);
export const featuredSolutions = () => solutions.filter((s) => s.featured);
