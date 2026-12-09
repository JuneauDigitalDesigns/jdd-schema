// v1.50.0 (2026-12-09): ServicePageCopy carries the console's service-page copy.
//
// Since 2026-11-11 the console's copywriter writes `body`, `includedNotes` and `signNotes` onto
// each `services.items[].page`, and every trade's service detail renders them. This type never
// gained them. The console only got past it with a cast; the export inlines SITE_TYPES_SOURCE as
// the client repo's types, so the first export of freshly generated copy failed `next build`:
//
//   ./src/data/site.ts:576:11
//   Type error: Object literal may only specify known properties, and '"body"' does not exist in
//   type 'ServicePageCopy'.
//
// So this compiles the mirror exactly as a client repo does, with a page carrying all three.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { SITE_TYPES_SOURCE } from "../dist/index.js";

const PAGE = `
const page: ServicePageCopy = {
  "intro": "We inspect roofs in Orlando.",
  "body": ["A roof inspection tells you whether your roof is sound."],
  "includedNotes": ["Shingles, flashing and vents checked", ""],
  "signNotes": ["A stain on the ceiling usually means a leak"],
  "expect": ["A written report"],
  "faq": [{ "q": "How long does it take?", "a": "About an hour." }]
};
export { page };
`;

function typeErrors(source) {
  const dir = mkdtempSync(join(tmpdir(), "service-page-copy-"));
  try {
    const file = join(dir, "site.ts");
    writeFileSync(file, source);
    const program = ts.createProgram([file], { strict: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2020 });
    return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a generated service page with body, includedNotes and signNotes type-checks in a client repo", () => {
  assert.deepEqual(typeErrors(`${SITE_TYPES_SOURCE}\n${PAGE}`), []);
});

test("the mirror still refuses a field the console does not write", () => {
  const errors = typeErrors(`${SITE_TYPES_SOURCE}\n${PAGE.replace('"intro":', '"aboutText": "x",\n  "intro":')}`);
  assert.ok(errors.some((e) => /aboutText/.test(e)), errors.join("\n"));
});
