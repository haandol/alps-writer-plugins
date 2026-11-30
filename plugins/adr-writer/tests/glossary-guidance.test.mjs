// Confirmed-terminology guidance: where glossaries live, which paths load the
// shared guide, the ALPS glossary tool calls, and one short anchor per approval
// or destructive-action rule. How a workflow clarifies and routes a term is
// judged by the evals.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { has } from "./helpers.mjs";

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), "utf8");
const GUIDE = read("../references/glossary.md");
const HANDOFF = read("../../alps-writer/skills/feature-to-adr/SKILL.md");

test("ADR authoring loads the shared glossary guide and keeps conflicts behind approval", () => {
  // A context's meaning lives with that context; the root keeps only shared terms.
  has(GUIDE, "`docs/adr/<context>/glossary.md`", "root `docs/adr/glossary.md`");
  // destructive and approval anchors
  has(GUIDE, "before replacing anything");
  has(GUIDE, "contract-change approval");
  for (const skill of ["adr-new", "adr-impl", "adr-sync"]) {
    assert.match(read(`../skills/${skill}/SKILL.md`), /references\/glossary\.md/, skill);
  }
});

test("handoff transfers needed meanings from the Glossary Appendix without replacing unrelated terms", () => {
  has(HANDOFF, "Glossary Appendix");
  has(HANDOFF, "Preserve unrelated entries");
});

test("Full and Lite save confirmed terms through the glossary tool after the approval digest", () => {
  for (const overview of [
    "../../alps-writer/src/templates/overview.md",
    "../../alps-writer/src/templates/lite/overview.md",
  ]) {
    const text = read(overview);
    has(text, "alps_glossary(action: 'read'", "alps_glossary(action: 'save'");
    has(text, "approval digest");
  }
});

test("review paths read the glossaries and report meanings without editing", () => {
  for (const skill of ["adr-review", "adr-impl-review", "adr-rollup"]) {
    const text = read(`../skills/${skill}/SKILL.md`);
    has(text, "`docs/adr/glossary.md`");
    // permission anchor
    has(text, "without editing");
  }
  for (const role of [
    "adr-reviewer",
    "adr-impl-explainer",
    "adr-impl-necessity-reviewer",
    "adr-impl-sufficiency-reviewer",
  ]) {
    has(read(`../agents/${role}.md`), "`docs/adr/glossary.md`");
  }
});

test("a current reference level owns business terms while dependent ADR rows stay pending", () => {
  has(GUIDE, "`docs/ontology/`", "`/ontology-edit`");
  // approval anchors: the dependent row is marked, unapproved, and keeps its ADR Proposed
  has(GUIDE, "visible pending marker");
  has(GUIDE, "not an approved contract");
  has(GUIDE, "stays `Proposed`");
  // destructive anchor
  has(GUIDE, "never deletes or overwrites");
});

test("handoff routes current-reference-level terms as proposals", () => {
  has(HANDOFF, "`docs/ontology/`");
  has(HANDOFF, "references/current-reference-level.md");
  // the route label the preflight classifies into
  has(HANDOFF, "**Current reference level** —");

  const level = read(
    "../../alps-writer/skills/feature-to-adr/references/current-reference-level.md",
  );
  // destructive anchor and the preflight output label
  has(level, "Never delete or overwrite");
  has(level, "Current reference level proposals:");
});
