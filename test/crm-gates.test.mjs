import { test } from "node:test";
import assert from "node:assert/strict";
import { siteFeature, siteFeatures } from "../dist/index.js";

const NOW = 1_700_000_000_000;

/** A live, fully-wired site. Override to produce the case under test. */
function site(overrides = {}) {
  return {
    slug: "acme",
    name: "Acme",
    plan: "growth",
    status: "live",
    addedAt: NOW,
    canonical: "https://acme.test",
    airtableBaseId: "appXXXX",
    vercelProjectId: "prj_XXXX",
    a2pStatus: "verified",
    ...overrides,
  };
}

const stateOf = (s, f) => siteFeature(s, f).state;

// ── the tier matrix (v1.53.0, Xander 2026-12-30) ────────────────────────────

/**
 * Each plan shape on a live, fully wired site with a verified campaign, so entitlement is the
 * only thing that can differ. `legacy web-only` is the pre-`website` shape: id `starter`, mode
 * `declined`. It is a website client and must read exactly like `website`.
 */
const PORTAL = { crm: "ready", calendar: "ready", messaging: "not-on-plan" };
const SHAPES = [
  ["website", { plan: "website" }, PORTAL],
  ["legacy web-only", { plan: "starter", receptionistMode: "declined" }, PORTAL],
  ["starter", { plan: "starter" }, PORTAL],
  ["growth", { plan: "growth" }, { crm: "ready", calendar: "ready", messaging: "ready" }],
  ["enterprise", { plan: "enterprise" }, { crm: "ready", calendar: "ready", messaging: "ready" }],
];

for (const [name, overrides, expected] of SHAPES) {
  test(`tier matrix: ${name} on a live site`, () => {
    const s = site(overrides);
    for (const feature of ["crm", "calendar", "messaging"]) {
      assert.equal(stateOf(s, feature), expected[feature], `${name} ${feature}`);
    }
  });
}

// ── crm and calendar: every plan ────────────────────────────────────────────

test("crm on starter is ready for every receptionist mode", () => {
  for (const mode of ["forwarded", "published", "declined", undefined]) {
    assert.equal(stateOf(site({ plan: "starter", receptionistMode: mode }), "crm"), "ready", String(mode));
  }
});

test("crm and calendar wait for the site to be live, on every plan", () => {
  for (const plan of ["website", "starter", "growth", "enterprise"]) {
    for (const status of ["pending-onboarding", "building"]) {
      for (const feature of ["crm", "calendar"]) {
        assert.equal(stateOf(site({ plan, status }), feature), "pending-build", `${plan} ${status} ${feature}`);
      }
    }
  }
});

test("crm does NOT require an airtable base — it holds web leads too", () => {
  assert.equal(stateOf(site({ airtableBaseId: null }), "crm"), "ready");
});

test("entitlement outranks build status, so a Pro site mid-build hears the truth about texting", () => {
  assert.equal(stateOf(site({ plan: "website", status: "building" }), "messaging"), "not-on-plan");
  assert.equal(stateOf(site({ plan: "starter", status: "building" }), "messaging"), "not-on-plan");
});

test("calendar needs no stored id and no campaign", () => {
  const bare = { slug: "bare", plan: "website", status: "live", addedAt: NOW, a2pStatus: "none" };
  assert.equal(stateOf(bare, "calendar"), "ready");
});

// ── leads: every tier, no required id ───────────────────────────────────────

test("leads is ready on every tier once live, including web-only", () => {
  for (const plan of ["starter", "growth", "enterprise"]) {
    assert.equal(stateOf(site({ plan }), "leads"), "ready", plan);
  }
  const webOnly = site({ plan: "starter", receptionistMode: "declined", airtableBaseId: null });
  assert.equal(stateOf(webOnly, "leads"), "ready");
});

test("leads needs no stored id — a bare live site is enough", () => {
  const bare = {
    slug: "bare",
    plan: "starter",
    status: "live",
    addedAt: NOW,
  };
  assert.equal(stateOf(bare, "leads"), "ready");
});

test("leads still waits for the site to be live", () => {
  assert.equal(stateOf(site({ status: "pending-onboarding" }), "leads"), "pending-build");
});

// ── messaging: crm + a verified campaign ────────────────────────────────────

test("messaging is not on plan for Starter + AI, regardless of a2p", () => {
  assert.equal(stateOf(site({ plan: "starter", a2pStatus: "verified" }), "messaging"), "not-on-plan");
});

test("growth messaging is connecting until the campaign verifies, then ready", () => {
  for (const a2p of ["none", "brand-pending", "campaign-pending", undefined]) {
    assert.equal(stateOf(site({ a2pStatus: a2p }), "messaging"), "connecting", String(a2p));
  }
  assert.equal(stateOf(site({ a2pStatus: "verified" }), "messaging"), "ready");
});

test("a failed registration reads as connecting, not a new state", () => {
  // Deliberate: FeatureAvailability has exactly four variants and every consumer switches
  // exhaustively. A failed registration is an operator problem, surfaced in the console.
  assert.equal(stateOf(site({ a2pStatus: "failed" }), "messaging"), "connecting");
});

test("messaging is ready only when growth+ and verified", () => {
  assert.equal(stateOf(site({ plan: "growth", a2pStatus: "verified" }), "messaging"), "ready");
  assert.equal(stateOf(site({ plan: "enterprise", a2pStatus: "verified" }), "messaging"), "ready");
});

test("not-applicable is not verified — it must never unlock messaging", () => {
  assert.equal(stateOf(site({ a2pStatus: "not-applicable" }), "messaging"), "connecting");
});

// ── the existing gates must not regress ─────────────────────────────────────

test("calls is unchanged: web-only is excluded, a missing base is connecting", () => {
  const webOnly = site({ plan: "starter", receptionistMode: "declined" });
  assert.equal(stateOf(webOnly, "calls"), "not-on-plan");
  assert.equal(stateOf(site({ airtableBaseId: null }), "calls"), "connecting");
  assert.equal(stateOf(site({ plan: "starter" }), "calls"), "ready");
});

test("siteFeatures returns all eight features", () => {
  const all = siteFeatures(site());
  assert.deepEqual(Object.keys(all).sort(), [
    "calendar", // v1.47.0
    "calls",
    "crm",
    "leads",
    "messaging",
    "pastCalls", // v1.46.0
    "performance",
    "traffic",
  ]);
});
