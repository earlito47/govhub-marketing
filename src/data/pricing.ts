// Canonical pricing — ported from the product app's single source of truth
// (strata-parse/src/lib/pricing.ts), with Stripe/env wiring removed. Drives the
// pricing page, the PricingTable component, and the SoftwareApplication
// AggregateOffer schema.
//
// Lineup decided 2026-12-04: Free (14-day trial, then free for good), Alerts
// ($49.99/mo, alerts and matches on 3 NAICS codes and 3 keywords), Solo 15 proposals a month, Pro and
// Team unlimited. PLANS holds the proposal plans; FREE_PLAN and ALERTS_PLAN sit
// beside them so "plans from $129" stays true of the proposal plans.

export type PlanId = 'solo' | 'pro' | 'team';

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  monthlyUsd: number;
  annualUsd: number; // ~2 months free vs monthly
  /** null = unlimited */
  proposalsPerMonth: number | null;
  features: string[];
  popular?: boolean;
}

/** The trial everyone outside the card-trial-7d test group gets: no card, then Free. */
export const TRIAL_DAYS = 14;

export const PLANS: Plan[] = [
  {
    id: 'solo',
    name: 'Solo',
    description: 'For independent consultants getting started.',
    monthlyUsd: 129,
    annualUsd: 1290,
    proposalsPerMonth: 15,
    features: [
      '15 proposals per month',
      'AI Intelligence Brief on every RFP',
      'Form autofill',
      'Email support',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'For teams responding to RFPs regularly.',
    monthlyUsd: 349,
    annualUsd: 3490,
    proposalsPerMonth: null,
    popular: true,
    features: [
      'Unlimited proposals',
      'Everything in Solo',
      'Custom templates & themes',
      'Compliance checking',
      'Priority support',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    description: 'For agencies and growing BD teams.',
    monthlyUsd: 699,
    annualUsd: 6990,
    proposalsPerMonth: null,
    features: [
      'Unlimited proposals',
      'Everything in Pro',
      'Several users on one account',
      'Dedicated success manager',
    ],
  },
];

/**
 * The card-trial-7d test (PostHog experiment from 2026-12-22, new signups
 * only, half of them): a card to start, CARD_TRIAL_DAYS of CARD_TRIAL_PLAN
 * free, then its monthly price, renewing, unless cancelled first; a cancelled
 * trial stays on Free. Pages show it to the test group only (src/lib/ab.ts);
 * the HTML keeps TRIAL_DAYS, the control offer.
 */
export const CARD_TRIAL_DAYS = 7;
export const CARD_TRIAL_PLAN = PLANS[0];

/** The plan everyone starts on, and keeps after the trial without paying. */
export const FREE_PLAN = {
  name: 'Free',
  // 1 since 2026-12-16 (3 before). The app's database setting
  // billing_gate_settings.free_daily_opens is the live value; keep in step.
  opportunityViewsPerDay: 1,
  proposals: 1,
};

/** "1 opportunity a day", "3 opportunities a day": for "open ___". */
export const opportunitiesADay = (n: number) => `${n} ${n === 1 ? 'opportunity' : 'opportunities'} a day`;

/** Bid alerts and matching only: no proposals. */
export const ALERTS_PLAN = {
  name: 'Alerts',
  monthlyUsd: 49.99,
  description:
    'daily email alerts on up to 3 NAICS codes and 3 keywords, and every match open in the app. It covers your matches only (searching all listings comes with Solo) and includes no proposals.',
};

/** "15 proposals a month", "unlimited proposals". */
export const proposalsLabel = (p: Plan) =>
  p.proposalsPerMonth == null ? 'unlimited proposals' : `${p.proposalsPerMonth} proposals a month`;

/** $129, $49.99: cents only when a price has them. */
export const formatUsd = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

// For AggregateOffer schema + the "how much does it cost" FAQ.
export const PRICE_RANGE = {
  low: PLANS[0].monthlyUsd,
  high: PLANS[PLANS.length - 1].monthlyUsd,
  currency: 'USD',
  offerCount: PLANS.length,
};
