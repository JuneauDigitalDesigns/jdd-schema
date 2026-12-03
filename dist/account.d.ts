/**
 * Portal account — the single source of truth for the client → site(s) mapping.
 *
 * Previously this lived in Clerk `publicMetadata`, which is browser-readable and had
 * multiple writers (onboarding, the Clerk webhook, the portal, onboard.js, the repair
 * tool) doing read-modify-write on the same object. That leaked infra IDs to the client
 * and raced. The account record replaces it:
 *
 *   Key   `jdd:account:{normalizedEmail}`        — the record
 *   Index `jdd:account-by-user:{clerkUserId}`    — → normalized email
 *
 * Keyed by email because the email is known at onboarding time, *before* the client has
 * signed up — so one record serves both the pending and live cases.
 *
 * Writers: juneau-digital-designs (onboarding), jdd-ops/onboard.js (provisioning),
 *          jdd-ops/console (/manage repair).
 * Reader:  juneau-digital-designs /portal (read-only on the hot path).
 *
 * Everything in this module is a **pure** function over plain data so it can be unit
 * tested without Clerk, Redis, or a network. The store wrappers live in the consumers.
 */
import { z } from "zod";
import { type MasterAgreementRef } from "./agreement.js";
import { PLAN_IDS } from "./plans.js";
import { type SiteTrial } from "./trial.js";
/**
 * A plan id. Labels, rank and the receptionist question live in plans.ts; never display the id.
 *
 * `website` (v1.45.0) is website only: no number, agent, call log or Customers board. `starter` is the same
 * id it always was and still includes the receptionist, but it is now shown as
 * "Pro", and `website` is the plan shown as "Starter".
 */
export type PortalPlan = (typeof PLAN_IDS)[number];
export type PortalSiteStatus = "pending-onboarding" | "building" | "live";
/**
 * How the client activated, or refused, the AI receptionist.
 *
 * Captured as an explicit step in onboarding rather than inferred, because the receptionist
 * only answers once the business line actually points at the JDD number, and "nobody
 * forwarded the line" and "the client declined a receptionist" are different facts with
 * different remedies. The first is a nudge; the second is a web-only client who must never be
 * billed for minutes or promised a call log.
 *
 * Since v1.45.0 the web-only product is its own plan, `website`, with its own price. On
 * `website` the plan decides the receptionist, so the mode is absent or `declined` and never
 * anything else. On `starter`, `growth` and `enterprise` a new choice is `forwarded` or
 * `published`.
 *
 * `declined` on `starter` is the legacy web-only shape, from before `website` existed, when
 * web-only cost the same as Starter. It is still read (see `isWebOnly`) so old records keep
 * their meaning, but nothing new writes it: a new intake that says it is refused.
 */
export type ReceptionistMode = "forwarded" | "published" | "declined";
/**
 * A2P 10DLC registration progress for one site.
 *
 * Linear except for `failed`, which is reachable from any pending state and needs a human.
 * `not-applicable` is terminal for tiers that never register — see `PortalSite.a2pStatus`.
 */
