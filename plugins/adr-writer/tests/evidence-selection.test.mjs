import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carriedChanges, changedProbes } from "../evals/skills/evidence-selection.mjs";
import { catalog } from "../evals/skills/catalog.mjs";

const EVALS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../evals");

test("a prompt carries a change when it embeds a changed line or names the changed file", () => {
  const probes = [
    {
      file: "plugins/adr-writer/references/implementation-evidence.md",
      lines: ["A passing test only shows that no counterexample was found."],
      mention: "references/implementation-evidence.md",
    },
    {
      file: "plugins/adr-writer/references/unrelated.md",
      lines: ["This sentence appears in no prompt at all, anywhere."],
      mention: "references/unrelated.md",
    },
  ];
  assert.deepEqual(
    carriedChanges("…A passing test only shows that no counterexample was found.…", probes),
    ["plugins/adr-writer/references/implementation-evidence.md"],
  );
  assert.deepEqual(
    carriedChanges("Read ${CLAUDE_PLUGIN_ROOT}/references/implementation-evidence.md", probes),
    ["plugins/adr-writer/references/implementation-evidence.md"],
  );
  assert.deepEqual(carriedChanges("Nothing relevant here.", probes), []);
});

test("every catalog case ID is a whole string literal, so new-case detection is exact", async () => {
  const sources = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".mjs")) sources.push(readFileSync(full, "utf8"));
    }
  };
  walk(EVALS);
  const text = sources.join("\n");
  const missing = (await catalog())
    .map((c) => c.id)
    .filter((id) => !['"', "'", "`"].some((q) => text.includes(`${q}${id}${q}`)));
  assert.deepEqual(missing, []);
});

test("a file name without a directory is not a mention", () => {
  const [probe] = changedProbes("HEAD", ["plugins/adr-writer/README.md"]);
  assert.equal(probe.mention, null);
});

// Generic code lines of a new test (`import path from "node:path";`) appear in
// execution fixtures, so a file the model is never given must not become a probe.
test("only shipped plugin content can be carried", () => {
  assert.deepEqual(
    changedProbes("HEAD", [
      "README.md",
      "docs/development/validation-and-release.md",
      "plugins/adr-writer/tests/evaluation-cache.test.mjs",
      "plugins/adr-writer/evals/lib/harness.mjs",
      "plugins/adr-writer/integration-tests/mermaid.test.mjs",
    ]),
    [],
  );
});

test("a skill body that points at another skill carries a change to it", () => {
  const [probe] = changedProbes("HEAD", ["plugins/adr-writer/skills/adr-new/SKILL.md"]);
  assert.equal(probe.mention, "adr-new/SKILL.md");
  assert.deepEqual(carriedChanges("Then follow ../adr-new/SKILL.md for drafting.", [probe]), [
    "plugins/adr-writer/skills/adr-new/SKILL.md",
  ]);
});
