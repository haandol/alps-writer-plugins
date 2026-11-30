// The PRD → ADR handoff instructions /feature-to-adr loads. Each test keeps one
// short anchor for an approval, persistence or destructive-action rule, or a
// named contract term; what the handoff does with them is judged by the evals.
// Route labels and Result verdicts are pinned in skill-metadata.test.mjs, module
// link reachability in skill-module-loading.test.mjs, and the mapping's lack of
// PRD fields and dangling `dependsOn` edges by the lint (mapping.test.mjs).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { has } from "./helpers.mjs";

const ADR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALPS = path.resolve(ADR, "..", "alps-writer");
const read = (root, rel) => readFileSync(path.join(root, rel), "utf8");
const SKILL = read(ALPS, "skills/feature-to-adr/SKILL.md");
const MODULE = read(ALPS, "skills/feature-to-adr/references/current-reference-level.md");
const REIMPORT = read(ALPS, "skills/feature-to-adr/references/reimport.md");
// The ALPS copy is asserted identical in skill-metadata.test.mjs.
const DELEGATION = read(ADR, "references/requirement-delegation.md");

// The alps-writer MCP tools (AGENTS.md: five). An adr-writer instruction that
// names one would read the PRD after handoff.
const ALPS_TOOLS = [
  "alps_template",
  "alps_document",
  "alps_section",
  "alps_glossary",
  "alps_export",
];

test("a proposal is approved only by the upper level's own approval path", () => {
  has(MODULE, "own approval path");
});

test("a clear scope gets a non-blocking progress update instead of an approval per Feature count", () => {
  has(SKILL, "non-blocking progress update");
});

test("the handoff keeps each ADR's own approval and destructive actions keep theirs", () => {
  has(SKILL, "own baseline approval");
  has(DELEGATION, "destructive actions");
});

test("no adr-writer instruction loads the PRD after handoff", () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".md")) files.push(full);
    }
  };
  for (const dir of ["skills", "agents", "references"]) walk(path.join(ADR, dir));
  assert.ok(files.length > 0);
  const loader = new RegExp(
    `\\b(?:${ALPS_TOOLS.join("|")})\\b|(?:get|read|load)_alps_(?:section|document|overview)|mcp__plugin_alps-writer`,
  );
  for (const f of files)
    assert.doesNotMatch(readFileSync(f, "utf8"), loader, path.relative(ADR, f));
});

test("enrichment starts from the regeneration test", () => {
  has(SKILL, "regeneration test");
});

test("delegated proposals stay visibly unapproved until confirmed", () => {
  has(DELEGATION, "visibly unapproved");
});

test("handoff working state stays ephemeral and the PRD is never silently rewritten", () => {
  has(SKILL, "transfer inventory is ephemeral");
  has(SKILL, "silently rewrite the PRD");
});

test("ADR bodies and the mapping keep no PRD back-references", () => {
  has(REIMPORT, "Do not store PRD paths");
});

test("re-import runs only on explicit request and the current ADR stays authoritative until approval", () => {
  has(SKILL, "explicitly requests re-import");
  has(REIMPORT, "until the user approves");
});