export type A2pStatus = "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed";
export declare const A2P_STATUSES: readonly ["not-applicable", "none", "profile-pending", "profile-approved", "brand-pending", "brand-approved", "campaign-pending", "verified", "failed"];
/** One site belonging to an account. */
export interface PortalSite {
    slug: string;
    name?: string;
    canonical?: string;
    plan: PortalPlan;
    /**
     * "pending-onboarding" = payment received, wizard not yet submitted;
     * "building" = wizard submitted, not provisioned yet;
     * "live" = provisioned.
     */
    status: PortalSiteStatus;
    airtableBaseId?: string | null;
    vercelProjectId?: string | null;
    /**
     * Retell agent backing this site's voice receptionist. Written by onboard.js at
     * provisioning; absent only on web-only sites, which have no agent.
     *
     * Every plan but `website` includes a receptionist, so an absent agent on a site that is not
     * web-only (`isWebOnly`) is drift to investigate, not an expected state for a tier.
     *
     * This is the join key between an account and its call records. Retell is the
     * authoritative source for usage — the Airtable call log is lossy (it depends on a
     * post-call automation that can silently miss rows), so minute accounting reads
     * Retell directly and needs the agent id here rather than in a client-local
     * `.env.local` the portal cannot see.
     */
    retellAgentId?: string | null;
    /**
     * The activation choice from onboarding. Undefined on records that predate the step;
     * treat undefined as "not yet asked", **never** as "declined" — defaulting to declined
     * would silently strip a paid-for receptionist from every pre-feature client.
     */
    receptionistMode?: ReceptionistMode;
    /** Epoch ms the choice was recorded. */
    receptionistChoiceAt?: number;
    addedAt: number;
    /** Stripe checkout session ID — set at payment time, used to link back to the wizard. */
    sessionId?: string;
    /** Agreement signer email — reminder target before onboarding is complete. */
    signerEmail?: string;
    /** Agreement signer name — for email personalization. */
    signerName?: string;
    /**
     * Epoch ms when the wizard was submitted. Null means payment is captured but the
     * wizard hasn't been filled. Undefined means this is a pre-feature record.
     */
    onboardingCompletedAt?: number | null;
    /** Stripe subscription ID — resolved lazily from the checkout session and persisted. */
    stripeSubscriptionId?: string;
    /**
     * Stripe customer ID for this site.
     *
     * Historical and per-site: checkout used to pass `customer_email`, which mints a **new**
     * Customer per purchase, so a multi-site client accumulated one of these per site.
     * `PortalAccount.stripeCustomerId` is the going-forward home. This stays for records that
     * predate it, and because consolidation has to know which Customer each existing
     * subscription actually lives on.
     */
    stripeCustomerId?: string;
    /**
     * The signed agreement authorising this specific site — the master for a client's first
     * purchase, an addendum for every one after.
     *
     * Copied onto the site because `agreement:{id}` is written with a 30-day TTL, so after a
     * month there was no way to answer "which terms authorised this site". The record itself is
     * also persisted past its TTL once payment clears; these fields are what the portal and
     * console read.
     */
    agreementId?: string;
    agreementPdfUrl?: string;
    agreementVersion?: string;
    /** The `jdd:purchase:{id}` intent this site came from. Absent on pre-cutover sites. */
    purchaseId?: string;
    /** The `jdd:order:{id}` operator order this site came from, when it was closed on a call. */
    orderId?: string;
    /**
     * The slug was chosen at order time and must never be renamed.
     *
     * A self-serve site starts as a `pending-…` placeholder that the onboarding wizard renames.
     * An operator-closed site does not: its A2P registration, its `clients/<slug>/` folder and its
     * portal record are all keyed on this slug from the call onwards, so a rename at onboarding
     * would orphan all three. Absent means "renameable", which is every self-serve site.
     */
    slugLocked?: boolean;
    /**
     * Client's consent to appear in the FeaturedSites homepage section.
     * Set when the client opts in via the portal. Nothing appears publicly until
     * Xander captures a screenshot and publishes via the console.
     */
    featured?: {
        optedInAt: number;
        quote?: string;
        showName: boolean;
        showLink: boolean;
    };
    /**
     * The business's Google review link, used by the portal's review-request SMS.
     *
     * Admin-managed — set at onboarding or via the console's manage route, never editable in the
     * client portal — so the link a client's customers receive is one we vetted. The portal reads
     * it read-only to compose the review text; when it's absent the composer tells the client to
     * contact us rather than offering an edit field.
     */
    googleReviewUrl?: string;
    /**
     * The client's provisioned Twilio number, E.164. Written by onboard.js at provisioning.
     *
     * The portal needs it to send customer-facing SMS *from the client's own number*; it cannot
     * read `clients/{slug}/.env.local`, so the value has to live here too.
     */
    twilioNumber?: string | null;
    /**
     * The client's **own** Messaging Service, carrying their `CUSTOMER_CARE` campaign.
     *
     * Deliberately not named `TWILIO_MESSAGING_SERVICE_SID`: that env var stays JDD's shared
     * Account-lane service (owner alerts). Mixing the two would let environment resolution order
     * decide which campaign a message sends under — a silent compliance bug that only surfaces as
     * carrier filtering weeks later. Mirrors `CLIENT_MESSAGING_SERVICE_SID` in the client env.
     */
    messagingServiceSid?: string | null;
    /**
     * Where this client is in A2P 10DLC registration.
     *
     * `not-applicable` is a real terminal state, not a null: `website`, `starter` and web-only never register
     * because they send no customer-facing messages. Without it they sit in `none` forever and any
     * "is registration done?" check reads them as perpetually pending — the same trap as
     * `receptionistMode` being absent versus explicitly `declined`. State it, never infer it.
     *
     * Written by the A2P workstream (onboard.js advances it, the poller updates it). The portal
     * only reads it, to gate customer-facing messaging and to render the ~3-week wait as progress.
     */
    a2pStatus?: A2pStatus;
    /** Epoch ms when the client submitted a cancellation request. */
    cancelRequestedAt?: number;
    /** Epoch ms of the first billing boundary ≥ now + notice period — the Stripe cancel_at. */
    cancelEffectiveAt?: number;
    /**
     * The Search add-on ($197 a month, per site), when this site has it. Absent means it doesn't.
     *
     * Billed as a second item on the site's Stripe subscription (Enterprise: one item, quantity =
     * the sites that have it). Stripe is the source of truth; the agency's Stripe webhook mirrors
     * it here, so the weekly search job, the notices and the facts wizard can gate without calling
     * Stripe. Only the webhook writes it.
     *
     * - `scheduled`: booked to start at `startsAt` (the site's next renewal), not on yet. Nothing
     *   has been charged; the first $197 is billed then, with the plan. Gate on `active` or
     *   `ending`, never on the field being present.
     * - `active`: on, and renewing.
     * - `ending`: on until `endsAt`, the end of the month already paid for, then removed with no
     *   credit.
     *
     * The price is flat, never prorated (operator decision D3, 2026-11-16): started mid-month, the
     * client pays the full $197 that day.
     */
    searchAddon?: SearchAddon;
    /**
     * The call log a site kept from before it lost its receptionist (v1.46.0, Xander's B4: past
     * calls stay viewable after a downgrade to website).
     *
     * A web-only site has `airtableBaseId` and `retellAgentId` nulled on every write (see
     * `buildPortalSiteEntries`), because no new call can arrive. The calls it already answered
     * did happen, and the portal's call log, recording and transcript routes need those two ids
     * to show them. So the downgrade copies them here before the live ids go.
     *
     * Written by the downgrade path only. **No writer clears it**: `upsertSite` ignores a
     * `null`, and `buildPortalSiteEntries` never emits the key. Read it through
     * `siteFeature(site, "pastCalls")`, never directly as a sign of a live receptionist.
     */
    callHistory?: CallHistory;
    /**
     * The 14-day free trial this site was closed on (v1.49.0). Absent on every site that paid at
     * close. See `SiteTrial` for what each field means and when it is written.
     */
    trial?: SiteTrial;
}
/** A site's past call log, kept after its receptionist ended. See `PortalSite.callHistory`. */
export interface CallHistory {
    /** The Airtable base the call log lives in. */
    airtableBaseId: string;
    /** The Retell agent that answered, for recordings and transcripts. Null if never recorded. */
    retellAgentId: string | null;
    /** Epoch ms the receptionist ended: the downgrade's effective time. */
    endedAt: number;
}
/** The Search add-on on a site. See `PortalSite.searchAddon`. */
export interface SearchAddon {
    status: "scheduled" | "active" | "ending";
    /** Epoch ms it was first added; for `scheduled`, when the start was booked. */
    since: number;
    /** Epoch ms it starts, for `scheduled`. */
    startsAt?: number;
    /** Epoch ms it stops, for `ending`. */
    endsAt?: number;
}
/** Everything needed to add or update a site; only `slug` is required. */
export type PortalSiteInput = Partial<PortalSite> & {
    slug: string;
};
export interface PortalAccount {
    /** Normalized (trimmed + lowercased) email — the record key. */
    email: string;
    /** Linked on the client's first authenticated portal load. */
    clerkUserId?: string | null;
    /**
     * The one Stripe Customer every purchase on this account bills to.
     *
     * Account-level rather than per-site because `customer_email` on a Checkout Session mints
     * a fresh Customer each time: a client who bought three sites ended up with three
     * Customers, three payment methods and three unrelated invoice streams, and no way to show
     * them one bill. Resolved lazily — from an existing subscription for accounts that predate
     * this, otherwise created at first checkout.
     */
    stripeCustomerId?: string;
    /**
     * The governing agreement every addendum on this account hangs off.
     *
     * Absent on accounts that predate the master/addendum split — `legacyMasterFrom(sites)`
     * reconstructs one from what they are already being billed for rather than demanding a
     * signature from a client who plainly already gave one.
     */
    masterAgreement?: MasterAgreementRef;
    sites: PortalSite[];
    createdAt: number;
    updatedAt: number;
    /** Editable contact details. Account email is read-only (it is the KV key + Clerk link). */
    profile?: {
        contactName?: string;
        contactPhone?: string;
        updatedAt: number;
    };
}
export declare const zPortalSite: z.ZodObject<{
    slug: z.ZodString;
    name: z.ZodOptional<z.ZodString>;
    canonical: z.ZodOptional<z.ZodString>;
    plan: z.ZodEnum<["website", "starter", "growth", "enterprise"]>;
    status: z.ZodEnum<["pending-onboarding", "building", "live"]>;
    airtableBaseId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    vercelProjectId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    retellAgentId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    receptionistMode: z.ZodOptional<z.ZodEnum<["forwarded", "published", "declined"]>>;
    receptionistChoiceAt: z.ZodOptional<z.ZodNumber>;
    addedAt: z.ZodNumber;
    sessionId: z.ZodOptional<z.ZodString>;
    signerEmail: z.ZodOptional<z.ZodString>;
    signerName: z.ZodOptional<z.ZodString>;
    onboardingCompletedAt: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    stripeSubscriptionId: z.ZodOptional<z.ZodString>;
    stripeCustomerId: z.ZodOptional<z.ZodString>;
    agreementId: z.ZodOptional<z.ZodString>;
    agreementPdfUrl: z.ZodOptional<z.ZodString>;
    agreementVersion: z.ZodOptional<z.ZodString>;
    purchaseId: z.ZodOptional<z.ZodString>;
    orderId: z.ZodOptional<z.ZodString>;
    slugLocked: z.ZodOptional<z.ZodBoolean>;
    featured: z.ZodOptional<z.ZodObject<{
        optedInAt: z.ZodNumber;
        quote: z.ZodOptional<z.ZodString>;
        showName: z.ZodBoolean;
        showLink: z.ZodBoolean;
    }, "strip", z.ZodTypeAny, {
        optedInAt: number;
        showName: boolean;
        showLink: boolean;
        quote?: string | undefined;
    }, {
        optedInAt: number;
        showName: boolean;
        showLink: boolean;
        quote?: string | undefined;
    }>>;
    googleReviewUrl: z.ZodOptional<z.ZodString>;
    twilioNumber: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    messagingServiceSid: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    a2pStatus: z.ZodOptional<z.ZodEnum<["not-applicable", "none", "profile-pending", "profile-approved", "brand-pending", "brand-approved", "campaign-pending", "verified", "failed"]>>;
    cancelRequestedAt: z.ZodOptional<z.ZodNumber>;
    cancelEffectiveAt: z.ZodOptional<z.ZodNumber>;
    searchAddon: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        status: z.ZodEnum<["scheduled", "active", "ending"]>;
        since: z.ZodNumber;
        startsAt: z.ZodOptional<z.ZodNumber>;
        endsAt: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    }, {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    }>, {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    }, {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    }>>;
    callHistory: z.ZodOptional<z.ZodObject<{
        airtableBaseId: z.ZodString;
        retellAgentId: z.ZodNullable<z.ZodString>;
        endedAt: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        airtableBaseId: string;
        retellAgentId: string | null;
        endedAt: number;
    }, {
        airtableBaseId: string;
        retellAgentId: string | null;
        endedAt: number;
    }>>;
    trial: z.ZodOptional<z.ZodObject<{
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
    }>>;
}, "strip", z.ZodTypeAny, {
    status: "pending-onboarding" | "building" | "live";
    slug: string;
    plan: "website" | "starter" | "growth" | "enterprise";
    addedAt: number;
    agreementId?: string | undefined;
    name?: string | undefined;
    canonical?: string | undefined;
    airtableBaseId?: string | null | undefined;
    vercelProjectId?: string | null | undefined;
    retellAgentId?: string | null | undefined;
    receptionistMode?: "forwarded" | "published" | "declined" | undefined;
    receptionistChoiceAt?: number | undefined;
    sessionId?: string | undefined;
    signerEmail?: string | undefined;
    signerName?: string | undefined;
    onboardingCompletedAt?: number | null | undefined;
    stripeSubscriptionId?: string | undefined;
    stripeCustomerId?: string | undefined;
    agreementPdfUrl?: string | undefined;
    agreementVersion?: string | undefined;
    purchaseId?: string | undefined;
    orderId?: string | undefined;
    slugLocked?: boolean | undefined;
    featured?: {
        optedInAt: number;
        showName: boolean;
        showLink: boolean;
        quote?: string | undefined;
    } | undefined;
    googleReviewUrl?: string | undefined;
    twilioNumber?: string | null | undefined;
    messagingServiceSid?: string | null | undefined;
    a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
    cancelRequestedAt?: number | undefined;
    cancelEffectiveAt?: number | undefined;
    searchAddon?: {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    } | undefined;
    callHistory?: {
        airtableBaseId: string;
        retellAgentId: string | null;
        endedAt: number;
    } | undefined;
    trial?: {
        days: number;
        paymentMethodId?: string | undefined;
        startedAt?: number | undefined;
        endsAt?: number | undefined;
    } | undefined;
}, {
    status: "pending-onboarding" | "building" | "live";
    slug: string;
    plan: "website" | "starter" | "growth" | "enterprise";
    addedAt: number;
    agreementId?: string | undefined;
    name?: string | undefined;
    canonical?: string | undefined;
    airtableBaseId?: string | null | undefined;
    vercelProjectId?: string | null | undefined;
    retellAgentId?: string | null | undefined;
    receptionistMode?: "forwarded" | "published" | "declined" | undefined;
    receptionistChoiceAt?: number | undefined;
    sessionId?: string | undefined;
    signerEmail?: string | undefined;
    signerName?: string | undefined;
    onboardingCompletedAt?: number | null | undefined;
    stripeSubscriptionId?: string | undefined;
    stripeCustomerId?: string | undefined;
    agreementPdfUrl?: string | undefined;
    agreementVersion?: string | undefined;
    purchaseId?: string | undefined;
    orderId?: string | undefined;
    slugLocked?: boolean | undefined;
    featured?: {
        optedInAt: number;
        showName: boolean;
        showLink: boolean;
        quote?: string | undefined;
    } | undefined;
    googleReviewUrl?: string | undefined;
    twilioNumber?: string | null | undefined;
    messagingServiceSid?: string | null | undefined;
    a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
    cancelRequestedAt?: number | undefined;
    cancelEffectiveAt?: number | undefined;
    searchAddon?: {
        status: "scheduled" | "active" | "ending";
        since: number;
        endsAt?: number | undefined;
        startsAt?: number | undefined;
    } | undefined;
    callHistory?: {
        airtableBaseId: string;
        retellAgentId: string | null;
        endedAt: number;
    } | undefined;
    trial?: {
        days: number;
        paymentMethodId?: string | undefined;
        startedAt?: number | undefined;
        endsAt?: number | undefined;
    } | undefined;
}>;
export declare const zPortalAccount: z.ZodObject<{
    email: z.ZodString;
    clerkUserId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    stripeCustomerId: z.ZodOptional<z.ZodString>;
    masterAgreement: z.ZodOptional<z.ZodObject<{
        agreementId: z.ZodNullable<z.ZodString>;
        version: z.ZodString;
        tierCeiling: z.ZodEnum<["website", "starter", "growth", "enterprise"]>;
        signedAt: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        agreementId: string | null;
        version: string;
        tierCeiling: "website" | "starter" | "growth" | "enterprise";
        signedAt: number;
    }, {
        agreementId: string | null;
        version: string;
        tierCeiling: "website" | "starter" | "growth" | "enterprise";
        signedAt: number;
    }>>;
    sites: z.ZodArray<z.ZodObject<{
        slug: z.ZodString;
        name: z.ZodOptional<z.ZodString>;
        canonical: z.ZodOptional<z.ZodString>;
        plan: z.ZodEnum<["website", "starter", "growth", "enterprise"]>;
        status: z.ZodEnum<["pending-onboarding", "building", "live"]>;
        airtableBaseId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        vercelProjectId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        retellAgentId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        receptionistMode: z.ZodOptional<z.ZodEnum<["forwarded", "published", "declined"]>>;
        receptionistChoiceAt: z.ZodOptional<z.ZodNumber>;
        addedAt: z.ZodNumber;
        sessionId: z.ZodOptional<z.ZodString>;
        signerEmail: z.ZodOptional<z.ZodString>;
        signerName: z.ZodOptional<z.ZodString>;
        onboardingCompletedAt: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
        stripeSubscriptionId: z.ZodOptional<z.ZodString>;
        stripeCustomerId: z.ZodOptional<z.ZodString>;
        agreementId: z.ZodOptional<z.ZodString>;
        agreementPdfUrl: z.ZodOptional<z.ZodString>;
        agreementVersion: z.ZodOptional<z.ZodString>;
        purchaseId: z.ZodOptional<z.ZodString>;
        orderId: z.ZodOptional<z.ZodString>;
        slugLocked: z.ZodOptional<z.ZodBoolean>;
        featured: z.ZodOptional<z.ZodObject<{
            optedInAt: z.ZodNumber;
            quote: z.ZodOptional<z.ZodString>;
            showName: z.ZodBoolean;
            showLink: z.ZodBoolean;
        }, "strip", z.ZodTypeAny, {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        }, {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        }>>;
        googleReviewUrl: z.ZodOptional<z.ZodString>;
        twilioNumber: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        messagingServiceSid: z.ZodOptional<z.ZodNullable<z.ZodString>>;
        a2pStatus: z.ZodOptional<z.ZodEnum<["not-applicable", "none", "profile-pending", "profile-approved", "brand-pending", "brand-approved", "campaign-pending", "verified", "failed"]>>;
        cancelRequestedAt: z.ZodOptional<z.ZodNumber>;
        cancelEffectiveAt: z.ZodOptional<z.ZodNumber>;
        searchAddon: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            status: z.ZodEnum<["scheduled", "active", "ending"]>;
            since: z.ZodNumber;
            startsAt: z.ZodOptional<z.ZodNumber>;
            endsAt: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        }, {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        }>, {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        }, {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        }>>;
        callHistory: z.ZodOptional<z.ZodObject<{
            airtableBaseId: z.ZodString;
            retellAgentId: z.ZodNullable<z.ZodString>;
            endedAt: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        }, {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        }>>;
        trial: z.ZodOptional<z.ZodObject<{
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
        }>>;
    }, "strip", z.ZodTypeAny, {
        status: "pending-onboarding" | "building" | "live";
        slug: string;
        plan: "website" | "starter" | "growth" | "enterprise";
        addedAt: number;
        agreementId?: string | undefined;
        name?: string | undefined;
        canonical?: string | undefined;
        airtableBaseId?: string | null | undefined;
        vercelProjectId?: string | null | undefined;
        retellAgentId?: string | null | undefined;
        receptionistMode?: "forwarded" | "published" | "declined" | undefined;
        receptionistChoiceAt?: number | undefined;
        sessionId?: string | undefined;
        signerEmail?: string | undefined;
        signerName?: string | undefined;
        onboardingCompletedAt?: number | null | undefined;
        stripeSubscriptionId?: string | undefined;
        stripeCustomerId?: string | undefined;
        agreementPdfUrl?: string | undefined;
        agreementVersion?: string | undefined;
        purchaseId?: string | undefined;
        orderId?: string | undefined;
        slugLocked?: boolean | undefined;
        featured?: {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        } | undefined;
        googleReviewUrl?: string | undefined;
        twilioNumber?: string | null | undefined;
        messagingServiceSid?: string | null | undefined;
        a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
        cancelRequestedAt?: number | undefined;
        cancelEffectiveAt?: number | undefined;
        searchAddon?: {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        } | undefined;
        callHistory?: {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        } | undefined;
        trial?: {
            days: number;
            paymentMethodId?: string | undefined;
            startedAt?: number | undefined;
            endsAt?: number | undefined;
        } | undefined;
    }, {
        status: "pending-onboarding" | "building" | "live";
        slug: string;
        plan: "website" | "starter" | "growth" | "enterprise";
        addedAt: number;
        agreementId?: string | undefined;
        name?: string | undefined;
        canonical?: string | undefined;
        airtableBaseId?: string | null | undefined;
        vercelProjectId?: string | null | undefined;
        retellAgentId?: string | null | undefined;
        receptionistMode?: "forwarded" | "published" | "declined" | undefined;
        receptionistChoiceAt?: number | undefined;
        sessionId?: string | undefined;
        signerEmail?: string | undefined;
        signerName?: string | undefined;
        onboardingCompletedAt?: number | null | undefined;
        stripeSubscriptionId?: string | undefined;
        stripeCustomerId?: string | undefined;
        agreementPdfUrl?: string | undefined;
        agreementVersion?: string | undefined;
        purchaseId?: string | undefined;
        orderId?: string | undefined;
        slugLocked?: boolean | undefined;
        featured?: {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        } | undefined;
        googleReviewUrl?: string | undefined;
        twilioNumber?: string | null | undefined;
        messagingServiceSid?: string | null | undefined;
        a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
        cancelRequestedAt?: number | undefined;
        cancelEffectiveAt?: number | undefined;
        searchAddon?: {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        } | undefined;
        callHistory?: {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        } | undefined;
        trial?: {
            days: number;
            paymentMethodId?: string | undefined;
            startedAt?: number | undefined;
            endsAt?: number | undefined;
        } | undefined;
    }>, "many">;
    createdAt: z.ZodNumber;
    updatedAt: z.ZodNumber;
    profile: z.ZodOptional<z.ZodObject<{
        contactName: z.ZodOptional<z.ZodString>;
        contactPhone: z.ZodOptional<z.ZodString>;
        updatedAt: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        updatedAt: number;
        contactName?: string | undefined;
        contactPhone?: string | undefined;
    }, {
        updatedAt: number;
        contactName?: string | undefined;
        contactPhone?: string | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    email: string;
    sites: {
        status: "pending-onboarding" | "building" | "live";
        slug: string;
        plan: "website" | "starter" | "growth" | "enterprise";
        addedAt: number;
        agreementId?: string | undefined;
        name?: string | undefined;
        canonical?: string | undefined;
        airtableBaseId?: string | null | undefined;
        vercelProjectId?: string | null | undefined;
        retellAgentId?: string | null | undefined;
        receptionistMode?: "forwarded" | "published" | "declined" | undefined;
        receptionistChoiceAt?: number | undefined;
        sessionId?: string | undefined;
        signerEmail?: string | undefined;
        signerName?: string | undefined;
        onboardingCompletedAt?: number | null | undefined;
        stripeSubscriptionId?: string | undefined;
        stripeCustomerId?: string | undefined;
        agreementPdfUrl?: string | undefined;
        agreementVersion?: string | undefined;
        purchaseId?: string | undefined;
        orderId?: string | undefined;
        slugLocked?: boolean | undefined;
        featured?: {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        } | undefined;
        googleReviewUrl?: string | undefined;
        twilioNumber?: string | null | undefined;
        messagingServiceSid?: string | null | undefined;
        a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
        cancelRequestedAt?: number | undefined;
        cancelEffectiveAt?: number | undefined;
        searchAddon?: {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        } | undefined;
        callHistory?: {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        } | undefined;
        trial?: {
            days: number;
            paymentMethodId?: string | undefined;
            startedAt?: number | undefined;
            endsAt?: number | undefined;
        } | undefined;
    }[];
    createdAt: number;
    updatedAt: number;
    stripeCustomerId?: string | undefined;
    clerkUserId?: string | null | undefined;
    masterAgreement?: {
        agreementId: string | null;
        version: string;
        tierCeiling: "website" | "starter" | "growth" | "enterprise";
        signedAt: number;
    } | undefined;
    profile?: {
        updatedAt: number;
        contactName?: string | undefined;
        contactPhone?: string | undefined;
    } | undefined;
}, {
    email: string;
    sites: {
        status: "pending-onboarding" | "building" | "live";
        slug: string;
        plan: "website" | "starter" | "growth" | "enterprise";
        addedAt: number;
        agreementId?: string | undefined;
        name?: string | undefined;
        canonical?: string | undefined;
        airtableBaseId?: string | null | undefined;
        vercelProjectId?: string | null | undefined;
        retellAgentId?: string | null | undefined;
        receptionistMode?: "forwarded" | "published" | "declined" | undefined;
        receptionistChoiceAt?: number | undefined;
        sessionId?: string | undefined;
        signerEmail?: string | undefined;
        signerName?: string | undefined;
        onboardingCompletedAt?: number | null | undefined;
        stripeSubscriptionId?: string | undefined;
        stripeCustomerId?: string | undefined;
        agreementPdfUrl?: string | undefined;
        agreementVersion?: string | undefined;
        purchaseId?: string | undefined;
        orderId?: string | undefined;
        slugLocked?: boolean | undefined;
        featured?: {
            optedInAt: number;
            showName: boolean;
            showLink: boolean;
            quote?: string | undefined;
        } | undefined;
        googleReviewUrl?: string | undefined;
        twilioNumber?: string | null | undefined;
        messagingServiceSid?: string | null | undefined;
        a2pStatus?: "not-applicable" | "none" | "profile-pending" | "profile-approved" | "brand-pending" | "brand-approved" | "campaign-pending" | "verified" | "failed" | undefined;
        cancelRequestedAt?: number | undefined;
        cancelEffectiveAt?: number | undefined;
        searchAddon?: {
            status: "scheduled" | "active" | "ending";
            since: number;
            endsAt?: number | undefined;
            startsAt?: number | undefined;
        } | undefined;
        callHistory?: {
            airtableBaseId: string;
            retellAgentId: string | null;
            endedAt: number;
        } | undefined;
        trial?: {
            days: number;
            paymentMethodId?: string | undefined;
            startedAt?: number | undefined;
            endsAt?: number | undefined;
        } | undefined;
    }[];
    createdAt: number;
    updatedAt: number;
    stripeCustomerId?: string | undefined;
    clerkUserId?: string | null | undefined;
    masterAgreement?: {
        agreementId: string | null;
        version: string;
        tierCeiling: "website" | "starter" | "growth" | "enterprise";
        signedAt: number;
    } | undefined;
    profile?: {
        updatedAt: number;
        contactName?: string | undefined;
        contactPhone?: string | undefined;
    } | undefined;
}>;
export declare const ACCOUNT_KEY_PREFIX = "jdd:account:";
export declare const ACCOUNT_BY_USER_KEY_PREFIX = "jdd:account-by-user:";
/**
 * Trim + lowercase only. Deliberately NOT Gmail dot/plus-alias folding — that would
 * silently merge genuinely different accounts, which is worse than missing a match.
 */
