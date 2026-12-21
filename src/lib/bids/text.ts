// Text cleanup for public bid pages. No imports, so the selftest can load it
// with plain Node (scripts/bids.selftest.mjs).

// Kept upper case when an all-caps title is recased.
const ACRONYMS = new Set([
  'ADA', 'AV', 'CCTV', 'DLA', 'DOD', 'DOT', 'EMS', 'EUCOM', 'FAA', 'GIS', 'HVAC', 'IDIQ', 'IFB', 'IT', 'LED', 'MATOC',
  'MRO', 'NASA', 'NAVSEA', 'NSN', 'OEM', 'PPE', 'RF', 'RFI', 'RFP', 'RFQ', 'SATOC', 'UPS', 'US', 'USA', 'VA', 'VAMC',
]);

// Lower case inside a recased title ("Department of the Navy").
const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to']);

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Readable H1 from a source title. SAM.gov titles carry a product/service code
 * prefix ("53--BRACKET,MOUNTING") and are often all caps; the prefix goes, an
 * all-caps title is recased with known acronyms kept, and "A,B" gets its space.
 */
export function cleanTitle(raw: string): string {
  let t = raw.replace(/^[A-Z0-9]{1,4}--\s*/, '').replace(/,(?=\S)/g, ', ').replace(/\s+/g, ' ').trim();
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 6 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.8) {
    t = t
      .split(' ')
      .map((w, i) => {
        const bare = w.replace(/[^A-Za-z]/g, '');
        if (ACRONYMS.has(bare) || (bare.length <= 3 && !/[AEIOUY]/.test(bare))) return w;
        if (i > 0 && SMALL_WORDS.has(bare.toLowerCase())) return w.toLowerCase();
        return w.toLowerCase().replace(/(^|[-/(])([a-z])/g, (_, p, c) => p + c.toUpperCase());
      })
      .join(' ');
  }
  // School districts as USAC spells them ("Lubbock Isd").
  t = t.replace(/\b(Isd|Cisd|Usd|Ufsd|Csd)\b/g, (m) => m.toUpperCase());
  return t.replace(/[\s.,;:-]+$/, '') || raw.trim();
}

/**
 * The site's voice standard bans em dashes in visible copy (check-emdash.mjs
 * fails the build on one), and model-written summaries use them. Same rule as
 * strip_dashes() in scripts/content/generate_post.py.
 */
export function noEmDash(text: string): string;
export function noEmDash(text: string | null): string | null;
export function noEmDash(text: string | null): string | null {
  if (text === null) return null;
  return text.replace(/\s*\u2014\s*/g, ', ').replace(/\s*,\s*,/g, ',').replace(/ {2,}/g, ' ');
}

/**
 * Which /data/bid-refs/{n}.json file lists the bid pages whose slug ends in
 * `token` (the last hyphen-separated part, from the notice number). The 404
 * page computes the same number in the browser, so a copy of this function
 * sits in src/pages/404.astro: change both together (bids.selftest.mjs pins
 * the values).
 */
export const BID_REF_SHARDS = 128;
export function bidRefShard(token: string): number {
  let h = 0;
  for (let i = 0; i < token.length; i++) h = (h * 31 + token.charCodeAt(i)) % 1000003;
  return h % BID_REF_SHARDS;
}

// ── Near-duplicate bid text ('similar-summary' in src/lib/bids/load.ts) ──
// Numbers are masked: a form number, a district or a building number alone
// does not make two pages different to a search engine.
const maskedWords = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\d+/g, '#')
    .trim()
    .split(' ')
    .filter(Boolean);

/** What two bid pages are compared by: the summary's four-word phrases and the title's words. */
export interface TextPrint {
  phrases: Set<string>;
  titleWords: Set<string>;
}

export function textPrint(title: string, summary: string): TextPrint {
  const w = maskedWords(summary);
  const phrases = new Set<string>();
  for (let i = 0; i + 4 <= w.length; i++) phrases.add(w.slice(i, i + 4).join(' '));
  if (!phrases.size && w.length) phrases.add(w.join(' '));
  return { phrases, titleWords: new Set(maskedWords(title)) };
}

/** Share of the two sets they have in common (Jaccard), 0 to 1. */
export function overlap(a: Set<string>, b: Set<string>): number {
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  const either = a.size + b.size - both;
  return either ? both / either : 0;
}

/**
 * Whether two bids from one agency read as the same page: the same title
 * (numbers aside) and at least half the summary's phrases shared, or three
 * quarters of the phrases shared and a close title. Tuned on the live data of
 * 2026-12-17: it catches one hospital's Rural Health Care request summarized
 * again in other words, a dredging solicitation per reach, a lead-line
 * contract per Chicago district; it leaves apart Palm Beach County's plumbing
 * and HVAC prequalifications (phrases 0.56, titles 0.67) and two Navy repairs
 * of different parts (phrases 0.65, titles 0.40).
 */
export function nearDuplicate(a: TextPrint, b: TextPrint): boolean {
  const phrases = overlap(a.phrases, b.phrases);
  if (phrases < 0.5) return false;
  const title = overlap(a.titleWords, b.titleWords);
  return title === 1 || (phrases >= 0.75 && title >= 0.5);
}

// The source caps a description at 8,000 characters (opportunities.description).
const DESCRIPTION_CAP = 7990;

/**
 * The agency's description as paragraphs. SAM.gov amendment logs separate
 * entries with long runs of underscores; those become paragraph breaks. A
 * description under 80 characters ("See attached") or only a link says
 * nothing the page does not, and is left out. Email addresses and phone
 * numbers (a contracting officer's, usually) point to the official notice
 * instead, so the page does not hand them to scrapers.
 */
export function descriptionParagraphs(text: string | null | undefined): { description: string[] | null; descriptionCut: boolean } {
  const raw = (text ?? '').trim();
  if (raw.length < 80 || /^https?:\/\/\S+$/.test(raw)) return { description: null, descriptionCut: false };
  const paras = noEmDash(raw)
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '(email on the official notice)')
    .replace(/(?<![\w/-])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?:\s*(?:x|ext\.?)\s*\d+)?(?![\w/-])/gi, '(phone on the official notice)')
    .replace(/[_=*~-]{4,}/g, '\n\n')
    .split(/\n\s*\n|\r?\n(?=\s*(?:\d+[.)]|[A-Z][A-Z ]{3,}:|\d{1,2}\/\d{1,2}\/\d{2,4}:))/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 1);
  return paras.length ? { description: paras, descriptionCut: raw.length >= DESCRIPTION_CAP } : { description: null, descriptionCut: false };
}
