import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LITE_ALPS_PROFILE } from "../src/profiles.js";
import { TemplateService } from "../src/tools/templates/service.js";
import { serverInstructions } from "./server-instructions.js";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const flat = (text: string) => text.replace(/\s+/g, " ");

function read(relativePath: string): string {
  return flat(fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), "utf8"));
}

// One anchor per approval rule and surface. The alps-approval-digest-preserves-contract
// eval judges what a digest holds; these only show each rule reached its surfaces.
test("approval guidance uses a contract-complete plain-text digest", async () => {
  const surfaces: Record<string, string> = {
    "server instructions": flat(await serverInstructions()),
    "alps-init": read("skills/alps-init/SKILL.md"),
    "Full overview": flat(new TemplateService().getOverview()),
  };
  for (const [surface, source] of Object.entries(surfaces)) {
    assert.match(source, /plain-text approval digest/, surface);
    assert.match(source, /absent from/, `${surface} saves only what the digest showed`);
    assert.match(source, /full pending content/, `${surface} shows the full content on request`);
  }

  const guide = flat(new TemplateService().getSectionGuide(7));
  assert.match(guide, /plain-text approval digest/);
  assert.match(guide, /absent from/);
});

// The alps-reference-routes-only-durable-context eval judges what is kept.
test("reference handling treats supplied references as ephemeral input", () => {
  for (const file of [
    "skills/alps-init/SKILL.md",
    "src/templates/overview.md",
    "skills/lite-alps-init/SKILL.md",
    "src/templates/lite/overview.md",
  ])
    assert.match(read(file), /ephemeral input/, file);
});

test("Lite reuses Full's focused-question authoring in every Lite guide", () => {
  const lite = new TemplateService(LITE_ALPS_PROFILE);
  for (const section of LITE_ALPS_PROFILE.authoringOrder) {
    const guide = lite.getSectionGuide(section);
    assert.equal(guide.split("<questions>").length - 1, 1, `Lite guide ${section}`);
  }
});

test("Section 7 keeps Feature-level save units and suggests splits at eight or higher", () => {
  const guide = flat(new TemplateService().getSectionGuide(7));
  const skill = read("skills/alps-init/SKILL.md");

  for (const source of [guide, skill]) {
    assert.match(source, /one approval and save unit/);
    assert.ok(source.includes("`7.x.1`-`7.x.6`"));
    assert.match(source, /8\/10/);
    assert.match(source, /never blocks approval or saving/);
  }
  assert.match(guide, /Batch approval/);
});

// Only the diagram's approval rule is anchored. The first-reader writing rule (junior
// developer, terms explained on first use) has no deterministic check.
test("Section 7 recommends an optional sequenceDiagram on every Full writing surface", async () => {
  const service = new TemplateService();
  const surfaces: Record<string, string> = {
    "server instructions": flat(await serverInstructions()),
    "alps-init": read("skills/alps-init/SKILL.md"),
    "Full overview": flat(service.getOverview()),
    "Section 7 guide": flat(service.getSectionGuide(7)),
    "Section 7 template": flat(service.getSection(7, true)),
  };
  for (const [surface, source] of Object.entries(surfaces)) {
    assert.match(source, /sequenceDiagram/, surface);
    assert.match(source, /diagrams? (?:is|are) optional/i, surface);
  }
});