export declare function normalizeEmail(email: string): string;
export declare function accountKey(email: string): string;
export declare function accountByUserKey(clerkUserId: string): string;
/** An empty account for a brand-new email. */
export declare function createAccount(email: string, now?: number): PortalAccount;
/**
 * Add a site, or update it in place when the slug already exists — **always preserving
 * every other site**. This is the invariant that makes provisioning/repairing one site
 * safe for a multi-site account.
 *
 * Updates merge only *defined* fields, so a partial upsert (e.g. onboard.js supplying
 * airtableBaseId later) never blanks values set earlier. `callHistory` is never cleared at all:
 * a `null` for it is ignored (v1.46.0). `addedAt` is preserved on update.
 * On insert, `plan` defaults to "starter" and `status` to "building".
 */
export declare function upsertSite(account: PortalAccount, site: PortalSiteInput, now?: number): PortalAccount;
/**
 * A web-only site: no receptionist, no number, no call data, never metered.
 *
 * Two shapes answer yes:
 *  - `plan: "website"`, the website-only plan (v1.45.0). The plan decides it.
 *  - `plan: "starter"` with mode `declined`, the legacy shape from before `website` existed.
 *    It stays here only so old records keep reading correctly; nothing new writes it.
 *
 * One predicate, because feature gating, minute metering and provisioning all need this answer
 * and separate copies would eventually disagree. Gate on this, not on the plan id, whenever
 * you hold a site. Undefined mode on `starter` is **not** web-only, so a client who has not
 * reached the activation step yet keeps the full entitlement they paid for.
 */
