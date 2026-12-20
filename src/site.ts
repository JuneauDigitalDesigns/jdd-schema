/**
 * Canonical page-content schema — the single source of truth for the JDD
 * over-the-wire contract. Extracted from jdd-ops/console/src/data/site.ts (the
 * superset: it carries `overrides`, `ElementStyle`, and the AI-agent extension
 * fields the agency mirror lacked).
 *
 * Schema v2.1 — aligned with Variation D (Conversion) design.
 *
 * NOTE: the *text* of these interfaces is mirrored in ./site-types-source.ts as
 * SITE_TYPES_SOURCE so generated client repos can inline it and stay
 * dependency-free (see that file). Keep the two in sync.
 */

import type { BrandDirection } from "./brand-direction.js";
import type { CopyBrief } from "./copy-brief.js";
import type { ProfileKind, ReviewSource } from "./profiles.js";

export interface NavItem {
  label: string;
  href: string;
}

/** A labeled hyperlink used in footer columns, social links, and legal links. */
export interface FooterLink {
  label: string;
  href: string;
}

export interface Pillar {
  k: string; // icon key e.g. "shield" | "clock" | "tag" | "star", or legacy badge number "01"
  t: string; // title
  d: string; // one-sentence description
  icon?: string; // v1.5.0: explicit icon-registry key; falls back to `k` when unset
}

export interface Stat {
  n: string; // numeric value e.g. "96%"
  l: string; // label e.g. "Repeat-client rate"
}

export interface ServiceItem {
  n: string;    // "01", "02", …
  t: string;    // service name
  d: string;    // description (≤ 120 chars)
  tag: string;  // category badge
  icon?: string; // v1.5.0: explicit icon-registry key; falls back to `tag` lookup when unset
  image?: { url: string; alt: string } | null; // optional preview image
  detail?: string; // v2.2: 2–3 sentence expansion shown when the card is opened on the Services page
  // vertical-templates-v1 (2026-10-28, car-detailing): a client-supplied "starting at" price.
  // Price is a fact about the business (PLAN D4/D15), never generated. Absent → the card's
  // footer shows the tag only, never "$0" or "Call for pricing" (PLAN D5).
  priceFrom?: string | null;
  // v1.32.0 (service pages, 2026-11-10): facts about THIS service, client-supplied (onboarding
  // form or console intake), never generated. Absent/empty → that block is omitted on the
  // service's page (PLAN D5) and the console intake lists it as still to do.
  included?: string[];     // what the service includes, one short item each
  typicalJobs?: string[];  // the jobs/problems it handles, in the customer's words
  areas?: string[];        // towns for THIS service, exact strings from extensions.serviceArea. None → no areas block, no fallback
  brands?: string[];       // brands for this service; each also appears in extensions.brandsCarried
  duration?: string | null; // how long the job usually takes, in the client's words ("Half a day"). Feeds page.expect; never generated, not a gate fact
  // v1.34.0 (local SEO, 2026-11-12): client-supplied, never generated, not gate facts.
  priceFactors?: string[];  // Q5 "What makes this job cost more or less?": what changes the price, never a price
  typicalVisit?: string[];  // Q6 (console only, the operator enters it): what happens on a typical visit, in the client's words
  slug?: string;          // /services/<slug>. Stored once (first tag or export), never re-derived, so a rename keeps the URL
  page?: ServicePageCopy;  // generated copy for the service's own page (console copywriter)
}

/** v1.32.0: generated copy for one service's own page. Its header + SEO live in
 *  `subpages['services/<slug>']`, like every other subpage. */
export interface ServicePageCopy {
  intro: string;      // answer-first, 2-3 sentences
  expect?: string[];  // what to expect, only from stated facts
  faq: FaqItem[];
  // v1.50.0: the console's service-page copy (since 2026-11-11), which every trade's service
  // detail renders. Without them a generated site.ts failed the client repo's type check.
  body?: string[];          // "About {service}" paragraphs
  includedNotes?: string[]; // one line per `included` item, same order; "" when unknown
  signNotes?: string[];     // one line per `typicalJobs` item, same order; "" when unknown
}

export interface Project {
  t: string;       // project title
  loc: string;     // city, state
  yr: string | null;      // year delivered
  scope: string;   // project type / category
  size: string;    // scale e.g. "240,000 sqft" or "18-unit building"
  caption: string; // image caption / placeholder label
  image?: { url: string; alt: string } | null; // optional card image
  service?: string; // v1.32.0: slug of the service this job belongs to (a real job photo for its page)
  town?: string;    // v1.34.0: Q1 "Which town was this job in?", exactly as extensions.serviceArea spells it. Never guessed
  before?: { url: string; alt: string } | null; // v1.41.0: the same job before the work; `image` is the after
}

