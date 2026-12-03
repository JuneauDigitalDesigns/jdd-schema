// The 14-day free trial (v1.49.0, Xander 2026-12-03). The rules three apps share: which plans may
// be sold on a trial, the exact end of the trial, that the order and the site keep the trial
// through a parse (a plain zod object silently strips what it doesn't declare, which would turn
// a trial client into one who is never billed), and that the roster never calls a saved card
// "Paid".
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TRIAL_DAYS,
  TRIAL_PLANS,
  trialAllowed,
  trialEndFor,
  trialStarted,
  isTrialOrder,
  readinessFor,
  zOperatorOrder,
  zPortalAccount,
} from "../dist/index.js";

const NOW = 1_700_000_000_000;

function order(overrides = {}) {
  return {
    id: "ord_t",
    version: 1,
    source: "operator-call",
    status: "fulfilled",
    leadId: "lead_t",
    siteSlug: "trial-plumbing",
    plan: "starter",
    period: "monthly",
    pricing: { kind: "trial", days: 14 },
    client: {
      legalName: "Trial Plumbing LLC",
      entityType: "LLC",
      address: "1 Example Ave, Orlando, FL 32801",
      contactTitle: "Owner",
      contactName: "Pat Example",
      email: "pat@trial.example",
      phone: "+14075550100",
    },
    vertical: "plumbing",
    receptionistMode: "forwarded",
    forwardingNumber: "(407) 555-0101",
    operator: "xander",
    payment: { method: "link", stripeCustomerId: "cus_1", cardSavedAt: NOW, paymentMethodId: "pm_1" },
    events: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

test("a trial is fourteen days, ending to the millisecond", () => {
  assert.equal(TRIAL_DAYS, 14);
  assert.equal(trialEndFor(NOW) - NOW, 14 * 24 * 60 * 60 * 1000);
});

test("trials are sold on Starter, Pro and Growth, never Enterprise", () => {
  assert.deepEqual([...TRIAL_PLANS], ["website", "starter", "growth"]);
  assert.equal(trialAllowed("enterprise"), false);
  for (const plan of ["website", "starter", "growth"]) assert.equal(trialAllowed(plan), true, plan);
});

test("a trial order parses and keeps its card through the parse", () => {
  const parsed = zOperatorOrder.parse(order());
  assert.deepEqual(parsed.pricing, { kind: "trial", days: 14 });
  assert.equal(parsed.payment.cardSavedAt, NOW);
  assert.equal(parsed.payment.paymentMethodId, "pm_1");
  assert.equal(isTrialOrder(parsed), true);
  assert.equal(isTrialOrder({ pricing: { kind: "standard" } }), false);
});

test("an Enterprise trial order is refused", () => {
  const r = zOperatorOrder.safeParse(order({ plan: "enterprise" }));
  assert.equal(r.success, false);
  assert.match(r.error.issues.map((i) => i.message).join(" "), /Starter, Pro and Growth only/);
});

test("a trial of any other length is refused", () => {
  assert.equal(zOperatorOrder.safeParse(order({ pricing: { kind: "trial", days: 30 } })).success, false);
});

test("the roster shows a settled trial as 'Free trial', never 'Paid'", () => {
  const [payment] = readinessFor({ order: order(), site: null, clientSignedIn: false, plan: "starter", a2pStatus: null });
  assert.deepEqual(payment, { id: "payment", label: "Payment", value: "Free trial", tone: "ok" });
  const [paid] = readinessFor({
    order: order({ pricing: { kind: "standard" } }),
    site: null,
    clientSignedIn: false,
    plan: "starter",
    a2pStatus: null,
  });
  assert.equal(paid.value, "Paid");
});

test("PortalSite.trial survives a parse, before and after the clock starts", () => {
  const site = (trial) => ({ slug: "trial-plumbing", plan: "starter", status: "building", addedAt: NOW, trial });
  const account = {
    email: "pat@trial.example",
    sites: [site({ days: 14, paymentMethodId: "pm_1" }), { ...site({ days: 14, paymentMethodId: "pm_1", startedAt: NOW, endsAt: trialEndFor(NOW) }), slug: "two" }],
    createdAt: NOW,
    updatedAt: NOW,
  };
  const parsed = zPortalAccount.parse(account);
  assert.deepEqual(parsed.sites[0].trial, { days: 14, paymentMethodId: "pm_1" });
  assert.equal(trialStarted(parsed.sites[0].trial), false);
  assert.equal(parsed.sites[1].trial.endsAt, trialEndFor(NOW));
  assert.equal(trialStarted(parsed.sites[1].trial), true);
});