export declare function isWebOnly(site: Pick<PortalSite, "plan" | "receptionistMode">): boolean;
/** Whether a site's wizard has been submitted (payment captured + form filled). */
export declare function isSiteOnboarded(site: PortalSite): boolean;
/**
 * Locate and update a pending site by sessionId, merging only defined fields.
 * Used by the portal submission route to convert a `pending-onboarding` site into
 * `building` and fill in the real slug/name from the wizard. Falls back to
 * slug-based upsert when no site has that sessionId (handles the old flow).
 */
export declare function upsertSiteBySessionId(account: PortalAccount, sessionId: string, updates: PortalSiteInput, now?: number): PortalAccount;
/** Remove a site by slug, preserving the rest. */
export declare function removeSite(account: PortalAccount, slug: string, now?: number): PortalAccount;
/**
 * Pick the site a request is scoped to: the `?site=` slug when it matches, else the
 * primary (first) site. Null only when the account has no sites at all.
 */
export declare function resolveSite(account: PortalAccount, siteParam?: string | null): PortalSite | null;
/** The old Clerk `publicMetadata` shape we're migrating away from. */
export interface LegacyPortalMetadata {
    slug?: string;
    name?: string;
    plan?: PortalPlan;
    status?: PortalSiteStatus;
    canonical?: string;
    airtableBaseId?: string | null;
    vercelProjectId?: string | null;
    sites?: Array<{
        slug: string;
        name?: string;
        canonical?: string;
        plan?: PortalPlan;
        status?: PortalSiteStatus;
        airtableBaseId?: string | null;
        vercelProjectId?: string | null;
    }>;
}
/**
 * Build an account from legacy Clerk metadata (lazy, one-time migration).
 *
 * Two legacy shapes:
 *  - **single-site**: top-level slug/plan/canonical/... and no `sites[]`.
 *  - **enterprise**: top-level slug is the *base* slug (not a real site) and `sites[]`
 *    holds the actual sites, whose entries predate per-site `plan`/`status` and share the
 *    account-level Airtable base.
 *
 * A missing `status` means the client predates the building/live flag ⇒ treat as "live",
 * matching the portal's existing backward-compatible behaviour.
 *
 * Returns null when there's nothing to migrate.
 */
