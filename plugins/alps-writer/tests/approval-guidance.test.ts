import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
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

// The Section 7 guide owns the Feature save unit and the optional diagram rule.
test("Section 7 keeps Feature-level save units and an optional sequenceDiagram", () => {
  const service = new TemplateService();
  const guide = flat(service.getSectionGuide(7));
  assert.match(guide, /one approval and save unit/);
  assert.ok(guide.includes("`7.x.1`-`7.x.6`"));
  assert.match(guide, /never blocks approval or saving/);
  for (const [surface, source] of Object.entries({
    "Section 7 guide": guide,
    "Section 7 template": flat(service.getSection(7, true)),
  })) {
    assert.match(source, /sequenceDiagram/, surface);
    assert.match(source, /diagrams? (?:is|are) optional/i, surface);
  }
});
