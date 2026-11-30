import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LITE_ALPS_PROFILE } from "../src/profiles.js";
import { TemplateService } from "../src/tools/templates/service.js";
import { serverInstructions } from "./server-instructions.js";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const read = (relativePath: string) =>
  fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), "utf8");

// Every surface that instructs an approval digest carries the in-authoring
// research offer, so a session that starts without a skill still follows it.
// The anchor only shows the rule reached each surface; the
// alps-approval-flags-unverified-external-basis and lite-alps-flags-* evals
// judge how the offer behaves.
test("every approval-digest surface flags an unverified external basis", async () => {
  const surfaces: Record<string, string> = {
    "server instructions": await serverInstructions(),
    "Full overview": new TemplateService().getOverview(),
    "Lite overview": new TemplateService(LITE_ALPS_PROFILE).getOverview(),
    "alps-init": read("skills/alps-init/SKILL.md"),
    "lite-alps-init": read("skills/lite-alps-init/SKILL.md"),
  };
  for (const [surface, source] of Object.entries(surfaces))
    assert.match(source, /unverified basis/, surface);
});

test("research keeps the capability order and never supplies evidence from memory", () => {
  const skill = read("skills/alps-research/SKILL.md").replace(/\s+/g, " ");
  const order = [
    "Built-in deep research first",
    "Skill-led web research",
    "DuckDuckGo MCP fallback",
    "Unavailable external evidence",
  ].map((route) => skill.indexOf(route));
  assert.ok(
    order.every((index) => index >= 0),
    "every research route is described",
  );
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
    "routes appear in priority order",
  );
  // One anchor per research-evidence or permission rule.
  assert.match(skill, /DuckDuckGo MCP was used/);
  assert.match(skill, /from memory/);
  assert.match(skill, /install servers/);
  assert.match(skill, /only an offer/);
});
