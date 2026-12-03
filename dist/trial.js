/**
 * The 14-day free trial (v1.49.0, approved by Xander on 2026-12-03).
 *
 * An operator can close a client on a free trial instead of charging them on the call. The card
 * is saved at close and nothing is charged. The trial starts when the client submits their
 * onboarding form and lasts fourteen days; when it ends, Stripe charges the first month's fee
 * and the one-time onboarding fee together, automatically, on the saved card.
 *
 * Three readers must agree on the rules here: the agency (which saves the card, starts the
 * subscription and shows the portal's billing), the console's close wizard (which offers the
 * trial), and the console's roster (which shows it). Pure: no I/O.
 */
import { z } from "zod";
/** How long a trial lasts, in days. One length, so nothing has to ask. */
export const TRIAL_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * The plans a trial can be sold on. Enterprise is left out on purpose (Xander, 2026-12-03): it
 * spans several sites, so "the onboarding form" that starts the clock would be ambiguous, and its
 * fees are the largest at stake.
 */
export const TRIAL_PLANS = ["website", "starter", "growth"];
/** May an order on this plan be closed on a free trial? */
export function trialAllowed(plan) {
    return TRIAL_PLANS.includes(plan);
}
/**
 * When a trial started at `startedAtMs` ends: exactly fourteen days later, to the millisecond.
 * Stripe's `trial_end` is this in seconds (floored), which is when the first charge is made.
 */
export function trialEndFor(startedAtMs) {
    return startedAtMs + TRIAL_DAYS * DAY_MS;
}
export const zSiteTrial = z.object({
    days: z.number().int().positive(),
    paymentMethodId: z.string().optional(),
    startedAt: z.number().optional(),
    endsAt: z.number().optional(),
});
/** Has the trial's clock started (the onboarding form was submitted)? */
export function trialStarted(trial) {
    return Boolean(trial && trial.startedAt && trial.endsAt);
}
//# sourceMappingURL=trial.js.map