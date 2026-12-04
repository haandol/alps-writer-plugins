// ADR interactions lead with the Decision Digest and semantic diff while the
// ADR body and mapping keep their authority. Guidance prose is free to move
// between references and to be reworded, so these tests read the union of the
// guidance a workflow reaches and pin only what something consumes: template
// fields and headings, named labels and terms, script paths, and one stable
// anchor per approval or destructive-action rule. Whether a model follows the
// prose is an eval question, not a regex one.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { has } from "./helpers.mjs";

const ADR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.resolve(ADR, file), "utf8");

/**
 * Every plugin Markdown file an entry reaches through a Markdown link, a
 * `${CLAUDE_PLUGIN_ROOT}/…` path, or a backticked plugin-relative path (resolved
 * from the file, its skill and the plugin root). Test-only: it says what a
 * workflow can load, not what an agent loads eagerly.
 */
function reachable(...entries) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file) || !file.startsWith(ADR + path.sep) || !existsSync(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    const skill = path.relative(ADR, file).match(/^skills\/[^/]+/)?.[0];
    for (const [, target] of source.matchAll(/\]\(([^()\s]+\.md)(?:#[^()\s]*)?\)/g))
      if (!/^[a-z]+:/i.test(target)) visit(path.resolve(path.dirname(file), target));
    for (const [, target] of source.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^`\s"')]+\.md)/g))
      visit(path.join(ADR, target));
    for (const [, target] of source.matchAll(
      /`((?:\.\.?\/)*(?:references|templates|agents|skills)\/[^`\s]+\.md)`/g,
    )) {
      const bases = [path.dirname(file), skill && path.join(ADR, skill), ADR].filter(Boolean);
      const hit = bases.map((base) => path.resolve(base, target)).find(existsSync);
      if (hit) visit(hit);
    }
  };
  for (const entry of entries) visit(path.join(ADR, entry));
  return seen;
}
const guidance = (...entries) => [...reachable(...entries)].map(read).join("\n");
/** The reachable file that owns a template, found by a marker it must carry. */
const owner = (entry, marker, within = "") => {
  const file = [...reachable(entry)].find(
    (candidate) => candidate.includes(within) && read(candidate).includes(marker),
  );
  assert.ok(file, `${entry} reaches no guidance carrying ${marker}`);
  return read(file);
};

const ADR_NEW = "skills/adr-new/SKILL.md";
const ADR_IMPL = "skills/adr-impl/SKILL.md";
const ADR_SYNC = "skills/adr-sync/SKILL.md";
const ADR_REVIEW = "skills/adr-review/SKILL.md";
const ADR_ROLLUP = "skills/adr-rollup/SKILL.md";
const REVIEWER = "agents/adr-reviewer.md";
// The seeded rule documents are copied into docs/adr/ as a set; rule-sections.mjs
// prints their headings by name, so headings there are parsed, not prose.
const RULE_DOCS = readdirSync(path.join(ADR, "templates/adr"))
  .filter((name) => name.endsWith(".md"))
  .map((name) => `templates/adr/${name}`);
const RULES = guidance(...RULE_DOCS);
const ALL = guidance(
  ...readdirSync(path.join(ADR, "skills")).map((name) => `skills/${name}/SKILL.md`),
  ...readdirSync(path.join(ADR, "agents")).map((name) => `agents/${name}`),
  ...RULE_DOCS,
);

test("read-only and quick modes keep mutations unapplied and quiz selections never approve", () => {
  has(guidance(ADR_SYNC), "quick mode", "proposed mutation unapplied");
  has(guidance(ADR_SYNC), "destructive approval boundaries");
  has(ALL, "quiz selections");
});

test("an unknown contract stays unresolved instead of being saved blank", () => {
  has(guidance(ADR_NEW), "never save it blank");
});

test("business terms reach the current-reference-level rules from every ADR-writing path", () => {
  for (const skill of ["adr-new", "adr-impl", "adr-sync", "adr-rollup", "adr-import"])
    has(
      guidance(`skills/${skill}/SKILL.md`),
      "docs/ontology/",
      "current reference level",
      "unapproved or rejected",
    );
});

test("a pending row is reported as pending wherever the regeneration check runs", () => {
  for (const entry of [REVIEWER, ADR_NEW, ADR_SYNC, ADR_ROLLUP])
    has(guidance(entry), "upper-level business change");
  has(guidance(REVIEWER), "pending, never FIX_REQUIRED");
  // The completion check counts only approved rows, so a pending row keeps the ADR Proposed.
  has(
    guidance("references/completion-check.md"),
    "report it as pending, do not implement or count it",
  );
});

test("glossary edits wait for approval and conflicts for the user", () => {
  has(
    guidance(ADR_NEW),
    "confirmed entries after approval",
    "resolve the conflict before replacing",
  );
});

test("the Decision Digest names its fields and leads with intent and the decision before detail", () => {
  const digest = owner(ADR_NEW, "**Decision intent**");
  const fields = [
    "**Decision intent**",
    "**Decision question**",
    "**Current decision**",
    "**Requirement contract**",
    "**Why this decision**",
    "**Main risks**",
    "**Regeneration checklist**",
    "**Alternatives considered**",
  ];
  has(digest, ...fields);
  // The requirement contract groups are the ones ADR bodies and eval fixtures use.
  has(
    digest,
    "- Required guarantees:",
    "- Prohibitions:",
    "- Failure guarantees:",
    "- Observable evidence:",
  );
  for (const lead of fields.slice(0, 3))
    for (const detail of ["**Requirement contract**", "**Alternatives considered**"])
      assert.ok(digest.indexOf(lead) < digest.indexOf(detail), `${lead} precedes ${detail}`);
});

test("new ADRs are prepared in a disposable draft and applied only after approval", () => {
  // adr-draft.integration tests the script's freshness, Status and merge refusals.
  assert.ok(existsSync(path.join(ADR, "scripts/adr-draft.mjs")));
  has(guidance(ADR_NEW), "adr-draft.mjs", "<run>/draft", ".mapping.json", "pre-approval write");
});

test("an ADR change leads with a semantic diff that never reports Unverified as Unchanged", () => {
  has(guidance(ADR_IMPL), "semantic diff", "`Unverified` as `Unchanged`");
  const report = owner(ADR_SYNC, "- Purpose intent:", "skills/adr-sync/");
  for (const axis of ["Decision Drivers", "Consequences", "Purpose intent"]) {
    const row = report.match(new RegExp(`^\\s*- ${axis}: .*$`, "m"))?.[0] ?? "";
    assert.match(row, /Changed:.*Unverified/, `${axis} row offers Changed and Unverified`);
  }
});

test("a heading rename alone keeps lifecycle Status", () => {
  has(RULES, "solely for the rename");
});

test("review and sync reports reach the shared diagram owner and the named Mermaid types", () => {
  const diagrams = path.join(ADR, "skills/report-writer/references/diagrams.md");
  for (const entry of [ADR_REVIEW, ADR_SYNC]) {
    assert.ok(reachable(entry).has(diagrams), `${entry} reaches the diagram owner`);
    has(
      guidance(entry),
      "Notice: <",
      "sequenceDiagram",
      "stateDiagram-v2",
      "flowchart",
      "erDiagram",
    );
  }
});

test("review and sync reports reach the common editorial owners", () => {
  for (const entry of [ADR_REVIEW, ADR_SYNC])
    for (const name of ["editorial-review", "explanation-design", "quantitative-claims"])
      assert.ok(
        reachable(entry).has(path.join(ADR, `skills/report-writer/references/${name}.md`)),
        `${entry} reaches ${name}.md`,
      );
});

test("review and sync report templates put At a glance before Scope and the detailed lists", () => {
  for (const [entry, detail] of [
    [ADR_REVIEW, "### Per-ADR"],
    [ADR_SYNC, "### Fixed"],
  ]) {
    const template = owner(entry, "### At a glance", path.dirname(path.join(ADR, entry)));
    has(template, "- Verdict:", "- Impact:", "- Action:", "- Risk:");
    assert.ok(template.indexOf("### At a glance") < template.indexOf("### Scope"));
    assert.ok(template.indexOf("### Scope") < template.indexOf(detail), `Scope precedes ${detail}`);
  }
});

test("ADR writing and review cite the reading-order rule section by its heading", () => {
  has(RULES, "## Reading order — intent before detail");
  for (const entry of [ADR_NEW, REVIEWER])
    has(guidance(entry), '"Reading order — intent before detail"');
});

test("ADR writing and review reach the reader-first owner and keep the R20 rule", () => {
  const writing = path.join(ADR, "references/reader-first-writing.md");
  for (const entry of [ADR_NEW, REVIEWER])
    assert.ok(reachable(entry).has(writing), `${entry} reaches reader-first-writing.md`);
  has(guidance(REVIEWER), "R20 — Reader-first prose quality");
});

test("Driver and alternative counts are judged by the cited Alternatives rule and the admission gate", () => {
  has(RULES, "## Alternatives — realistic comparison, not a quota");
  has(guidance(ADR_SYNC), '"Alternatives — realistic comparison, not a quota"');
  for (const entry of [ADR_SYNC, ADR_ROLLUP, REVIEWER]) has(guidance(entry), "admission gate");
});

test("externally checkable assumptions are settled at their source and never approve the decision", () => {
  for (const entry of [ADR_NEW, ADR_IMPL])
    has(guidance(entry), "externally checkable", "does not approve the decision");
  has(guidance(ADR_NEW), "persist no research notes");
});
