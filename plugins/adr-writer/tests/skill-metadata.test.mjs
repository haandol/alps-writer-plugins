// Guards the skill/document surface a user actually sees in the client UI.
//
// These are the invariants an audit caught by hand: /adr-impl-review shipped
// without an argument-hint even though three docs tell users to pass one, and a
// seeded template drew its pipeline in box-drawing characters against the
// project's Mermaid-first rule.
//
// Guidance prose is free to change. Assertions here pin only what a parser or
// fixture reads (frontmatter, headings that scripts resolve, output labels),
// named contract terms (commands, script paths, flags, rule IDs, verdict and
// Status labels), link reachability, and one short anchor for each safety,
// approval or destructive-action rule. Meaning is judged by the evals
// (docs/development/validation-and-release.md, "Scenario and obligation design").

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readSkillContract } from "./helpers/skill-contract.mjs";
import { SEEDED_RULE_DOCS } from "../scripts/adr-lint-lib.mjs";
import { findSection } from "../scripts/rule-sections.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ADR_ROOT = path.join(HERE, "..");
const PLUGINS_ROOT = path.join(ADR_ROOT, "..");
const ALPS_ROOT = path.join(PLUGINS_ROOT, "alps-writer");

// AGENTS.md: each standalone plugin exposes at most ten public skills.
const MAX_PUBLIC_SKILLS = 10;

function read(absolutePath) {
  return readSkillContract(absolutePath);
}
const adr = (...segments) => read(path.join(ADR_ROOT, ...segments));
const alps = (...segments) => read(path.join(ALPS_ROOT, ...segments));

/** Assert a term is present, tolerating line wraps inside it. */
function mentions(source, text, label = text, flags = "") {
  const pattern = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  assert.match(source, new RegExp(pattern, flags), `must name ${label}`);
}

function frontmatter(source) {
  const match = source.match(/^---\n([\s\S]*?)\n---/);
  assert.ok(match, "SKILL.md must open with a YAML frontmatter block");
  return match[1];
}

function skillFiles() {
  const found = [];
  for (const plugin of ["adr-writer", "alps-writer"]) {
    const skillsDir = path.join(PLUGINS_ROOT, plugin, "skills");
    for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      found.push({
        id: `${plugin}/${entry.name}`,
        file: path.join(skillsDir, entry.name, "SKILL.md"),
      });
    }
  }
  assert.ok(found.length >= 7, "expected to discover every skill in both plugins");
  return found;
}

test("each standalone plugin exposes at most ten skills including aliases", () => {
  for (const plugin of ["alps-writer", "adr-writer", "ontology-writer"]) {
    const skills = readdirSync(path.join(PLUGINS_ROOT, plugin, "skills"), {
      recursive: true,
    }).filter((file) => String(file).endsWith(`${path.sep}SKILL.md`));
    assert.ok(
      skills.length > 0 && skills.length <= MAX_PUBLIC_SKILLS,
      `${plugin}: ${skills.length} public skills`,
    );
  }
});

test("the Claude manifest relies on standard hook auto-discovery", () => {
  const manifest = JSON.parse(adr(".claude-plugin", "plugin.json"));
  const hooks = JSON.parse(adr("hooks", "hooks.json"));

  assert.equal(
    Object.hasOwn(manifest, "hooks"),
    false,
    "hooks/hooks.json is auto-discovered; declaring it in the manifest loads it twice",
  );
  assert.ok(hooks.hooks.SessionStart, "the auto-discovered hook file must register SessionStart");
});

// A skill that parses an argument must advertise it, or the client shows no hint
// and the argument looks unsupported. /alps-init takes none, so it is exempt.
test("every argument-taking skill declares an argument-hint", () => {
  for (const { id, file } of skillFiles()) {
    if (id.endsWith("/alps-init")) continue;
    assert.match(frontmatter(read(file)), /^argument-hint:/m, `${id} is missing argument-hint`);
  }
});