export declare function accountFromLegacyMetadata(email: string, meta: LegacyPortalMetadata | null | undefined, now?: number): PortalAccount | null;
/**
 * One site as its *writer* knows it, before the account-level rules are applied.
 *
 * Deliberately looser than PortalSite: `undefined` and `null` mean different things here.
 * `undefined` = "I could not resolve this, preserve whatever is stored"; `null` = "I looked
 * and there is nothing". That distinction is load-bearing for the console, which is not
 * Vercel-credentialed and must not blank a `vercelProjectId` onboard.js resolved earlier.
 */
export interface PortalEntrySource {
    slug: string;
    name?: string;
    /** From the site's `seo.canonical`. Empty/whitespace counts as absent. */
    canonical?: string | null;
    /** The site's own base. Enterprise sites leave this unset and inherit the shared one. */
    airtableBaseId?: string | null;
    /** Omit to preserve the stored value; `null` means "resolved, not found". */
    vercelProjectId?: string | null;
    /** The site's Retell agent. Omit to preserve the stored value. */
    retellAgentId?: string | null;
    /** Resolved `.vercel.app` host, used only when `canonical` is absent. Never a guess. */
    fallbackCanonical?: string | null;
    /**
     * Whether this client refused the receptionist. **Required: state it, never infer it.**
     *
     * Not optional on purpose. An optional flag with a `false` default is exactly the inference
     * this is meant to prevent, and the wrong value costs money in both directions: `false` on a
     * web-only site preserves an agent id that should not exist, and `true` on a real Starter
     * site blanks an agent that was paid for and provisioned. Both writers (onboard.js and the
     * console repair tool) know the answer, so both must say it.
     *
     * This was previously derived from `plan === "starter"`, which was correct only while
     * Starter had no receptionist. After the 2026-10-12 reprice `starter` has one, so deriving
     * it from the plan would wipe a Starter agent on every console repair.
     *
     * The one exception is `plan: "website"` (v1.45.0), where the plan itself states the answer:
     * `buildPortalSiteEntries` treats every `website` entry as declined whatever this says.
     */
    receptionistDeclined: boolean;
}
/**
 * Turn a writer's view of a client's sites into `upsertSite` inputs.
 *
 * This exists because onboard.js (provisioning) and the console's /manage repair tool both
 * write the same account record, and had each grown their own version of these rules —
 * onboard.js hardcoding `status: "live"` and taking `canonical` raw, the console deriving
 * status from disk and applying its own base-sharing fallback. Same reasoning as `upsertSite`:
 * one pure, tested implementation so the two writers cannot drift.
 *
 * The rules:
 *  - **Airtable base** — web-only sites (`receptionistDeclined`, or any `website` plan entry)
 *    get an explicit `null` (call data cannot exist for them). Everything else takes the site's own base, falling back to the shared one
 *    enterprise sites inherit — and when *neither* resolves the key is **omitted**, exactly
 *    like `canonical` and `vercelProjectId`. It used to be written as `null` unconditionally,
 *    which meant a writer that simply couldn't see the base (a console repair on a client
 *    with no `clients/{slug}/.env.local`) would blank a base id onboard.js had resolved
 *    earlier. That is the `undefined` vs `null` distinction above, and it applies here too.
 *  - **canonical** — the site's own, else the resolved Vercel host, else the key is *omitted*
 *    so a partial upsert never blanks a canonical a different writer set earlier.
 *  - **vercelProjectId** — passed through, and omitted entirely when `undefined`.
 *  - **plan / status** — applied uniformly; the caller decides them, since only the caller
 *    knows whether it is looking at disk state or a live deploy result.
 *  - **callHistory** — never emitted (v1.46.0). Nulling a web-only site's live base and agent is
 *    safe because a downgrade copied them to `callHistory` first, and `upsertSite` keeps it.
 */
