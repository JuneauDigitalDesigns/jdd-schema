/**
 * @jdd/schema — the single source of truth for the JDD onboarding wire contract.
 *
 * Producer: juneau-digital-designs (agency site) — POST /api/onboarding maps the
 *           form payload to an Intake and enqueues it on the KV queue.
 * Consumer: jdd-ops/console — pulls the queue, writes clients/<slug>/site.ts,
 *           then onboard.js provisions from it.
 */
export * from "./site.js";
export * from "./submission.js";
export * from "./intake.js";
export * from "./map.js";
export * from "./zod.js";
export * from "./site-types-source.js";
export * from "./profiles.js";
export * from "./service-pages.js";
export * from "./area-pages.js";
export * from "./brand-direction.js";
export * from "./palette.js";
export * from "./color.js";
export * from "./structure.js";
export * from "./brand-intake.js";
export * from "./account.js";
export * from "./client-record.js";
export * from "./findings.js";
export * from "./vercel-host.js";
export * from "./phone.js";
export * from "./verticals.js";
export * from "./industry-menu.js";
export * from "./entitlements.js";
export * from "./agreement.js";
export * from "./metering.js";
export * from "./vertical-registry.js";
export * from "./copy-brief.js";
export * from "./ticket.js";
export * from "./lead.js";
export * from "./operator-order.js";
export * from "./call-gate.js";
export * from "./plans.js";
export * from "./trial.js";
//# sourceMappingURL=index.d.ts.map