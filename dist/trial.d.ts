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
import type { PortalPlan } from "./account.js";
/** How long a trial lasts, in days. One length, so nothing has to ask. */
export declare const TRIAL_DAYS = 14;
/**
 * The plans a trial can be sold on. Enterprise is left out on purpose (Xander, 2026-12-03): it
 * spans several sites, so "the onboarding form" that starts the clock would be ambiguous, and its
 * fees are the largest at stake.
 */
export declare const TRIAL_PLANS: readonly ["website", "starter", "growth"];
/** May an order on this plan be closed on a free trial? */
export declare function trialAllowed(plan: PortalPlan): boolean;
/**
 * When a trial started at `startedAtMs` ends: exactly fourteen days later, to the millisecond.
 * Stripe's `trial_end` is this in seconds (floored), which is when the first charge is made.
 */
export declare function trialEndFor(startedAtMs: number): number;
/**
 * The trial on a portal site. Present only on a site closed on a free trial.
 *
 * - Before the onboarding form is submitted: `startedAt` and `endsAt` are absent, and nothing has
 *   been charged or scheduled. The card is saved on the Customer (`paymentMethodId`).
 * - From submission: `startedAt` is the submission time and `endsAt` is `trialEndFor(startedAt)`,
 *   and the site's `stripeSubscriptionId` is the trialing subscription that charges both fees
 *   on `endsAt`.
 *
 * Kept on the site after the trial ends, as the record of how the client started. Whether the
 * first charge went through is Stripe's to say (the subscription's status), never this field's.
 */
export interface SiteTrial {
    days: number;
    /** The card saved at close, charged when the trial ends. */
    paymentMethodId?: string;
    /** Epoch ms the onboarding form was submitted: the trial's start. */
    startedAt?: number;
    /** Epoch ms the trial ends and both fees are charged. */
    endsAt?: number;
}
export declare const zSiteTrial: z.ZodObject<{
    days: z.ZodNumber;
    paymentMethodId: z.ZodOptional<z.ZodString>;
    startedAt: z.ZodOptional<z.ZodNumber>;
    endsAt: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    days: number;
    paymentMethodId?: string | undefined;
    startedAt?: number | undefined;
    endsAt?: number | undefined;
}, {
    days: number;
    paymentMethodId?: string | undefined;
    startedAt?: number | undefined;
    endsAt?: number | undefined;
}>;
/** Has the trial's clock started (the onboarding form was submitted)? */
export declare function trialStarted(trial: SiteTrial | undefined): trial is SiteTrial & {
    startedAt: number;
    endsAt: number;
};
//# sourceMappingURL=trial.d.ts.map