// The regression: docs told users to run `/adr-impl-review <category>` while the
// skill advertised no argument at all.
test("adr-impl-review advertises the argument its own procedure parses", () => {
  const source = adr("skills", "adr-impl-review", "SKILL.md");
  assert.match(frontmatter(source), /^argument-hint:.*adr-path-or-category/m);
  mentions(source, "category key");
  mentions(source, "--base");
});

// Three commands review: /adr-review judges how the ADR is WRITTEN, /adr-sync
// judges ADR↔code, /adr-impl-review judges the implementation. They name each
// other so a user landing on one finds the right one, and the sweep stays
// report-only because an editing sweep would fan one misjudgment across every ADR.
test("adr-review delegates to adr-reviewer, stays report-only, and routes to the other reviews", () => {
  const review = adr("skills", "adr-review", "SKILL.md");
  mentions(review, "adr-reviewer");
  mentions(review, "Report-only");
  mentions(review, "/adr-sync");
  mentions(review, "/adr-impl-review");
  mentions(adr("skills", "adr-sync", "SKILL.md"), "/adr-review");
  mentions(adr("agents", "adr-reviewer.md"), "/adr-review");
});

// /adr-new authors under the same rules adr-reviewer applies. Self-check is the
// default, so /adr-new must carry the absence axes the reviewer used to own
// (R18a, R19) and point at the post-save /adr-review for an independent read.
test("/adr-new keeps pre-save self-checks and recommends the saved-document review", () => {
  const adrNew = adr("skills", "adr-new", "SKILL.md");
  mentions(adrNew, "R18a");
  mentions(adrNew, "R19");
  // the confirmation line tells the user whether an independent read was used
  mentions(adrNew, "independent read:");
  mentions(adrNew, "/adr-review");
  // approval anchor: the follow-up never reviews a candidate before its approved save
  mentions(adrNew, "unsaved/unapproved");

  // The client routes delegation by description; it must not send /adr-new drafts here.
  const description =
    frontmatter(adr("agents", "adr-reviewer.md")).match(/^description:\s*(.+)$/m)?.[1] ?? "";
  assert.ok(description, "adr-reviewer must declare a description");
  assert.doesNotMatch(description, /\/adr-new/);
});

// /adr-new step 6(b) walks the seeded checklist instead of restating the rules,
// so the checklist must keep every axis it delegates. The section is located
// with the shipped rule-sections parser that workflows use to read it.
test("the seeded checklist carries every axis /adr-new delegates to it", () => {
  const checklist = findSection(
    adr("templates", "adr", "authoring-rules.md"),
    "ADR review checklist",
  );
  assert.ok(checklist, "authoring-rules.md must keep the ADR review checklist section");

  for (const axis of [
    "Regeneration test",
    "Requirement values appear verbatim",
    "Non-numeric requirements survived too",
    "No tuning values",
    "Code-readthrough test",
    "Gray-zone check",
    "Decision Drivers",
    "Realistic alternatives",
    "One ADR = one decision",
    "No forbidden items",
    "Prose style",
    "Final-state wording",
  ]) {
    mentions(checklist.text, `**${axis}**`, `checklist axis ${axis}`);
  }

  // /adr-new must point at it by name and path, or it works from remembered rules.
  const adrNew = adr("skills", "adr-new", "SKILL.md");
  mentions(adrNew, "ADR review checklist");
  mentions(adrNew, "docs/adr/authoring-rules.md");
});

// Every user-facing prompt / seeded template that could carry a diagram: the
// skills, the agent definitions, the ADR docs copied into docs/adr/, and the
// ALPS explainer.
function diagramTargets() {
  const markdownIn = (...segments) => {
    const dir = path.join(...segments);
    return readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .map((f) => path.join(dir, f));
  };
  return [
    ...skillFiles().map((s) => s.file),
    path.join(ALPS_ROOT, "templates", "alps", "about-alps.md"),
    ...markdownIn(ADR_ROOT, "agents"),
    ...markdownIn(ADR_ROOT, "templates", "adr"),
  ];
}

