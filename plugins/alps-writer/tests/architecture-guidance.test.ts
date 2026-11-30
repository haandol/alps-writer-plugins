import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LITE_ALPS_PROFILE } from "../src/profiles.js";
import { TemplateService } from "../src/tools/templates/service.js";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath: string): string {
  return fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), "utf8");
}

function c4Declarations(source: string): string[] {
  return [...source.matchAll(/^C4[A-Za-z]+\s*$/gm)].map((match) => match[0].trim());
}

// The diagram levels the Section 4.1 save validation requires and allows.
const expectedC4Levels = ["C4Context", "C4Container"];

test("Section 4 ships Context and Container examples without lower C4 levels", () => {
  const service = new TemplateService();
  assert.deepEqual(c4Declarations(service.getSection(4, true)), expectedC4Levels);
  assert.deepEqual(c4Declarations(service.getSectionGuide(4)), expectedC4Levels);
});

test("Section 4.2 is Architecture Constraints in the template and the guide", () => {
  const service = new TemplateService();
  assert.match(service.getSection(4, true), /### 4\.2 Architecture Constraints/);
  assert.match(service.getSectionGuide(4), /Architecture Constraints/);
});

test("the overview and alps-init name Context and Container as the C4 levels", () => {
  for (const source of [new TemplateService().getOverview(), read("skills/alps-init/SKILL.md")]) {
    for (const level of expectedC4Levels) assert.ok(source.includes(level), level);
  }
});

test("Lite Business Context Diagram ships one Context diagram without Container", () => {
  const lite = new TemplateService(LITE_ALPS_PROFILE);
  const runtimeSection = lite.getSection(3, true);
  assert.deepEqual(c4Declarations(runtimeSection), ["C4Context"]);
  assert.match(runtimeSection, /Business Context Diagram/);
  const guide = lite.getSectionGuide(3);
  assert.match(guide, /Business Context Diagram/);
  assert.ok(guide.includes("`C4Context`"));
});
