// v1.51.0 (Xander, 2026-12-20): two photo places of the business's own proof, the owner and the
// crew or truck. The plan "templates built on their own proof": a site shows the people who come
// to the door, never a stock stand-in for them. Stock may fill only the home hero ("Hero only,
// labelled", 2026-12-20), so these places carry the client's photo or nothing.
//
// Both are optional: a site made before this has neither and draws neither.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE_TYPES_SOURCE } from "../dist/index.js";

test("the site types carry an owner photo and a crew or truck photo, both optional", () => {
  assert.match(SITE_TYPES_SOURCE, /owner\?:\s*\{ portrait\?: string \}/);
  assert.match(SITE_TYPES_SOURCE, /crew\?:\s*\{ photo\?: string \}/);
});

test("a site without them still type-checks as SiteImages (the fields are optional)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/site.ts", import.meta.url), "utf8");
  const block = src.slice(src.indexOf("export interface SiteImages"), src.indexOf("export interface ContentMeta"));
  assert.match(block, /owner\?:\s*\{ portrait\?: string \}/);
  assert.match(block, /crew\?:\s*\{ photo\?: string \}/);
});
