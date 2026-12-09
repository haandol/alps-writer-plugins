import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const read = (relativePath: string) =>
  fs.readFileSync(path.join(PLUGIN_ROOT, relativePath), "utf8");

// The only deterministic anchor for the research route order and its failure rules (R4-R6, R17).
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