export declare function buildPortalSiteEntries(input: {
    plan: PortalPlan;
    status: PortalSiteStatus;
    sharedAirtableBaseId?: string | null;
    sites: PortalEntrySource[];
}): PortalSiteInput[];
/** A portal feature whose availability depends on the client's lifecycle stage. */
export type PortalFeature = "calls" | "traffic" | "performance"
/** The Inbox — raw inbound (calls + web-form leads). Every tier, including web-only. */
 | "leads"
/**
 * The Customers board: customers, notes, jobs, job values, tags, follow-up reminders.
 * Every plan with a receptionist (Pro, Growth, Enterprise; v1.47.0). Never web-only.
 */
 | "crm"
/** Bookings and appointments (v1.47.0). Growth and Enterprise only. */
 | "calendar"
/**
 * Customer-facing SMS and review requests. Growth and Enterprise only, and only once the
 * client's own A2P campaign is verified. Pro has no campaign of its own.
 */
 | "messaging"
/**
 * The read-only call log a web-only site kept from before its receptionist ended (v1.46.0).
 * Ready only for a web-only site with `callHistory`. A site that still has a receptionist
 * shows its calls through `calls`, so this is `not-on-plan` there.
 */
 | "pastCalls";
/**
 * *Why* a feature is or isn't usable — not just whether it is.
 *
 * This replaced a pair of booleans (`siteHasCallData` / `siteHasTraffic`) that collapsed
 * three unrelated situations into one `false`. The portal rendered that single `false`
 * with the tooltip "Not available on this site's plan", which told Growth clients whose
 * sites were still being built that they hadn't paid for a feature they had. Callers need
 * the reason, so the reason is the return value.
 */
export type FeatureAvailability = 
/** Wired up and safe to query. */
{
    state: "ready";
}
/** The plan genuinely excludes it. No amount of provisioning will turn it on. */
 | {
    state: "not-on-plan";
}
/** The site isn't provisioned yet, so there is nothing to connect to. */
 | {
    state: "pending-build";
}
/** The site is live but we haven't finished wiring this up. Our drift, not the client's. */
 | {
    state: "connecting";
};
/**
 * Resolve one feature for one site.
 *
 * The order is load-bearing and deliberately **entitlement → build status → connection →
 * ready**. Entitlement exclusion outranks build status so a web-only site mid-build hears the
 * truth about what it bought rather than a promise of call data it will never receive.
 */
export declare function siteFeature(site: PortalSite, feature: PortalFeature): FeatureAvailability;
/** Every feature for one site, for callers that need the whole picture at once. */
export declare function siteFeatures(site: PortalSite): Record<PortalFeature, FeatureAvailability>;
//# sourceMappingURL=account.d.ts.map