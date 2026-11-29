import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compareRuleDoc, ruleSections } from "../scripts/rules-doc-diff.mjs";
import { SEEDED_RULE_DOCS } from "../scripts/adr-lint-lib.mjs";
import { PLUGIN_ROOT, TEMPLATES, withTmp, write } from "./helpers.mjs";

const DIFF = path.join(PLUGIN_ROOT, "scripts", "rules-doc-diff.mjs");

const TEMPLATE = `# Rules

Intro line.

## Status

- Never use Done.

### Transitions

Proposed to Accepted.

## Decision log

Keep one line per change.

<!-- adr-writer:rules-version 0.18.1 — seeded -->
`;

test("sections are keyed by heading path and ignore blank lines and the stamp", () => {
  const sections = ruleSections(TEMPLATE);
  assert.deepEqual(
    [...sections.keys()],
    ["Rules", "Rules > Status", "Rules > Status > Transitions", "Rules > Decision log"],
  );
  assert.deepEqual(sections.get("Rules > Decision log"), ["Keep one line per change."]);
});

test("a hand-edited copy reports changed lines, upstream sections and house sections apart", () => {
  const repo = TEMPLATE.replace("- Never use Done.", "- Never use Done or Fertig.")
    .replace(
      "## Decision log\n\nKeep one line per change.\n",
      "## House rule\n\nWrite in Korean.\n",
    )
    .replace("0.18.1", "0.17.0");
  const result = compareRuleDoc("concepts.md", repo, TEMPLATE);
  assert.equal(result.state, "differs");
  assert.equal(result.repoVersion, "0.17.0");
  assert.equal(result.templateVersion, "0.18.1");
  assert.equal(result.identical, 2);
  assert.deepEqual(result.changed, [
    {
      heading: "Rules > Status",
      repoOnlyLines: ["- Never use Done or Fertig."],
      templateOnlyLines: ["- Never use Done."],
    },
  ]);
  assert.deepEqual(result.templateOnly, [{ heading: "Rules > Decision log", lines: 1 }]);
  assert.deepEqual(result.repoOnly, [{ heading: "Rules > House rule", lines: 1 }]);
  assert.equal(compareRuleDoc("concepts.md", TEMPLATE, TEMPLATE).state, "identical");
  assert.equal(compareRuleDoc("concepts.md", null, TEMPLATE).state, "missing");
});

test("the CLI compares the seeded copies with the installed templates", () => {
  withTmp((dir) => {
    for (const name of SEEDED_RULE_DOCS)
      copyFileSync(path.join(TEMPLATES, name), write(dir, `docs/adr/${name}`, ""));
    const run = (...args) =>
      spawnSync(process.execPath, [DIFF, ...args], { cwd: dir, encoding: "utf8" });
    const same = run();
    assert.equal(same.status, 0, same.stderr);
    assert.match(same.stdout, /concepts\.md: identical/);
    const file = path.join(dir, "docs/adr/structure.md");
    writeFileSync(file, readFileSync(file, "utf8") + "\n## Local tables\n\nOne table per file.\n");
    const differs = run("--doc", "structure.md", "--json");
    assert.equal(differs.status, 1);
    const [doc] = JSON.parse(differs.stdout);
    assert.deepEqual(
      doc.repoOnly.map((s) => s.heading.split(" > ").at(-1)),
      ["Local tables"],
    );
    assert.equal(run("--doc", "glossary.md").status, 2);
  });
});
