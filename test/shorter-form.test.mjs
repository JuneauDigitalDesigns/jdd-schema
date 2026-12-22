// v1.52.0 (Xander, 2026-12-22): the shorter onboarding form. One list of photos, each saying what it
// shows; the owner's photo, story and insurance answer; and two answers for JDD only, which must
// never reach a site, because every SiteContent field is written into the client's repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { INDUSTRY_MENUS, mapBrandIntakeToIntake, qualifiesForServicePage, zBrandIntakeSubmission, zIntake } from "../dist/index.js";

const photo = (n, extra = {}) => ({ url: `https://x.public.blob.vercel-storage.com/p${n}.jpg`, filename: `p${n}.jpg`, alt: "", ...extra });
const direction = (extra = {}) => ({ differentiators: "Free estimates", targetCustomer: "Homeowners", vibe: [], tone: ["Warm"], adjectives: [], references: "", forbidden: "", ...extra });
const sub = (extra = {}) => ({
  selectedPlan: "growth",
  receptionistMode: "forwarded",
  brandName: "Ridgeline Heating & Air",
  email: "marcus@ridgelineair.com",
  phone: "(407) 555-0142",
  address: "2140 Edgewater Dr, Orlando, FL 32804",
  industry: "hvac",
  serviceArea: "Orlando\nWinter Park",
  serviceList: [
    { name: "AC Repair", tag: "Cooling", included: ["Diagnosis", "Written price", "Clean up"] },
    { name: "Furnace Repair", tag: "Heating" },
  ],
  brandDirection: direction(),
  palette: { mode: "preset", presetId: "slate-amber" },
  hasLogo: false,
  images: { heroSlides: [] },
  existingWebsiteUrl: "",
  ...extra,
});
/** Through the validator first: an undeclared key would be dropped there with no error. */
const map = (extra) => mapBrandIntakeToIntake(zBrandIntakeSubmission.parse(sub(extra)));
const site = (extra) => map(extra).sites[0];

test("a photo that names a service is that service's job photo, with its town, year, words and before photo", () => {
  const before = { url: "https://x.public.blob.vercel-storage.com/b1.jpg", filename: "b1.jpg", alt: "" };
  const x = site({ images: { heroSlides: [photo(1, { service: "ac repair", town: "winter park", year: "2026", alt: "New heat pump", before }), photo(2)] } });
  const ac = x.services.items[0];
  assert.equal(x.work.projects.length, 1);
  const [job] = x.work.projects;
  assert.equal(job.service, ac.slug);
  assert.equal(job.town, "Winter Park");
  assert.equal(job.yr, "2026");
  assert.equal(job.caption, "New heat pump");
  assert.equal(job.before.url, before.url);
  assert.equal(ac.image.url, photo(1).url, "the first is the service's own picture");
  assert.equal(x.images.hero.slides.length, 2, "every photo is still available to the hero");
  assert.equal(qualifiesForServicePage(x, 0), true, "a job photo counts toward the service's own page");
});

test("an older form's per-service photos still work, and the same upload never counts twice", () => {
  const list = [{ name: "AC Repair", tag: "", photos: [photo(1)] }];
  const x = site({ serviceList: list, images: { heroSlides: [photo(1, { service: "AC Repair" }), photo(2, { service: "AC Repair" })] } });
  assert.deepEqual(x.work.projects.map((p) => p.image.url), [photo(1).url, photo(2).url]);
});

test("a photo of something else keeps its town, year and words; one with nothing said is only a photo", () => {
  const x = site({ images: { heroSlides: [photo(1, { year: "2025" }), photo(2, { alt: "Our shop" }), photo(3), photo(4, { town: "Tampa" }), photo(5, { service: "Roofing", town: "Orlando" })] } });
  assert.deepEqual(x.work.projects.map((p) => [p.image.url, p.yr, p.caption, p.town ?? ""]), [
    [photo(1).url, "2025", "Ridgeline Heating & Air", ""],
    [photo(2).url, null, "Our shop", ""],
    [photo(5).url, null, "Orlando", "Orlando"],
  ]);
  assert.ok(x._meta.missing_fields.includes("work.projects.0.caption"), "a caption the client didn't write is flagged");
});

