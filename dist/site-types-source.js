/**
 * SITE_TYPES_SOURCE — the raw TypeScript text of the SiteContent interface tree.
 *
 * Generated client repos must be self-contained (no @jdd/schema dependency on
 * their own Vercel deploy). The console's export.ts inlines THIS string ahead of
 * the serialized `export const CONTENT` so each client repo's src/data/site.ts
 * defines its own local `SiteContent` type. (R3 in the redesign plan.)
 *
 * Keep this identical to the interface declarations in ./site.ts. A drift test
 * (test/site-types-source.test.mjs) asserts every `export interface` name here
 * also exists in ./site.ts.
 */
export const SITE_TYPES_SOURCE = `/**
 * Single source of truth for all page content.
 * Schema v2.1 — aligned with Variation D (Conversion) design.
 */

// ─── TypeScript interfaces ────────────────────────────────────────────────────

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
  icon?: string; // v1.5.0: explicit icon-registry key; falls back to k when unset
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
  icon?: string; // v1.5.0: explicit icon-registry key; falls back to tag lookup when unset
  image?: { url: string; alt: string } | null; // optional preview image
  detail?: string; // v2.2: 2–3 sentence expansion shown when the card is opened on the Services page
  priceFrom?: string | null;
  included?: string[];     // v1.32.0: what the service includes (client-supplied)
  typicalJobs?: string[];  // jobs/problems it handles, in the customer's words
  areas?: string[];        // towns for THIS service; none → no areas block
  brands?: string[];       // brands for this service
  duration?: string | null; // how long the job usually takes, in the client's words
  priceFactors?: string[];  // v1.34.0: what changes the price (client), never a price
  typicalVisit?: string[];  // v1.34.0: what happens on a typical visit (console, client's words)
  slug?: string;          // /services/<slug>, stored once, never re-derived
  page?: ServicePageCopy;  // generated copy for the service's own page
}

export interface ServicePageCopy {
  intro: string;
  expect?: string[];
  faq: FaqItem[];
  body?: string[];          // v1.50.0: "About {service}" paragraphs
  includedNotes?: string[]; // one line per included item, same order
  signNotes?: string[];     // one line per typicalJobs item, same order
}

export interface Project {
  t: string;       // project title
  loc: string;     // city, state
  yr: string | null;      // year delivered
  scope: string;   // project type / category
  size: string;    // scale e.g. "240,000 sqft" or "18-unit building"
  caption: string; // image caption / placeholder label
  image?: { url: string; alt: string } | null; // optional card image
  service?: string; // v1.32.0: slug of the service this job belongs to
  town?: string;    // v1.34.0: the town of this job, as extensions.serviceArea spells it
  before?: { url: string; alt: string } | null; // v1.41.0: the same job before the work; image is the after
}

export interface Testimonial {
  q: string;        // quote text
  a: string;        // author name
  r: string;        // role
  company?: string | null; // company or location (optional, shown as secondary line)
  stars: number;    // 1–5
  source?: "google" | "yelp" | "facebook" | "client" | "other"; // v1.32.0: where the real review came from
  sourceUrl?: string;     // link to the review, when public
  date?: string;          // ISO date
  service?: string;       // slug of the service it is about
  town?: string;          // v1.34.0: the town the review is from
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
  agentName?: string | null;
  serviceArea?: string[] | null;
  // v2.5 (decision 29): the specifics that keep a site from reading as AI-made. Collected from
  // intake and never invented — a blank is flagged in _meta.missing_fields, not filled.
  ownerName?: string | null;        // About page + owner-photo caption
  brandsCarried?: string[] | null;  // equipment brands installed/serviced; also feeds trust.logos
  responseTime?: string | null;     // client's own words, e.g. "under 60 minutes"
  offerBadge?: string | null;          // promotional ribbon text, e.g. "First mow free" (lawn-care)
  serviceRadiusMiles?: string | null;  // mobile-service radius, e.g. "25" (car-detailing)
  serviceAreaBusiness?: boolean | null;          // v1.32.0: true → no street address anywhere on the site
  customerQuestions?: CustomerQuestion[] | null; // questions customers really ask
  profiles?: ProfileLink[] | null;               // the business's own profiles; footer + sameAs
  topTowns?: string[] | null;    // v1.34.0: up to 3 towns the client gets the most work from
  townNotes?: TownNote[] | null; // v1.34.0: operator facts about a town, each with its source
  insured?: boolean | null;       // v1.43.0: the operator's intake tick; true → "Licensed & insured", never generated
}

export interface TownNote {
  town: string;
  text: string;
  sourceUrl: string; // required
}

export interface CustomerQuestion {
  q: string;
  a: string;
  service?: string;
}

export interface ProfileLink {
  kind: "google" | "facebook" | "yelp" | "bbb" | "angi" | "nextdoor" | "instagram" | "linkedin" | "youtube" | "tiktok" | "x" | "other";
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
  placeholder_images?: string[];
  // v2.4: original image URL -> localized "/img/<hash>" base, written by the export image
  // pipeline. Merged across exports, never replaced.
  local_images?: Record<string, string>;
  selectedPlan: "website" | "starter" | "growth" | "enterprise";
  siteIndex?: number;
  siteCount?: number;
  siblingSlugs?: string[];
  formMode?: "basic" | "detailed";
  scrapeExistingWebsite?: boolean;
  scrapeWebsiteDomain?: string;
  brandDirection?: {
    differentiators: string;
    targetCustomer: string;
    vibe: string[];
    tone: string[];
    adjectives: string[];
    references: string;
    forbidden: string;
  };
  industry?: string;
  copyBrief?: unknown;
}

/** v2.2: the lightweight header that opens a non-home page (services, about, contact, …). */
export interface PageHeaderContent {
  eyebrow: string;
  title: string;
  sub: string;
  cta: { label: string; href: string } | null; // null → omit the button
}

export interface AreaPageRef {
  town: string;     // as extensions.serviceArea spells it
  slug: string;     // /areas/<slug>
  spokes: string[]; // service slugs with an approved spoke here
}

export interface AreaPageCopy {
  intro: string;
  spokes?: Record<string, { intro: string }>; // keyed by service slug
}

/** v2.2: per-subpage content, keyed by route in SiteContent.subpages. Carries the page
 *  header copy and that page's own SEO. Home has no entry (it uses hero + site-level seo). */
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
  servicePages?: string[] | null; // v1.32.0: slugs of services with their own page (export-written)
  areaPages?: AreaPageRef[] | null;               // v1.34.0: town pages that exist (export-written)
  areaCopy?: Record<string, AreaPageCopy> | null; // v1.34.0: generated town-page intros, by town slug
  extensions:   ExtensionsContent;
  images:       SiteImages;
  _meta:        ContentMeta;
  overrides?:   Record<string, unknown>;
  /** Per-section visual overrides, keyed by stable section id (body sections) or
   *  'nav'/'footer' (chrome). Additive: absent = pre-v2.3 behavior (global palette only). */
  sectionStyles?: Record<string, SectionStyle>;
}

/** @deprecated Use BrandContent */
export type Brand = BrandContent;
`;
//# sourceMappingURL=site-types-source.js.map