/**
 * Visible copy that differs by A/B variant, with no JavaScript and no flicker.
 *
 * Analytics.astro (section 9b) decides each visitor's variant in the head,
 * before first paint, and sets <html data-ab-<flag>="control|test">. The page
 * HTML always carries the CONTROL wording as real text, so search engines,
 * crawlers, no-CSS readers and anyone outside the test read control. The TEST
 * wording lives only in a data attribute; CSS in Analytics.astro hides the
 * control text and shows the attribute instead when <html> says "test".
 *
 * Render a Copy with AbText.astro. Anything that is not visible (meta
 * descriptions, JSON-LD, llms.txt) uses controlCopy(): control only.
 *
 * Running now: card-trial-7d (from 2026-12-22, new signups only). Control is
 * the free 14-day trial with no card; test adds a card to start, gets 7 days
 * of Solo free, then pays Solo's monthly price unless it cancels first (it
 * then stays on Free). When it ends, search for cardTrial( and AbText.
 */

export const CARD_TRIAL_FLAG = 'card-trial-7d';

/** One piece of copy per variant. */
export interface AbCopy {
  flag: string;
  control: string;
  test: string;
}

/** Copy that is the same for everyone (a string), or differs by variant. */
export type Copy = string | AbCopy;

/** Control and test wording for the card-trial-7d test. */
export const cardTrial = (control: string, test: string): AbCopy => ({ flag: CARD_TRIAL_FLAG, control, test });

/**
 * Copy with the same text in front in both variants. A swap that starts at an
 * element boundary (after </strong>, not after its space) keeps the control
 * text in one piece, so it lays out to the pixel as it did without the swap.
 */
export const prefixCopy = (prefix: string, c: Copy): Copy =>
  typeof c === 'string' ? prefix + c : { ...c, control: prefix + c.control, test: prefix + c.test };

/** The control wording: what the HTML, meta tags and JSON-LD carry. */
export const controlCopy = (c: Copy): string => (typeof c === 'string' ? c : c.control);

/** Spread on an element only the test group sees. Its text must come from AbText, never the HTML. */
export const testOnly = (flag: string = CARD_TRIAL_FLAG) => ({ 'data-ab-test-only': flag });

/** Spread on an element the test group does not see (a fine-print line that is not true for it). */
export const controlOnly = (flag: string = CARD_TRIAL_FLAG) => ({ 'data-ab-control-only': flag });
