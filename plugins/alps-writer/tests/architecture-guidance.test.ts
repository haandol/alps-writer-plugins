import assert from "node:assert/strict";
import { test } from "node:test";
import { LITE_ALPS_PROFILE } from "../src/profiles.js";
import { TemplateService } from "../src/tools/templates/service.js";

function c4Declarations(source: string): string[] {
  return [...source.matchAll(/^C4[A-Za-z]+\s*$/gm)].map((match) => match[0].trim());
}

// The shipped examples stay within the C4 levels each profile's save validation accepts.
test("shipped architecture examples use only the C4 levels each profile accepts", () => {
  const full = new TemplateService();
  for (const source of [full.getSection(4, true), full.getSectionGuide(4)])
    assert.deepEqual(c4Declarations(source), ["C4Context", "C4Container"]);
  const lite = new TemplateService(LITE_ALPS_PROFILE);
  assert.deepEqual(c4Declarations(lite.getSection(3, true)), ["C4Context"]);
  assert.deepEqual(c4Declarations(lite.getSectionGuide(3)), []);
});
