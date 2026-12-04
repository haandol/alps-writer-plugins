// Review and implementation workflows are Markdown guidance whose prose is free to
// change. These tests pin only what a script or fixture consumes, named contract
// terms (labels, commands, paths, fields, rule IDs, modes), link and module
// reachability, size budgets, and one stable anchor per safety, approval,
// permission or destructive-action rule. Behaviour belongs to the shipped
// scripts' tests and to evals (docs/development/validation-and-release.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sectionRange } from "../scripts/adr-lint-lib.mjs";
import { has } from "./helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");

const readCore = (relativePath) => readFileSync(path.join(ROOT, relativePath), "utf8");
const words = (relativePath) => readCore(relativePath).trim().split(/\s+/).length;
const plugin = (relativePath) => path.join(ROOT, relativePath);

/** Resolve the documented load edges without requiring copied wording in each caller. */
function markdownLinks(relativePath) {
  const file = path.join(ROOT, relativePath);
  return new Set(
    [...readFileSync(file, "utf8").matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
      .filter(([, target]) => !target.includes("://"))
      .map(([, target]) => path.resolve(path.dirname(file), target.split("#")[0])),
  );
}

/**
 * Every plugin Markdown file an entry reaches through a Markdown link, a
 * `${CLAUDE_PLUGIN_ROOT}/…` path, or a backticked plugin-relative path (resolved
 * from the file, its skill and the plugin root). Test-only: it says what a
 * workflow can load, so wording may move between references without breaking
 * an assertion; it does not imply eager loading by an agent.
 */
function reachable(...entries) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file) || !file.startsWith(ROOT + path.sep) || !existsSync(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    const skill = path.relative(ROOT, file).match(/^skills\/[^/]+/)?.[0];
    for (const [, target] of source.matchAll(/\]\(([^()\s]+\.md)(?:#[^()\s]*)?\)/g))
      if (!/^[a-z]+:/i.test(target)) visit(path.resolve(path.dirname(file), target));
    for (const [, target] of source.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^`\s"')]+\.md)/g))
      visit(path.join(ROOT, target));
    for (const [, target] of source.matchAll(
      /`((?:\.\.?\/)*(?:references|templates|agents|skills)\/[^`\s]+\.md)`/g,
    )) {
      const bases = [path.dirname(file), skill && path.join(ROOT, skill), ROOT].filter(Boolean);
      const hit = bases.map((base) => path.resolve(base, target)).find(existsSync);
      if (hit) visit(hit);
    }
  };
  for (const entry of entries) visit(path.join(ROOT, entry));
  return seen;
}
const guidance = (...entries) =>
  [...reachable(...entries)].map((file) => readFileSync(file, "utf8")).join("\n");
const frontmatter = (relativePath) => readCore(relativePath).match(/^---\n([\s\S]*?)\n---/)?.[1];

const ADR_NEW = "skills/adr-new/SKILL.md";
const ADR_IMPL = "skills/adr-impl/SKILL.md";
const ADR_IMPL_REVIEW = "skills/adr-impl-review/SKILL.md";
const ADR_IMPL_REFACTOR = "skills/adr-impl-refactor/SKILL.md";
const ADR_REVIEW = "skills/adr-review/SKILL.md";
const ADR_SYNC = "skills/adr-sync/SKILL.md";
const ADR_ROLLUP = "skills/adr-rollup/SKILL.md";
const EXPLAINER = "agents/adr-impl-explainer.md";
const NECESSITY = "agents/adr-impl-necessity-reviewer.md";
const SUFFICIENCY = "agents/adr-impl-sufficiency-reviewer.md";
const WRITER = "agents/adr-impl-review-report-writer.md";
const REFACTOR_REVIEWER = "agents/adr-impl-refactor-reviewer.md";
const REVIEWER = "agents/adr-reviewer.md";
const IMPLEMENTATION_EVIDENCE = plugin("references/implementation-evidence.md");

// Word caps for core skill prompts. Each file has one cap; conditional detail
// belongs in progressive-disclosure references, so a raise needs a reason.
// 2026-11-30: raised 10% above the then-current caps, which had been set at the
// files' sizes and left one to ten words of headroom.
/** adr-new: drafting, verification and save detail stay in its references. */
const ADR_NEW_WORD_CAP = 2860;
/** adr-impl: planning, Hiking and completion detail stay in its references. */
const ADR_IMPL_WORD_CAP = 2530;
/** adr-impl-review: the artifact contract and remediation routing load only after the verdict. */
const ADR_IMPL_REVIEW_WORD_CAP = 3630;
/** adr-sync: hygiene, evidence-boundary and reconstruction rules load only when a pass needs them. */
const ADR_SYNC_WORD_CAP = 2200;
/** adr-rollup: candidate-contract, renumbering and history detail stay in its references. */
const ADR_ROLLUP_WORD_CAP = 2310;
/** alps-writer feature-to-adr: reimport and reference-level detail stay in its references. */
const FEATURE_TO_ADR_WORD_CAP = 2750;

test("review and general report entrypoints reach the same comprehension owner through references", () => {
  const owner = path.join(ROOT, "skills/report-writer/references/comprehension.md");
  for (const entry of [
    "skills/adr-impl-review/SKILL.md",
    "skills/adr-impl-review/references/artifact-contract.md",
    "skills/report-writer/SKILL.md",
  ])
    assert.ok(markdownLinks(entry).has(owner), `${entry} must reach the common quiz workflow`);
  assert.ok(readFileSync(owner, "utf8").trim().length > 0);
});

test("the report-writer skeleton carries the anchors and markers the schema and materializer read", () => {
  const skeleton = readCore(WRITER).match(/```markdown\n([^]*?)```/)?.[1];
  assert.ok(skeleton, "report writer provides its Markdown skeleton");
  // review-schema-fixture materializes a report from these schema anchors.
  const schema = readCore("skills/adr-impl-review/references/artifact-schema.md");
  const anchorsText = schema.match(/anchors in order: ([\s\S]*?)\n`## Comprehension check`/)?.[1];
  assert.ok(anchorsText, "the schema enumerates the report anchors");
  const anchors = [...anchorsText.matchAll(/`(## [^`]+)`/g)].map(([, anchor]) => anchor);
  assert.deepEqual(skeleton.match(/^## (?!<).*$/gm), anchors);
  for (const [marker] of skeleton.matchAll(/<!-- generated [^>]*-->/g))
    assert.ok(schema.includes(marker), `undocumented generated marker: ${marker}`);
  // The materializer fills the Findings diagnostics at this marker and fails without it.
  const findings = skeleton.split("\n## Findings\n")[1]?.split("\n## ")[0] ?? "";
  assert.ok(findings.includes("<!-- generated review diagnostics from findings.json -->"));
  assert.match(skeleton, /reviewQuestion/);
});

test("adr-impl-review names each role by its agent and keeps the coverage labels and fields", () => {
  const contract = guidance(ADR_IMPL_REVIEW);
  for (const agent of [EXPLAINER, NECESSITY, SUFFICIENCY, WRITER]) {
    const name = path.basename(agent, ".md");
    assert.match(frontmatter(agent) ?? "", new RegExp(`^name: ${name}$`, "m"));
    assert.ok(contract.includes(name), `the review contract names ${name}`);
  }
  has(contract, "PROVEN", "VIOLATED", "UNVERIFIED", "CONTRADICTED");
  has(contract, "implementationChoices", "contractCoverage", "Notable implementation choices");
  // No provider's model ID may be embedded in the prompt.
  assert.doesNotMatch(contract, /gpt-[0-9]|claude-[a-z0-9]|gemini-[0-9]/);
});

test("every plugin agent is read-only by its tool list", () => {
  for (const name of readdirSync(plugin("agents"))) {
    const tools = frontmatter(`agents/${name}`)?.match(/^tools: (.*)$/m)?.[1];
    assert.ok(tools, `${name} declares its tools`);
    assert.doesNotMatch(tools, /\b(?:Edit|Write|NotebookEdit)\b/, `${name} must stay read-only`);
  }
});

test("implementation review separates ADR decisions from code-level choices", () => {
  // Code-level choices are reported, never written back into the ADR.
  has(guidance(ADR_IMPL), "never written into the ADR");
  has(guidance(ADR_IMPL_REVIEW), "admission gate");
  has(
    guidance(SUFFICIENCY),
    "Notable implementation choices",
    "Decision request",
    "[Unverified risk]",
  );
  has(guidance(WRITER), "implementationChoices");
});

test("implementation review leads with Context and keeps the quiz apart from verdict, publishing and completion", () => {
  const review = guidance(ADR_IMPL_REVIEW, WRITER);
  // The materializer and validator read these headings; review-artifacts covers
  // the question limits, revisit marks, hidden answers and Hill headings.
  has(review, "## Context", "Comprehension check");
  has(review, "never implies comprehension readiness");
  has(review, "publishing permission");
  has(review, "automatically begin the comprehension check");
  has(review, "ordinary main-session completion response");
});

test("review orchestration loads the dispatch contract and its three execution strategies", () => {
  const dispatch = plugin("references/subagent-dispatch.md");
  for (const skill of [ADR_REVIEW, ADR_IMPL_REVIEW, ADR_IMPL_REFACTOR])
    assert.ok(reachable(skill).has(dispatch), `${skill} reaches subagent-dispatch.md`);
  const text = guidance("references/subagent-dispatch.md");
  has(text, "named agent", "generic read-only subagents", "main-session pass");
  has(text, "private reasoning");
});

test("unsupported review orchestration recognizes the provider error and does not retry", () => {
  const dispatch = guidance("references/subagent-dispatch.md");
  has(dispatch, "## Provider capability gate", "validation_error");
  has(dispatch, "Invalid 'input': value did not match any expected variant");
  has(dispatch, "do not retry");
});

test("the review workflows load the non-invasive harness contract", () => {
  const harness = plugin("references/non-invasive-harness.md");
  for (const skill of [ADR_REVIEW, ADR_IMPL_REVIEW, ADR_IMPL_REFACTOR])
    assert.ok(reachable(skill).has(harness), `${skill} reaches non-invasive-harness.md`);
});

// The pre-promotion gate is the completion check against the ADR's own criteria;
// the adversarial sufficiency review runs only when the user asks for a deep review.
test("the completion check gates promotion and the sufficiency review runs on request", () => {
  const check = plugin("references/completion-check.md");
  for (const entry of [ADR_IMPL, ADR_IMPL_REVIEW])
    assert.ok(reachable(entry).has(check), `${entry} reaches completion-check.md`);
  has(readFileSync(check, "utf8"), "Only then may", "`--changed-since <base>`");
  has(guidance(SUFFICIENCY), "for a deep review");
});

test("large skill details are reachable progressive-disclosure references", () => {
  const sync = reachable(ADR_SYNC);
  for (const name of [
    "repository-hygiene",
    "local-evidence-boundary",
    "current-state-reconstruction",
    "reconciliation-boundary",
  ])
    assert.ok(
      sync.has(plugin(`skills/adr-sync/references/${name}.md`)),
      `adr-sync reaches ${name}`,
    );
  // Sections a prompt cites by name must exist in the cited reference.
  const hygiene = readCore("skills/adr-sync/references/repository-hygiene.md");
  for (const [entry, section] of [
    [ADR_SYNC, "Canonical stale Feature-ID naming"],
    [ADR_REVIEW, "Category slice integrity"],
  ]) {
    has(readCore(entry), `"${section}"`);
    assert.match(hygiene, new RegExp(`^## ${section}$`, "m"));
  }
  // Live environments stay out of reach, even read-only.
  has(guidance(ADR_SYNC), "including read-only access", "Runtime state unverified");

  // review-module-loading covers when these load; here they only have to resolve.
  const review = reachable(ADR_IMPL_REVIEW);
  for (const name of ["artifact-contract", "remediation-routing", "review-hiking"])
    assert.ok(review.has(plugin(`skills/adr-impl-review/references/${name}.md`)), name);
});

test("implementation and review Hiking use the validated slice types and generated zooms", () => {
  assert.ok(reachable(ADR_IMPL).has(plugin("skills/adr-impl/references/implementation-hiking.md")));
  const review = guidance(ADR_IMPL_REVIEW);
  // adr-impl-review-validate.mjs accepts exactly these sliceType values.
  for (const source of [guidance(ADR_IMPL), review])
    has(source, "user-flow", "logical-capability", "bounded-context");
  has(review, "sliceType");
  has(
    review,
    "<!-- generated review context from findings.json -->",
    "<!-- generated container zoom from findings.json -->",
    "<!-- generated component zoom from findings.json -->",
  );
});

test("reader-facing prompts reach the common writing-style owner", () => {
  // Pattern names belong to that owner (whose headings other suites pin); this
  // file checks only that every reader-facing prompt reaches it.
  const style = plugin("skills/report-writer/references/writing-style.md");
  for (const entry of [
    "references/reader-first-writing.md",
    "references/review-report-writing.md",
    ADR_NEW,
    REVIEWER,
    WRITER,
  ])
    assert.ok(reachable(entry).has(style), `${entry} reaches writing-style.md`);
});

test("core skill prompts stay within the progressive-disclosure budget", () => {
  for (const [file, maximum] of [
    ["skills/adr-new/SKILL.md", ADR_NEW_WORD_CAP],
    ["skills/adr-impl/SKILL.md", ADR_IMPL_WORD_CAP],
    ["skills/adr-impl-review/SKILL.md", ADR_IMPL_REVIEW_WORD_CAP],
    ["skills/adr-sync/SKILL.md", ADR_SYNC_WORD_CAP],
    ["skills/adr-rollup/SKILL.md", ADR_ROLLUP_WORD_CAP],
    ["../alps-writer/skills/feature-to-adr/SKILL.md", FEATURE_TO_ADR_WORD_CAP],
  ]) {
    const count = words(file);
    assert.ok(count < maximum, `${file} should stay below ${maximum} words; got ${count}`);
  }
});

test("Bedrock troubleshooting documents the supported Codex feature flag and its links resolve", () => {
  const pluginReadme = readCore("README.md");
  const rootReadme = readCore("../../README.md");
  const slug = (heading) =>
    heading
      .trim()
      .toLowerCase()
      .replace(/[^\w\- ]/g, "")
      .replace(/ /g, "-");
  const anchors = new Set([...pluginReadme.matchAll(/^#{1,6} (.+)$/gm)].map(([, h]) => slug(h)));
  const links = [...rootReadme.matchAll(/\(\.\/plugins\/adr-writer\/README\.md#([^)]+)\)/g)].map(
    ([, anchor]) => anchor,
  );
  assert.ok(links.includes("amazon-bedrock-rejects-a-subagent-request"));
  for (const anchor of links) assert.ok(anchors.has(anchor), `README has no #${anchor}`);

  has(pluginReadme, "developers.openai.com/codex/amazon-bedrock");
  has(pluginReadme, "developers.openai.com/api/docs/guides/responses-multi-agent");
  assert.match(pluginReadme, /\[features\]\s+multi_agent = false/);
  has(pluginReadme, "`~/.codex/config.toml`");
  has(pluginReadme, "never edits a user's Codex configuration");
  assert.doesNotMatch(pluginReadme, /agents\.enabled/);
});

test("user documentation names the single lifecycle hook and the review baseline artifact", () => {
  const hooks = JSON.parse(readCore("hooks/hooks.json")).hooks;
  assert.deepEqual(Object.keys(hooks), ["SessionStart"]);
  for (const doc of ["README.md", "../../docs/usage.md"]) has(readCore(doc), "`SessionStart`");

  const processDoc = readCore("../../docs/adr-process.md");
  const section = sectionRange(
    processDoc,
    (heading) => heading.level === 2 && heading.text.includes("/adr-impl-review"),
  );
  assert.ok(section, "adr-process keeps an /adr-impl-review section");
  has(section.lines.slice(section.start + 1, section.end).join("\n"), "review-baseline.md");
  has(guidance(ADR_IMPL_REVIEW), "review-baseline.md");
});

test("adr-sync names the README/concepts split for legacy rule layouts", () => {
  has(guidance(ADR_SYNC), "README/concepts split");
});

test("adr-impl runs refactor, completion check and Status transition in order and holds state until it passes", () => {
  const core = readCore(ADR_IMPL);
  const refactor = core.indexOf("`/adr-impl-refactor <category>`");
  const check = core.indexOf("**Completion check", refactor);
  const transition = core.indexOf("Status transition", check);
  for (const [label, position] of [
    ["refactor pass", refactor],
    ["completion check", check],
    ["Status transition", transition],
  ])
    assert.notEqual(position, -1, `adr-impl is missing ${label}`);
  assert.ok(refactor < check && check < transition, "refactor → completion check → Status");

  const impl = guidance(ADR_IMPL);
  has(impl, "Preserve the target's lifecycle state", "after the completion check passes");
  // Approval scope: one baseline per ADR revision, no per-repair approval, the
  // comprehension-load threshold, and no demotion of an unchanged Accepted ADR.
  has(impl, "once per ADR revision");
  has(impl, "without per-repair approval");
  has(impl, "`8/10`");
  has(impl, "Do not demote an unchanged `Accepted` ADR");
});

test("the deep implementation review is report-only, risk-selects its mode and opens the validated report", () => {
  const mode = plugin("references/implementation-review-mode.md");
  assert.ok(
    reachable(ADR_IMPL_REVIEW).has(mode),
    "adr-impl-review reaches implementation-review-mode.md",
  );
  has(readFileSync(mode, "utf8"), "`standard`", "`full`");

  const review = guidance(ADR_IMPL_REVIEW);
  has(review, "Report-only");
  has(review, "apply / skip / defer");
  // The review records only what it knows; review-derived-fields covers the rest.
  has(review, "`metrics.startedAt`");
  has(review, "adr-impl-review-open.mjs", "adr-impl-review-report.html");
  assert.ok(existsSync(plugin("scripts/adr-impl-review-open.mjs")));
});

test("no maintenance command bypasses the final review when promoting Proposed", () => {
  has(guidance("templates/adr/concepts.md"), "merely because code and tests exist");
  has(guidance(ADR_SYNC), "merely because code and tests exist", "`/adr-impl <category>`");
  has(guidance(ADR_ROLLUP), "already-`Accepted` ADRs");
});

test("rollup keeps numbering gaps unless exact renames are explicitly approved", () => {
  has(guidance(ADR_ROLLUP), "leave the gap");
});

test("rollup keeps a decision-log section and retains original sources before overwriting", () => {
  const rollup = guidance(ADR_ROLLUP);
  const section = sectionRange(
    rollup,
    (heading) => heading.level === 3 && heading.text.includes("decision-log.md"),
  );
  assert.ok(section, "the decision-log subject remains available regardless of its step number");
  has(rollup, "retain the original source passages");
});

test("adr-impl-refactor auto-applies only behind its gate and keeps its classifications", () => {
  const skill = guidance(ADR_IMPL_REFACTOR);
  has(skill, "`APPLY_NOW`", "`PROPOSE_ONLY`");
  has(skill, "only when every condition holds");
  has(skill, "never overrides the gate");
  has(skill, "undo only that candidate");
  has(skill, "destructive worktree commands");
  has(readCore(REFACTOR_REVIEWER), "`APPLY_NOW`", "`PROPOSE_ONLY`", "`DROP`");
});

test("refactor review records evidence, benefit, risk and verification for each candidate", () => {
  const reviewer = readCore(REFACTOR_REVIEWER);
  for (const field of [
    "classification",
    "confidence",
    "evidence",
    "expected benefit",
    "tests before and after",
    "rollback",
    "risk",
    "estimated scope",
    "verification",
  ])
    assert.match(reviewer, new RegExp(`^- ${field}: `, "m"), `output template keeps ${field}`);
});

test("spec fitness is approved before implementation and not reopened as a routine completion gate", () => {
  has(guidance(ADR_NEW), "match your intent");
  has(guidance(ADR_IMPL), "implementation intent baseline");
  has(guidance(ADR_IMPL_REVIEW), "routine post-implementation gate");
  has(guidance(SUFFICIENCY), "review baseline");
});

test("sufficiency review applies mutation and existing tooling without installing anything", () => {
  for (const entry of [SUFFICIENCY, ADR_IMPL_REVIEW])
    assert.ok(reachable(entry).has(IMPLEMENTATION_EVIDENCE), `${entry} reaches the evidence rules`);
  has(guidance("references/implementation-evidence.md"), "mutation", "Do not install new tools");
});

test("implementation, review and report roles reach the boundary-documentation and test rules", () => {
  for (const entry of [ADR_IMPL, ADR_IMPL_REVIEW, SUFFICIENCY, NECESSITY, WRITER])
    assert.ok(reachable(entry).has(IMPLEMENTATION_EVIDENCE), `${entry} reaches the evidence rules`);
});

test("implementation review keeps the materialized contract evidence headings and fields", () => {
  // The validator enforces that PASS needs every contractCoverage row PROVEN.
  const review = guidance(ADR_IMPL_REVIEW, WRITER);
  has(review, "ADR contract coverage", "Residual risks");
  has(review, "adr-impl-review-materialize.mjs");
});

test("ADR rationale quality is judged by the named Driver and alternative rules", () => {
  has(readCore(REVIEWER), "R13 — Decision Drivers", "R14 — Realistic alternatives");
});

test("repair guidance and Mermaid keep the labels the validator reads", () => {
  const writer = guidance(WRITER);
  has(writer, "FIX_REQUIRED", "BLOCK", "%% requirement: Vn");
  has(writer, "Files and symbols to change", "Scope not to touch", "Completion criteria");
});

test("human-facing review reports reach one writing guide and the common owners", () => {
  const guide = plugin("references/review-report-writing.md");
  for (const entry of [ADR_REVIEW, ADR_SYNC, ADR_IMPL_REVIEW, ADR_IMPL_REFACTOR, WRITER])
    assert.ok(reachable(entry).has(guide), `${entry} reaches review-report-writing.md`);
  const fromGuide = reachable("references/review-report-writing.md");
  for (const target of [
    "skills/report-writer/SKILL.md",
    "skills/adr-impl-review/references/review-hiking.md",
    "skills/adr-impl-review/references/visualization.md",
  ])
    assert.ok(fromGuide.has(plugin(target)), `the guide reaches ${target}`);
  const common = "skills/report-writer/";
  const commonLinks = markdownLinks(`${common}SKILL.md`);
  for (const owner of ["diagrams", "review-results", "editorial-review", "explanation-design"])
    assert.ok(commonLinks.has(path.join(ROOT, common, `references/${owner}.md`)));
  // The renderer labels At a glance "Abstract"; the schema owns the diagram fields.
  has(guidance(ADR_IMPL_REVIEW, WRITER), "Abstract", "diagramOmissionReason", "`diagramIds`");
});

test("every workflow that executes verification loads the execution boundary first", () => {
  const boundary = /`\$\{CLAUDE_PLUGIN_ROOT\}\/references\/execution-boundary\.md`/;
  for (const file of [
    "skills/adr-impl/SKILL.md",
    "skills/adr-impl-review/SKILL.md",
    "skills/adr-impl-refactor/SKILL.md",
    "agents/adr-impl-sufficiency-reviewer.md",
    "agents/adr-impl-necessity-reviewer.md",
    "agents/adr-impl-refactor-reviewer.md",
    "references/implementation-evidence.md",
  ])
    assert.match(readCore(file), boundary, `${file} must load the execution boundary`);
  const text = readCore("references/execution-boundary.md");
  for (const heading of [
    "## Where verification runs",
    "## Secrets",
    "## When only a live environment can show it",
  ])
    assert.ok(text.includes(heading), `execution boundary keeps ${heading}`);
});