// Mermaid-first (CLAUDE.md). Directory trees drawn with ├── └── are the one
// documented exception; anything else using box-drawing characters is a diagram
// that should have been Mermaid.
test("user-facing prompts and templates draw diagrams in Mermaid, not ASCII", () => {
  for (const file of diagramTargets()) {
    const offenders = read(file)
      .split("\n")
      .map((line, index) => [index + 1, line])
      .filter(([, line]) => /[─│┌┐└┘┬┴┼]/.test(line) && !/├──|└──/.test(line));

    assert.deepEqual(
      offenders,
      [],
      `${path.relative(PLUGINS_ROOT, file)} uses box-drawing characters outside a directory tree — use Mermaid`,
    );
  }
});

// The same defect class as box-drawing, but with arrow glyphs: a flow drawn as
// ```text  A → B → C  ```. Scoped to `text`/untagged fences whose lines are
// almost entirely arrows, so the many legitimate uses stay unflagged — prose
// arrows, `bash` fences whose comments say "code → ADR", and the output-format
// templates in agents/ and the ADR skills, which are report skeletons, not
// diagrams.
test("flow diagrams are Mermaid, not arrow-glyph text blocks", () => {
  for (const file of diagramTargets()) {
    const source = read(file);
    const offenders = [];

    for (const block of source.matchAll(/^```(\w*)\n([\s\S]*?)^```/gm)) {
      const [, lang, body] = block;
      if (lang && lang !== "text") continue;

      const lines = body.split("\n").filter((line) => line.trim());
      // A flow diagram: most lines carry an arrow, and none look like the
      // markdown headings/bullets/tables of an output-format skeleton.
      const arrowed = lines.filter((line) => /[→←↔▼▲]/.test(line)).length;
      const structural = lines.filter((line) => /^\s*(#{1,6} |[-*|] |\| )/.test(line)).length;
      if (lines.length && arrowed >= lines.length / 2 && structural === 0) {
        offenders.push(body.trim().split("\n")[0]);
      }
    }

    assert.deepEqual(
      offenders,
      [],
      `${path.relative(PLUGINS_ROOT, file)} draws a flow with arrow glyphs in a text block — use Mermaid`,
    );
  }
});

// The seeded doc set. /adr-new copies these into docs/adr/ on first use, and
// three prompts (adr-new, adr-reviewer, adr-impl-sufficiency-reviewer) fall back
// to reading them from the plugin root. If a file is added to templates/adr/ but
// the seeding step is not updated, users never receive it — which is exactly how
// decision-log.template.md's format stayed prompt-only.
test("every ADR template on disk is named in the /adr-new seeding step", () => {
  const templateDir = path.join(ADR_ROOT, "templates", "adr");
  const onDisk = readdirSync(templateDir).sort();
  const seedStep = adr("skills", "adr-new", "SKILL.md");

  // mapping.schema.json is referenced separately (as the schema for the mapping
  // file), not copied as a rule doc — assert it is still cited somewhere.
  assert.match(seedStep, /mapping\.schema\.json/);

  for (const file of onDisk.filter((f) => f !== "mapping.schema.json")) {
    assert.ok(seedStep.includes(file), `templates/adr/${file} is never seeded by /adr-new`);
  }
});

// ── requirement-value preservation (R18/R19) ──────────────────────────────
// An ADR must carry the values the RESULT has to honor while leaving tuning
// values in code. Each stage that could filter them out names the rule by its
// contract term; whether a stage actually keeps a value is judged by the evals.
test("every stage that writes, filters or reconciles an ADR body names the requirement-value rules", () => {
  const rules = adr("templates", "adr", "authoring-rules.md");
  mentions(rules, "Requirement gate");
  mentions(rules, "tuning value");
  mentions(rules, "ADR first, code second");
  assert.ok(findSection(rules, "Non-numeric requirements"), "the Non-numeric requirements section");
  const major = rules.match(/- \*\*Log it \(major\)\*\*[^\n]*/)?.[0] ?? "";
  mentions(major, "requirement value", "a requirement value change logged as major");

  const stages = {
    "agents/adr-reviewer.md": ["R18", "R19", "non-numeric requirement"],
    "skills/adr-new/SKILL.md": ["requirement value", "non-numeric requirement"],
    "skills/adr-sync/SKILL.md": ["[Missing requirement]", "non-numeric requirement"],
    "skills/adr-rollup/SKILL.md": ["requirement value", "non-numeric requirement"],
    "skills/adr-impl/SKILL.md": ["requirement value", "non-numeric requirement"],
    "agents/adr-impl-sufficiency-reviewer.md": ["requirement value", "non-numeric requirement"],
    "agents/adr-impl-necessity-reviewer.md": ["requirement value"],
    "agents/adr-impl-review-report-writer.md": ["evidence-synthesis.md"],
    "templates/adr/concepts.md": ["regeneration test"],
  };
  for (const [rel, terms] of Object.entries(stages)) {
    const source = read(path.join(ADR_ROOT, rel));
    for (const term of terms) mentions(source, term, `${rel}: ${term}`, "i");
  }
  // Contract rows come from the validator's own derivation flag.
  mentions(
    adr("skills", "adr-impl-review", "references", "evidence-synthesis.md"),
    "--contract-rows",
  );
  mentions(
    alps("skills", "feature-to-adr", "SKILL.md"),
    "requirement value",
    "feature-to-adr",
    "i",
  );
});

test("the ADR admission gate is named in the rules and in every decision path", () => {
  for (const source of [
    adr("templates", "adr", "authoring-rules.md"),
    adr("templates", "adr", "concepts.md"),
  ]) {
    mentions(source, "ADR admission gate");
    mentions(source, "implementation substitution test");
  }

  for (const rel of [
    "skills/adr-new/SKILL.md",
    "skills/adr-impl/SKILL.md",
    "skills/adr-sync/SKILL.md",
    "skills/adr-rollup/SKILL.md",
    "skills/adr-impl-review/references/deep-review.md",
    "agents/adr-reviewer.md",
    "agents/adr-impl-sufficiency-reviewer.md",
  ]) {
    mentions(read(path.join(ADR_ROOT, rel)), "admission", `${rel}: the admission gate`, "i");
  }
  // the code-level discretion label impl-review must not promote into a finding
  mentions(
    adr("skills", "adr-impl-review", "references", "deep-review.md"),
    "`Undecided behavior`",
  );
});

test("decision identity is checked before a new ADR is created", () => {
  for (const source of [
    adr("templates", "adr", "authoring-rules.md"),
    adr("templates", "adr", "concepts.md"),
  ]) {
    mentions(source, "Decision identity check", "the decision identity check", "i");
    mentions(source, "update before create");
  }

  // The check precedes the steps that write: repository setup and number allocation.
  const adrNew = adr("skills", "adr-new", "SKILL.md");
  const check = adrNew.indexOf("Decision identity check — update before create");
  assert.ok(check >= 0, "/adr-new must cite the decision identity check section");
  for (const write of ["references/repository-setup.md", "adr-draft.mjs init"]) {
    const at = adrNew.indexOf(write);
    assert.ok(at >= 0, `/adr-new must name ${write}`);
    assert.ok(check < at, `/adr-new must run the decision identity check before ${write}`);
  }
  mentions(adrNew, "/adr-impl <existing-category>");

  mentions(alps("skills", "feature-to-adr", "SKILL.md"), "decision identity check");
  mentions(adr("skills", "adr-sync", "SKILL.md"), "decision identity check");
});

// The prose rule is R20, advisory so a style nit cannot outweigh a missing
// requirement. "Make it shorter" must never read as license to delete content.
test("prose style (R20) stays advisory and never cuts content", () => {
  // destructive-content anchor, stated once in the rules
  mentions(adr("templates", "adr", "authoring-rules.md"), "Never trade completeness for brevity");

  const adrNew = adr("skills", "adr-new", "SKILL.md");
  mentions(adrNew, "references/reader-first-writing.md");
  assert.ok(existsSync(path.join(ADR_ROOT, "references", "reader-first-writing.md")));

  // the reviewer's report heading carries the rule ID and its advisory class
  mentions(adr("agents", "adr-reviewer.md"), "R20, advisory");
});

// ADR edits must state the final result rather than narrate what it replaced.
// Each path that writes ADR prose names the rule; the checklist axis is pinned above.
test("ADR mutation paths apply final-state wording", () => {
  for (const [name, source] of Object.entries({
    "adr-new": adr("skills", "adr-new", "SKILL.md"),
    "adr-impl": adr("skills", "adr-impl", "SKILL.md"),
    "adr-sync": adr("skills", "adr-sync", "SKILL.md"),
    "adr-rollup": adr("skills", "adr-rollup", "SKILL.md"),
    reviewer: adr("agents", "adr-reviewer.md"),
  })) {
    assert.match(source, /final[- ]state/i, `${name} must apply final-state wording`);
  }
});

// The seeded docs split by role: README.md is the index and concepts.md the
// working model. README must link concepts.md so a reader reaches the principle,
// and the seeded docs must not be named AGENTS.md — a team may already have its
// own docs/adr/AGENTS.md, and seeding would silently overwrite it.
test("README is the index and links to concepts.md, which holds the principle", () => {
  const dir = path.join(ADR_ROOT, "templates", "adr");
  const readme = read(path.join(dir, "README.md"));
  const concepts = read(path.join(dir, "concepts.md"));

  for (const name of [
    "single-level read test",
    "Regeneration test",
    "Requirement gate",
    "Stability gradient",
  ]) {
    mentions(concepts, name, `concepts.md: ${name}`);
  }
  mentions(readme, "[`concepts.md`](./concepts.md)", "the concepts.md link");
  // the principle is stated once, in concepts, not duplicated into the index
  assert.equal(findSection(readme, "The abstraction ladder"), null);

  assert.ok(!SEEDED_RULE_DOCS.includes("AGENTS.md"), "no seeded rule doc is AGENTS.md");
  assert.ok(!readdirSync(dir).includes("AGENTS.md"), "templates/adr holds no AGENTS.md");
});

// Directive publication and routing guards are exercised through the running
// hook in hook.test.mjs; this suite owns plugin packaging and skill metadata.
test("the hook command accepts either Codex or Claude plugin-root variables", () => {
  const hooks = JSON.parse(adr("hooks", "hooks.json"));
  assert.deepEqual(Object.keys(hooks.hooks), ["SessionStart"]);
  assert.equal(hooks.hooks.SessionStart[0].matcher, "startup|resume|clear|compact|fork");
  const command = hooks.hooks.SessionStart[0].hooks[0].command;

  for (const variable of ["PLUGIN_ROOT", "CLAUDE_PLUGIN_ROOT"]) {
    const env = { ...process.env };
    delete env.PLUGIN_ROOT;
    delete env.CLAUDE_PLUGIN_ROOT;
    env[variable] = ADR_ROOT;

    const result = spawnSync("/bin/sh", ["-c", command], {
      cwd: PLUGINS_ROOT,
      env,
      input: '{"hook_event_name":"SessionStart","source":"startup"}\n',
      encoding: "utf8",
    });

    assert.equal(
      result.status,
      0,
      `${variable}-only hook execution failed:\n${result.stderr || result.stdout}`,
    );
    assert.doesNotMatch(result.stderr, /Cannot find module/);
  }
});

// The preflight block is the handoff's output contract: its route labels and
// result verdicts are what the user and the evals read.
test("feature-to-adr reports routes and verdicts and re-imports against the canonical delegation", () => {
  const importer = alps("skills", "feature-to-adr", "SKILL.md");
  const preflight = importer.match(/```text\nFeature: [\s\S]*?```/)?.[0] ?? "";
  assert.ok(preflight, "feature-to-adr must show the compact preflight block");
  for (const label of [
    "ADR-owned:",
    "Implementation discretion:",
    "Legacy planning context:",
    "Unresolved:",
    "Transfer coverage:",
  ]) {
    mentions(preflight, label, `preflight label ${label}`);
  }
  const verdicts = preflight.match(/^Result: (.+)$/m)?.[1].split(" | ") ?? [];
  for (const verdict of ["ASK", "BLOCKED"]) assert.ok(verdicts.includes(verdict), verdict);

  mentions(importer, "${CLAUDE_PLUGIN_ROOT}/references/requirement-delegation.md");
  assert.equal(
    read(path.join(ALPS_ROOT, "references", "requirement-delegation.md")),
    adr("references", "requirement-delegation.md"),
    "handoff uses the canonical proposal/classification/approval boundary",
  );

  // re-import: the no-op label and the destructive-action anchor
  mentions(importer, "Semantic no-op");
  mentions(importer, "never delete or weaken", "the no-automatic-deletion rule", "i");
  // approval anchors: delegated proposals stay unapproved and the current ADR stays
  // authoritative until the user approves a re-import
  mentions(adr("references", "requirement-delegation.md"), "visibly unapproved");
  mentions(importer, "explicitly requests re-import");
  mentions(
    alps("skills", "feature-to-adr", "references", "reimport.md"),
    "until the user approves",
  );
});

// adr-writer stays independent of ALPS: after handoff no instruction loads the PRD.
test("no adr-writer instruction loads the PRD after handoff", () => {
  const tools = ["alps_template", "alps_document", "alps_section", "alps_glossary", "alps_export"];
  const loader = new RegExp(`\\b(?:${tools.join("|")})\\b|mcp__plugin_alps-writer`);
  const files = ["skills", "agents", "references"].flatMap((dir) =>
    readdirSync(path.join(ADR_ROOT, dir), { recursive: true })
      .map(String)
      .filter((file) => file.endsWith(".md"))
      .map((file) => path.join(ADR_ROOT, dir, file)),
  );
  assert.ok(files.length > 0);
  for (const file of files)
    assert.doesNotMatch(readFileSync(file, "utf8"), loader, path.relative(ADR_ROOT, file));
});

test("alps-init resumes from status in the numeric section order", () => {
  const init = alps("skills", "alps-init", "SKILL.md");
  mentions(init, "1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9", "the numeric section order");
  assert.doesNotMatch(init, /6 → 5/);
  mentions(init, "alps_document(action: 'status'");
  mentions(init, "`✅ Written`");
});

test("alps-init makes batch approval opt-in and NFR focus no deletion cap", () => {
  const init = alps("skills", "alps-init", "SKILL.md");
  // approval anchor
  mentions(init, "Batch is opt-in");
  mentions(init, "alps_section(action: 'save'");
  // safety anchor: the top-3 focus never drops a mandatory NFR
  mentions(alps("src", "guides", "05.md"), "not a deletion cap");
});

// The build copies src/guides and src/templates into dist verbatim, and dist is
// what the MCP server serves. Section 7 is where a requirement value first enters
// the pipeline, so the shipped copy must match and keep the anti-fabrication anchor.
test("ALPS Section 7 guide ships as built and never invents a requirement value", () => {
  const rel = ["guides", "07.md"];
  const guide = alps("src", ...rel);
  assert.equal(alps("dist", ...rel), guide, "dist/guides/07.md must match src (run bun run build)");
  mentions(guide, "Never invent a requirement value");
});

// The chapter template lands in the user's own .alps.xml, so its field label is
// the contract a guide-only fix would miss.
test("the Section 7 chapter template ships as built and keeps the requirement-values field", () => {
  const rel = ["templates", "chapters", "07-feature-spec.xml"];
  const chapter = alps("src", ...rel);
  assert.equal(alps("dist", ...rel), chapter, `dist/${rel.join("/")} must match src`);
  mentions(chapter, "Values the result must honor:");
});

// The decision-log seed is the single source for the log format. authoring-rules
// must point at it rather than carrying a second, drift-prone copy of the header.
test("the decision-log format has one source: the seed file", () => {
  const seed = adr("templates", "adr", "decision-log.template.md");
  assert.match(seed, /^# Decision Log: <category>/);
  assert.match(seed, /\*\*Current ADR\*\*/);

  const rules = adr("templates", "adr", "authoring-rules.md");
  assert.match(rules, /decision-log\.template\.md/);
  // The old inline copy of the file header must be gone, or the two can drift.
  assert.doesNotMatch(rules, /# Decision Log: <category>/);
});

// ── routing and confidence invariants ─────────────────────────────────────
// /adr-impl-review is report-only, so when it surfaces a decision disagreement
// it must NAME the command that owns the edit rather than leaving the user to guess.
test("impl-review routes ADR edits to the commands that own them", () => {
  const skill = adr("skills", "adr-impl-review", "SKILL.md");
  const routing = adr("skills", "adr-impl-review", "references", "remediation-routing.md");
  mentions(skill, "references/deep-review.md");
  mentions(
    adr("skills", "adr-impl-review", "references", "deep-review.md"),
    "remediation-routing.md",
  );
  mentions(skill, "report-only", "report-only", "i");
  const decisionChanged = routing.slice(routing.indexOf("- `Decision changed in code` →"));
  const block = decisionChanged.slice(0, decisionChanged.indexOf("- `Impl-fact mismatch`"));
  for (const cmd of [/\/adr-impl /, /\/adr-sync/, /\/adr-new/]) {
    assert.match(block, cmd, `the Decision-changed routing must name ${cmd}`);
  }
  // the decision change is major, so the log is part of the job
  assert.match(block, /decision-log\.md/);
  assert.match(block, /major/);
});

// The plugin must not run two confidence scales. The impl-review validator
// enforces the scale on findings JSON; the document reviewer must report on the
// scale that validator accepts.
test("the document reviewer reports on the confidence scale the impl-review validator accepts", () => {
  const reviewer = adr("agents", "adr-reviewer.md");
  const levels = reviewer.match(/\(confidence: ([a-z|]+)\)/)?.[1].split("|") ?? [];
  assert.ok(levels.length > 0, "adr-reviewer must state its confidence scale");

  const dir = mkdtempSync(path.join(tmpdir(), "adr-confidence-"));
  try {
    const findings = [...levels, "certain"].map((confidence) => ({ confidence }));
    writeFileSync(path.join(dir, "findings.json"), JSON.stringify({ findings }));
    writeFileSync(path.join(dir, "implementation-review.md"), "");
    const result = spawnSync(
      process.execPath,
      [path.join(ADR_ROOT, "scripts", "adr-impl-review-validate.mjs"), dir],
      { encoding: "utf8" },
    );
    const rejected = [...result.stderr.matchAll(/findings\[(\d+)\]\.confidence/g)].map((m) =>
      Number(m[1]),
    );
    assert.deepEqual(rejected, [levels.length], `validator output:\n${result.stderr}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// A PASS count is only as good as the rules the reviewer could reach, so the
// sweep reports unjudged axes in Scope instead of forking the verdict vocabulary.
test("the sweep reports unjudged axes and counts the reviewer's own verdicts", () => {
  const reviewer = adr("agents", "adr-reviewer.md");
  const verdicts = reviewer.match(/### Verdict\n(.+)\n/)?.[1].split(" | ") ?? [];
  assert.deepEqual(verdicts, ["PASS", "FIX_REQUIRED", "BLOCK"]);

  const sweep = adr("skills", "adr-review", "SKILL.md");
  mentions(sweep, "- Unjudged axes:");
  for (const verdict of verdicts) mentions(sweep, `<n> ${verdict}`, `the ${verdict} count`);
});

test("every automatic Status correction uses the exact-path transition script", () => {
  const script = "${CLAUDE_PLUGIN_ROOT}/scripts/adr-status-transition.mjs";
  assert.ok(existsSync(path.join(ADR_ROOT, "scripts", "adr-status-transition.mjs")));
  for (const skill of ["adr-impl", "adr-sync"])
    mentions(adr("skills", skill, "SKILL.md"), script, `${skill}: ${script}`);
  // /adr-impl reverts Status to Proposed while the code is reworked.
  assert.match(adr("skills", "adr-impl", "SKILL.md"), /adr-status-transition\.mjs \S+ Proposed/);
  // Backlog moves only on the user's request, through the same script.
  const target = adr("skills", "adr-impl", "references", "target-and-change.md");
  mentions(target, "happens only on the user's explicit request");
  mentions(target, "run `adr-status-transition.mjs <adr-path> Backlog`");
  mentions(
    adr("skills", "adr-impl", "SKILL.md"),
    "Do not move an ADR into or out of `Backlog` on your own",
  );
  mentions(
    adr("skills", "adr-import", "SKILL.md"),
    "Import never creates a `Backlog` ADR or moves one into or out of `Backlog`",
  );
});

// Local commits keep the hooks; anything that leaves the machine waits for the user.
test("adr-impl never bypasses hooks and publishes only on explicit request", () => {
  const impl = adr("skills", "adr-impl", "SKILL.md");
  mentions(impl, "never bypass hooks or rewrite commits");
  mentions(
    impl,
    "Push, pull requests, merges and branch or worktree removal happen only on the user's request.",
  );
  mentions(impl, "explicitly asks for publishing");
});

// The validator reads an ADR's `### Requirement contract` heading; the semantic
// diff labels are what a reviewer reads to tell inspected from unverified axes.
test("ADR interactions keep the parsed contract heading, the digest and the semantic-diff labels", () => {
  assert.match(adr("templates", "adr", "README.md"), /^### Requirement contract$/m);
  mentions(adr("skills", "adr-new", "SKILL.md"), "Decision Digest");
  for (const skill of ["adr-impl", "adr-sync"]) {
    const source = adr("skills", skill, "SKILL.md");
    mentions(source, "semantic diff", `${skill}: semantic diff`);
    mentions(source, "`Unchanged`", `${skill}: Unchanged`);
    mentions(source, "`Unverified`", `${skill}: Unverified`);
  }
});

// The comprehension-load rubric is shared; each caller loads it by path and the
// visible output is one advisory label that is never persisted.
test("Feature and ADR comprehension load is scored by the shared rubric and shown as one advisory line", () => {
  const label = "Comprehension load: <N>/10";
  const rubric = adr("references", "comprehension-load.md");
  mentions(rubric, label);
  // gating and persistence anchors
  mentions(rubric, "advisory");
  mentions(rubric, "Never write it", "the no-persistence rule");

  for (const [name, source] of Object.entries({
    "feature-to-adr": alps("skills", "feature-to-adr", "SKILL.md"),
    "adr-new": adr("skills", "adr-new", "SKILL.md"),
    "adr-impl": adr("skills", "adr-impl", "SKILL.md"),
    "adr-review": adr("skills", "adr-review", "SKILL.md"),
  })) {
    mentions(source, "comprehension-load.md", `${name}: the rubric`);
  }
  mentions(alps("src", "guides", "07.md"), label);
});