test("a year is kept only when it is one", () => {
  const yr = (year) => site({ images: { heroSlides: [photo(1, { town: "Orlando", year })] } }).work.projects[0].yr;
  assert.equal(yr(" 2024 "), "2024");
  assert.equal(yr("last summer"), null);
  assert.equal(yr("20244"), null);
});

test("the owner's photo and story, the crew photo and the insurance answer reach the site's own fields", () => {
  const x = site({
    insured: true,
    ownerStory: "I started with one truck.\n\nNow there are four of us.",
    images: { heroSlides: [], ownerPhoto: photo(8), crewPhoto: photo(9) },
  });
  assert.equal(x.images.owner.portrait, photo(8).url);
  assert.equal(x.images.crew.photo, photo(9).url);
  assert.deepEqual(x.about.story, ["I started with one truck.", "Now there are four of us."]);
  assert.equal(x.extensions.insured, true);
  assert.equal(site({ insured: false }).extensions.insured, false);
  const blank = site();
  assert.equal("insured" in blank.extensions, false, "unanswered is absent, never false");
  assert.equal("story" in blank.about, false);
  assert.equal(blank.images.owner, undefined);
  for (const p of ["extensions.insured", "about.story", "images.owner.portrait", "images.crew.photo"]) {
    assert.ok(blank._meta.missing_fields.includes(p), p);
    assert.ok(!x._meta.missing_fields.includes(p), p);
  }
});

test("the first-ring phone and the web address answer stay on the envelope, never on a site", () => {
  const intake = map({ ringFirstPhone: "(407) 555-0199", webAddressManager: "someone-else" });
  const parsed = zIntake.parse(JSON.parse(JSON.stringify(intake)));
  assert.equal(parsed.ringFirstPhone, "(407) 555-0199");
  assert.equal(parsed.webAddressManager, "someone-else");
  assert.doesNotMatch(JSON.stringify(intake.sites), /555-0199|someone-else/);
  const plain = map();
  assert.equal("ringFirstPhone" in plain, false);
  assert.equal("webAddressManager" in plain, false);
  assert.equal(zBrandIntakeSubmission.safeParse(sub({ webAddressManager: "my nephew" })).success, false);
});

test("an Enterprise extra site takes what it left blank from the primary", () => {
  const extra = { brandName: "Ridgeline North", brandShort: "", email: "", phone: "", address: "9 Oak St, Winter Park, FL", businessHours: "", serviceList: [], palette: { mode: "preset", presetId: "slate-amber" }, brandDirection: direction({ differentiators: "Same-day service", targetCustomer: "", tone: [] }) };
  const [, x] = map({
    selectedPlan: "enterprise",
    businessHours: "Mon to Fri, 8am to 5pm",
    insured: true,
    images: { heroSlides: [], ownerPhoto: photo(8) },
    serviceList: [{ name: "AC Repair", tag: "Cooling", included: ["Diagnosis"], areas: ["Orlando"], photos: [photo(1)] }],
    additionalSites: [extra],
  }).sites;
  assert.deepEqual(x.services.items.map((s) => [s.t, s.included]), [["AC Repair", ["Diagnosis"]]]);
  assert.equal(x.services.items[0].areas, undefined, "towns belong to the primary's own service");
  assert.equal(x.work.projects.length, 0, "and so do its job photos");
  assert.deepEqual(x.extensions.hours, { all: "Mon to Fri, 8am to 5pm" });
  assert.equal(x._meta.industry, "hvac", "without it the console can't tell the trade");
  assert.equal(x._meta.brandDirection.differentiators, "Same-day service", "its own answer wins");
  assert.equal(x._meta.brandDirection.targetCustomer, "Homeowners");
  assert.deepEqual(x._meta.brandDirection.tone, ["Warm"]);
  assert.equal(x.images.owner.portrait, photo(8).url);
  assert.equal(x.extensions.insured, true);
});

test("the seasonal programs an HVAC client can tap, word for word (N16)", () => {
  const taps = INDUSTRY_MENUS.find((m) => m.id === "hvac").seasonalPrograms.map((s) => `${s.label} ${s.body}`);
  assert.deepEqual(taps, ["Spring AC tune-ups", "Fall heating tune-ups"]);
});