export interface Testimonial {
  q: string;        // quote text
  a: string;        // author name
  r: string;        // role
  company?: string | null; // company or location (optional, shown as secondary line)
  stars: number;    // 1–5
  // v1.32.0 (2026-11-10): provenance of a REAL review. A review is a customer's own words, entered
  // from a profile or sent by the client; the copywriter never writes one.
  source?: ReviewSource;  // where it came from
  sourceUrl?: string;     // link to the review itself, when public
  date?: string;          // ISO date (YYYY-MM-DD or YYYY-MM)
  service?: string;       // slug of the service it is about, if any
  town?: string;          // v1.34.0: the town the review is from, exactly as extensions.serviceArea spells it (console, operator-set)
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface FooterCol {
  h: string;           // column heading
  links: FooterLink[]; // v2.1: was string[]
}

export interface HeroContent {
  eyebrow: string;
  headline: string;
  headlineEmphasis: string | null; // substring of headline to render in accent color; null → no highlight
  sub: string;
  formLabel: string;
  formNote?: string;               // v1.44.0: the line under the lead form's heading, editable per site; absent → the catalog's default
  placeholder: string;
  cta: string;
  secondaryCta: string;            // ghost link below form
  trust: string;
  badge: string | null;            // null → omit hero badge
  frictionReducers: string[];      // bullets under form; empty → omit
  heroBullets: Array<{ value: string; label: string }>;
}

export interface AboutContent {
  eyebrow: string;
  title: string;
  body: string;
  story?: string[]; // v2.2: multi-paragraph company story for the dedicated About page
  pillars: Pillar[];
  stats: Stat[];
  // vertical-templates-v1 (2026-10-28, lawn-care's season rail): a seasonal service programme,
  // sibling to `stats` because the two can render in the same template slot (PLAN D14). Client-
  // supplied only — we do not describe a season's service the client doesn't actually offer.
  // null/empty → the rail is not rendered (PLAN D5), never an invented programme.
  seasons?: { key: string; label: string; body: string }[] | null;
}

export interface ServicesContent {
  eyebrow: string;
  title: string;
  sub: string;
  items: ServiceItem[];
}

export interface WorkContent {
  eyebrow: string;
  title: string;
  sub: string;
  projects: Project[];
  hidden: boolean; // true → hide section entirely
}

export interface TestimonialsContent {
  eyebrow: string;
  title: string;
  items: Testimonial[];
}

export interface FaqContent {
  eyebrow: string;
  title: string;
  sub: string;     // explanatory line under title
  items: FaqItem[];
}

export interface FinalCtaContent {
  eyebrow: string;
  headline: string;
  headlineEmphasis: string | null; // substring of headline to render in accent/gold; null → no highlight
  sub: string;
  cta: string;
  secondary: string | null; // null → omit "Or call…" line
  frictionReducers: string[];
}

export interface FooterContent {
  blurb: string;
  cols: FooterCol[];
  social: FooterLink[];    // v2.1: was string[]
  legalLinks: FooterLink[];
  legal: string;
}

export interface BrandPalette {
  accent:    string;
  accentFg?: string;   // text drawn on accent bg — defaults to "#ffffff"
  accent2?:  string;   // secondary/structural accent (cool steel/navy): accent bars, dividers, depth. Derived from the ink hue when unset.
  bg:        string;
  bgSoft:    string;
  ink:       string;
  inkSoft:   string;
  rule:      string;
}

export interface BrandTypography {
  fontSans:           string;
  fontHeading:        string;
  headingWeight:      number;
  bodyWeight:         number;
  headingTracking?:   string;
  headingLineHeight?: number;
}

export interface BrandContent {
  name:        string;
  short:       string;
  long:        string;
  established: string | null;
  tagline:     string;
  phone:       string;
  phoneHref:   string;
  email:       string;
  address:     string;
  license:     string | null;
  palette:     BrandPalette;
  typography:  BrandTypography;
}

export interface ElementStyle {
  color?: string;      // hex
  fontSize?: number;   // px
  fontWeight?: number; // 300–800
}

/** Per-section visual override (an override LAYER on the global brand palette/typography).
 *  Only the slots set here differ from global; text/ink stay global and are auto-derived. */
export interface SectionStyle {
  accent?:        string; // hex — per-section accent override
  accent2?:       string; // hex — per-section secondary-accent override
  bg?:            string; // hex — per-section background override
  bgSoft?:        string; // hex — per-section soft/alt background override
  headingWeight?: number; // 300–800
  scale?:         number; // section zoom, 0.85–1.2 (1 = unchanged)
}

export interface SeoContent {
  title: string;
  description: string;
  canonical: string;
  facebookPixelId: string | null;
}

export interface ExtensionsContent {
  trustBadges: string[] | null;
  reviewBadge: {
    rating: number;
    count: number;
    url: string;
  } | null;
  contactDetails: {
    address: string;
    mapsUrl: string | null;
  } | null;
  hours: Record<string, string> | null;
  bookingUrl: string | null;
  portalUrl: string | null;
  // Optional first name for the AI phone agent's persona (e.g. "Mia"). When
  // absent, onboard.js's prompt generator picks one and uses it consistently.
  agentName?: string | null;
  // Optional list of towns the business serves, used verbatim by the AI agent's
  // service-area section. When absent, it falls back to the city from `address`
  // plus "the surrounding area".
  serviceArea?: string[] | null;
  // v2.5 (decision 29): the specifics that keep a site from reading as AI-made, collected from
  // intake and never invented (a blank is flagged in _meta.missing_fields, not filled).
  ownerName?: string | null;        // About page + owner-photo caption
  brandsCarried?: string[] | null;  // equipment brands installed/serviced; also fed to trust.logos
  responseTime?: string | null;     // client's own words, e.g. "under 60 minutes"
  // vertical-templates-v1 (2026-10-28): client-supplied only, never generated — a promise to the
  // client's own customers (offerBadge) or a fact about the business (serviceRadiusMiles), not
  // copy we originate. Absent → the template hides the slot (PLAN D5), never a default.
  offerBadge?: string | null;          // promotional ribbon text, e.g. "First mow free" (lawn-care)
  serviceRadiusMiles?: string | null;  // mobile-service radius, e.g. "25" (car-detailing)
  // v1.32.0 (2026-11-10, SEO + service pages): all client-supplied, never generated.
  serviceAreaBusiness?: boolean | null;          // true → the street address appears nowhere on the site; null = not asked
  customerQuestions?: CustomerQuestion[] | null; // questions customers really ask; the copywriter uses them first
  profiles?: ProfileLink[] | null;               // the business's own profiles (GBP = kind "google"); footer + sameAs
  // v1.34.0 (local SEO, 2026-11-12): never generated.
  topTowns?: string[] | null;    // Q2 "Which towns do you get the most work from?": up to 3, as extensions.serviceArea spells them
  townNotes?: TownNote[] | null; // operator-researched facts about a town (codes, permits), each with its source (L9)
  // v1.43.0: the operator's tick in the console's intake (Business step, under License). True, the
  // site says "Licensed & insured"; false or unset, it says "Licensed". Never generated.
  insured?: boolean | null;
}

/** v1.34.0: a fact about one town that the operator looked up. It counts toward the town's page
 *  and may be shown there only with its source link; it is never generated (L9). */
export interface TownNote {
  town: string;      // exactly as extensions.serviceArea spells it
  text: string;      // the fact, in plain words
  sourceUrl: string; // where it came from (required): an https:// link
}

/** v1.32.0: a question the client's customers really ask, with the client's own answer (may be
 *  blank). `service` is a service slug when the question is about one service. */
export interface CustomerQuestion {
  q: string;
  a: string;
  service?: string;
}

/** v1.32.0: one of the business's own profiles on another site. Only profiles that exist. */
export interface ProfileLink {
  kind: ProfileKind;
  url: string;
  label?: string;
}

export interface SiteImages {
  hero:         { portrait?: string; slides?: Array<{ url: string; alt: string }> };
  about:        { feature?: string };
  testimonials: { avatars?: string[] };
  /** v1.51.0: the owner's photo, beside their name. The client's own or nothing: never stock. */
  owner?:       { portrait?: string };
  /** v1.51.0: the crew at work, or the truck with the name on it. The client's own or nothing. */
  crew?:        { photo?: string };
  /** v1.42.0: the nav's MONOGRAM, a square mark. Optional: with none the nav shows the name alone. */
  nav?:         { logoImage?: string };
  /** The footer's WORDMARK (since v1.42.0; before it, the one logo every nav and footer drew). */
  footer:       { logoImage?: string };
}

export interface ContentMeta {
  schema_version: string;
  generated_at: string;
  variation: "D";
  is_placeholder: boolean;
  missing_fields: string[];
  /** Dotted paths of image slots filled with placeholder stock at export, e.g.
   *  "images.about.feature". Lets a re-export re-evaluate its own output, and lets
   *  downstream tooling tell a placeholder photo from a real client one. */
  placeholder_images?: string[];
  /** v2.4: original image URL -> localized "/img/<hash>" base, written by the export image
   *  pipeline when it fetches and re-emits an image into the client repo's /public. The hash
   *  carries no provenance, so this map is the only thing that can tell a localized placeholder
   *  (one whose original URL was curated stock) from a localized real client photo on re-export.
   *  Merged (never replaced) across exports so a slot localized earlier keeps its entry. */
  local_images?: Record<string, string>;
  selectedPlan: "website" | "starter" | "growth" | "enterprise";
  siteIndex?: number;       // 1-based; set for Enterprise sites only
  siteCount?: number;       // total cluster size; set for Enterprise sites only
  siblingSlugs?: string[];  // other slug names in the same Enterprise cluster
  formMode?: "basic" | "detailed";   // onboarding mode the client selected
  scrapeExistingWebsite?: boolean;   // client asked to scrape an existing site (studio acts on this)
  scrapeWebsiteDomain?: string;      // domain to scrape, prefilled in the studio scrape panel
  brandDirection?: BrandDirection;   // v1.1: client's brand guidance → copywriter `details`
  industry?: string;                 // v1.16: client's industry pick → console copywriter vertical
  copyBrief?: CopyBrief;              // v1.19: the console Brief stage's saved inputs, operator-only
}

/** v2.2: the lightweight header that opens a non-home page (services, about, contact, …). */
export interface PageHeaderContent {
  eyebrow: string;
  title: string;
  sub: string;
  cta: { label: string; href: string } | null; // null → omit the button
}

/** v1.34.0: one town page that exists. Export-written. */
export interface AreaPageRef {
  town: string;     // exactly as extensions.serviceArea spells it
  slug: string;     // /areas/<slug> (townSlug)
  spokes: string[]; // service slugs with an approved spoke here (/areas/<slug>/<service>); [] until Phase 3
}

/** v1.34.0: generated copy for one town page and its spokes. */
export interface AreaPageCopy {
  intro: string;                               // 2 sentences, answer first, the town named once
  spokes?: Record<string, { intro: string }>;  // keyed by service slug; only for listed spokes
}

/** v2.2: per-subpage content, keyed by route in SiteContent.subpages. Carries the page
 *  header copy and that page's own SEO. Home has no entry (it uses `hero` + site-level `seo`). */
export interface SubpageContent {
  header: PageHeaderContent;
  seo:    { title: string; description: string };
}

export interface SiteContent {
  brand:        BrandContent;
  nav:          NavItem[];
  announcement: string | null;
  trust:        { label: string; logos: string[] };
  hero:         HeroContent;
  about:        AboutContent;
  services:     ServicesContent;
  work:         WorkContent;
  testimonials: TestimonialsContent;
  faq:          FaqContent;
  finalCta:     FinalCtaContent;
  footer:       FooterContent;
  seo:          SeoContent;
  /** v2.2: per-route content for non-home pages (header + per-page SEO), keyed by route
   *  ("services", "about", "contact", optional 5th). Undefined for legacy single-page sites. */
  subpages?:    Record<string, SubpageContent>;
  /** v1.32.0: slugs of the services that have their own page (/services/<slug>), written by the
   *  console export from the composition, like `nav`. Routing, not client data. Menus, cards,
   *  related links and the footer link a service here only when its slug is listed. */
  servicePages?: string[] | null;
  /** v1.34.0: the town pages that exist (/areas/<slug>), written by the console export from the
   *  composition, like `servicePages`. Routing, not client data: a town or spoke is linked only
   *  when it is listed here. The main city is never listed (L4). */
  areaPages?: AreaPageRef[] | null;
  /** v1.34.0: generated copy for the town pages, keyed by town slug (console copywriter). Only
   *  the intros are generated; every other block renders from tagged facts, so it never counts
   *  toward the 40% local share. Header and SEO live in subpages['areas/<slug>'] as for any page. */
  areaCopy?: Record<string, AreaPageCopy> | null;
  extensions:   ExtensionsContent;
  images:       SiteImages;
  _meta:        ContentMeta;
  /** Per-element visual overrides, keyed by the same dotted path <E p="…"> uses.
   *  Nested tree mirroring content paths; leaves are ElementStyle. */
  overrides?:   Record<string, unknown>;
  /** Per-section visual overrides, keyed by stable section id (body sections) or
   *  'nav'/'footer' (chrome). Additive: absent = pre-v2.3 behavior (global palette only). */
  sectionStyles?: Record<string, SectionStyle>;
}

/** @deprecated Use BrandContent */
export type Brand = BrandContent;
