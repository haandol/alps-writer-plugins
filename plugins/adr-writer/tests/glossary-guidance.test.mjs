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

test("ADR authoring workflows reach the guide for context and root glossaries", () => {
  // A context's meaning lives with that context; the root keeps only shared terms.
  has(GUIDE, "`docs/adr/<context>/glossary.md`", "`docs/adr/glossary.md`");
  for (const skill of ["adr-new", "adr-impl", "adr-sync"]) {
    assert.match(read(`../skills/${skill}/SKILL.md`), /references\/glossary\.md/, skill);
  }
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
  for (const source of [
    "adr-review/SKILL.md",
    "adr-impl-review/references/deep-review.md",
    "adr-rollup/SKILL.md",
  ]) {
    const text = read(`../skills/${source}`);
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
  // destructive anchors, in the guide and in the handoff's reference-level module
  has(GUIDE, "never deletes or overwrites");
  has(
    read("../../alps-writer/skills/feature-to-adr/references/current-reference-level.md"),
    "Never delete or overwrite",
  );
});
