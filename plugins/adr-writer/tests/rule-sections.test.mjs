import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { findSection, ruleSections, SECTION_SETS as SETS } from "../scripts/rule-sections.mjs";
import { PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const SECTIONS = path.join(PLUGIN_ROOT, "scripts", "rule-sections.mjs");
const LAYOUT_SECTIONS = [
  "structure.md#Directory structure — DDD domain (bounded context) × feature (vertical slice)::own",
  "structure.md#Anti-pattern categories (forbidden for both context folders and feature sub-folders)",
];

const DOC = `# Rules

## Status — the lifecycle

Proposed or Accepted.

### Automatic transition rules

Promote after review.

## Conventions

Write in the user's language.
`;

test("a section runs to the next heading of its level, or to its first subsection with own", () => {
  assert.equal(
    findSection(DOC, "Status — the lifecycle").text,
    "## Status — the lifecycle\n\nProposed or Accepted.\n\n### Automatic transition rules\n\nPromote after review.",
  );
  assert.equal(
    findSection(DOC, "Status", { own: true }).text,
    "## Status — the lifecycle\n\nProposed or Accepted.",
  );
  assert.equal(
    findSection(DOC, "Automatic transition rules").text.split("\n")[0],
    "### Automatic transition rules",
  );
  assert.equal(findSection(DOC, "Missing"), null);
});

test("the repository copy wins, a missing section comes from the template, and legacy layouts read README", () => {
  withTmp((dir) => {
    const adrDir = path.join(dir, "docs/adr");
    write(
      dir,
      "docs/adr/concepts.md",
      "# Concepts\n\n## Status\n\nHouse rule: Proposed means agreed.\n",
    );
    const { results, toc } = ruleSections(
      [
        { name: "concepts.md", heading: "Status" },
        { name: "concepts.md", heading: "The abstraction ladder" },
        { name: "authoring-rules.md", heading: "Conventions" },
        { name: "structure.md", heading: "No such heading" },
      ],
      { adrDir },
    );
    assert.equal(results[0].source, path.join(adrDir, "concepts.md"));
    assert.match(results[0].text, /House rule/);
    assert.equal(results[1].source, "template concepts.md");
    assert.match(results[1].note, /absent from the repository copy/);
    assert.match(results[2].note, /the repository has no authoring-rules\.md/);
    assert.equal(results[3].text, null);
    assert.ok(toc.some((t) => t.doc === "concepts.md" && t.source === "template"));

    write(dir, "legacy/docs/adr/README.md", "# ADR\n\n## Status\n\nLegacy status rules.\n");
    const legacy = ruleSections([{ name: "concepts.md", heading: "Status" }], {
      adrDir: path.join(dir, "legacy/docs/adr"),
    }).results[0];
    assert.match(legacy.text, /Legacy status rules/);
    assert.match(legacy.note, /predates the README\/concepts split/);
  });
});

test("the CLI prints the requested sections and exits 1 when one is in neither copy", () => {
  withTmp((dir) => {
    const run = (...args) =>
      spawnSync(process.execPath, [SECTIONS, ...args], { cwd: dir, encoding: "utf8" });
    const found = run("--toc", "concepts.md#Status", "authoring-rules.md#Final-state wording");
    assert.equal(found.status, 0, found.stderr);
    assert.match(found.stdout, /### Automatic transition rules/);
    assert.match(found.stdout, /<!-- other sections of concepts\.md \(template\): -->/);
    assert.equal(run("concepts.md#Nothing here").status, 1);
    assert.equal(run("glossary.md#Terms").status, 2);
    assert.equal(run().status, 2);
  });
});

test("a ::own request stops at the first subsection and the table of contents skips printed ones", () => {
  withTmp((dir) => {
    const run = (...args) =>
      spawnSync(process.execPath, [SECTIONS, ...args], { cwd: dir, encoding: "utf8" });
    const own = run("concepts.md#Status::own", "concepts.md#Automatic transition rules");
    assert.equal(own.status, 0, own.stderr);
    assert.doesNotMatch(
      own.stdout.split("### Automatic transition rules")[0],
      /### Where evolution/,
    );
    const toc = run("--toc", "authoring-rules.md#Requirements — what the result must honor");
    const contents = toc.stdout.split("other sections of authoring-rules.md")[1];
    assert.doesNotMatch(contents, /Concrete numbers|Non-numeric requirements/);
    assert.match(contents, /## Conventions/);
  });
});

test("every named section set resolves in the templates", async () => {
  const { readFileSync } = await import("node:fs");
  const { SECTION_SETS } = await import("../scripts/rule-sections.mjs");
  for (const [set, requests] of Object.entries(SECTION_SETS))
    for (const request of requests) {
      const [name, heading] = request.split("#");
      const template = readFileSync(path.join(PLUGIN_ROOT, "templates", "adr", name), "utf8");
      assert.ok(findSection(template, heading.replace(/::own$/, "")), `${set}: ${request}`);
    }
});

// Claude Code saves Bash output past 30,000 characters to a file and Codex truncates
// past its tool output limit; a set must arrive inline, with room for repository edits.
const INLINE_OUTPUT_BUDGET = 28_500;

test("every named set prints within a host's inline tool output", () => {
  const SECTION_SETS = SETS;
  for (const set of Object.keys(SECTION_SETS)) {
    const r = spawnSync(
      process.execPath,
      [SECTIONS, "--adr-dir", "templates/adr", "--toc", "--set", set],
      { cwd: PLUGIN_ROOT, encoding: "utf8" },
    );
    assert.equal(r.status, 0, `${set}: ${r.stderr}`);
    assert.ok(
      r.stdout.length <= INLINE_OUTPUT_BUDGET,
      `${set} prints ${r.stdout.length} characters`,
    );
  }
});

// /adr-new prints its sets at the steps that use them and names the sections a
// case needs; together they still reach every line the former single author set
// printed, except two parts other owners cover: concepts.md's gray-zone summary,
// whose rule authoring-rules' "What to keep" and "What to exclude" (author-draft)
// own, and what a document review establishes, which the reviewer prints with
// "Intent completeness and provability".
test("/adr-new's sets and named sections reach every line of the former author set", async () => {
  const { readFileSync } = await import("node:fs");
  const template = (name) => readFileSync(path.join(PLUGIN_ROOT, "templates", "adr", name), "utf8");
  const lines = (request) => {
    const [name, heading] = request.split("#");
    const own = heading.endsWith("::own");
    const section = findSection(template(name), heading.replace(/::own$/, ""), { own });
    assert.ok(section, request);
    return Array.from(
      { length: section.lineEnd - section.lineStart + 1 },
      (_, i) => `${name}:${section.lineStart + i}`,
    );
  };
  const adrNew = readFileSync(path.join(PLUGIN_ROOT, "skills", "adr-new", "SKILL.md"), "utf8");
  const named = [
    ...adrNew.matchAll(/"((?:concepts|authoring-rules|structure|README)\.md#[^"]+)"/g),
  ].map(([, request]) => request);
  const reached = new Set(
    [
      "authoring-rules.md#What a document review establishes",
      ...["author", "author-draft", "author-write", "author-check", "layout"].flatMap(
        (set) => SETS[set],
      ),
      ...named,
    ].flatMap(lines),
  );
  const former = [
    "concepts.md#The abstraction ladder::own",
    "concepts.md#Named applications of the same test",
    "concepts.md#What an ADR is not (anti-patterns)",
    "authoring-rules.md#ADR admission gate — decide whether the decision belongs here",
    "authoring-rules.md#Decision identity check — update before create",
    "authoring-rules.md#What an ADR must satisfy — the regeneration test",
    "authoring-rules.md#The requirement gate and two filters",
    "authoring-rules.md#One ADR = one decision",
    "authoring-rules.md#Requirements — what the result must honor",
    "authoring-rules.md#What to exclude from an ADR",
    "authoring-rules.md#What to keep in an ADR",
    "authoring-rules.md#Decision Drivers",
    "authoring-rules.md#Decision-changing assumptions — use the existing structure",
    "authoring-rules.md#Alternatives — realistic comparison, not a quota",
    "concepts.md#Dependencies run one way; references are written in neither direction",
    "README.md#ADR template",
    "authoring-rules.md#Reading order — intent before detail",
    "authoring-rules.md#Final-state wording — record the result, not the transition",
    "authoring-rules.md#Prose style — say it in the fewest words, in the active voice",
    "authoring-rules.md#Code references — folder level only",
    "authoring-rules.md#API section",
    "authoring-rules.md#DB schema and access patterns — one change unit",
    "authoring-rules.md#Diagram selection",
    "authoring-rules.md#Conventions",
    "concepts.md#Status::own",
    "concepts.md#Automatic transition rules",
    "authoring-rules.md#ADR review checklist",
    "authoring-rules.md#Data documents — values that repeat per item",
    ...LAYOUT_SECTIONS,
  ];
  // A section the last heading of its document ends at the rules-version stamp, which no set needs.
  const stamp = (line) => /adr-writer:rules-version/.test(line);
  for (const request of former) {
    const [name] = request.split("#");
    const text = template(name).split("\n");
    const missing = lines(request).filter((at) => {
      const line = text[Number(at.split(":")[1]) - 1] ?? "";
      return !reached.has(at) && line.trim() && !stamp(line);
    });
    assert.deepEqual(missing, [], request);
  }
  for (const owner of ["What to keep in an ADR", "What to exclude from an ADR"])
    assert.ok(SETS["author-draft"].includes(`authoring-rules.md#${owner}`), owner);
  const reviewerAgent = readFileSync(path.join(PLUGIN_ROOT, "agents", "adr-reviewer.md"), "utf8");
  assert.match(reviewerAgent, /"Intent completeness and provability"/);
  const reviewer = new Set([...SETS.reviewer, ...SETS["reviewer-check"]]);
  assert.equal(reviewer.size, 10);
});

test("a set's table of contents omits the sections its sibling sets print", () => {
  const r = spawnSync(
    process.execPath,
    [SECTIONS, "--adr-dir", "templates/adr", "--toc", "--set", "author"],
    { cwd: PLUGIN_ROOT, encoding: "utf8" },
  );
  assert.equal(r.status, 0, r.stderr);
  const contents = r.stdout.split("other sections of authoring-rules.md")[1];
  assert.doesNotMatch(contents, /## Requirements|## Conventions|## ADR review checklist/);
  assert.match(contents, /## Changing an ADR/);
});

test("--skip replaces a section this session already printed with a marker", () => {
  withTmp((dir) => {
    const adrDir = path.join(dir, "docs/adr");
    const skip = (...args) =>
      spawnSync(process.execPath, [SECTIONS, "--adr-dir", adrDir, ...args], {
        encoding: "utf8",
      });
    const full = skip("concepts.md#Status");
    assert.equal(full.status, 0, full.stderr);
    const skipped = skip(
      "--skip",
      "concepts.md#Status",
      "concepts.md#Status::own",
      "concepts.md#Status",
    );
    assert.equal(skipped.status, 0, skipped.stderr);
    assert.equal((skipped.stdout.match(/skipped: already printed/g) ?? []).length, 2);
    assert.ok(!skipped.stdout.includes("### Automatic transition rules"));
    // Only the section's own text was printed before, so its subsections still print.
    const partly = skip("--skip", "concepts.md#Status::own", "concepts.md#Status");
    assert.ok(partly.stdout.includes("### Automatic transition rules"));
    // The short form of a heading names the same section.
    const set = skip("--set", "author-check", "--skip", "authoring-rules.md#ADR review checklist");
    assert.match(set.stdout, /ADR review checklist — skipped: already printed/);
    assert.equal(skip("--skip").status, 2);
  });
});

test("a section may name its rule document by path", () => {
  withTmp((dir) => {
    const adrDir = path.join(dir, "docs/adr");
    const r = spawnSync(
      process.execPath,
      [SECTIONS, "--adr-dir", adrDir, "docs/adr/authoring-rules.md#Conventions"],
      { encoding: "utf8" },
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^<!-- authoring-rules\.md # Conventions/m);
  });
});
