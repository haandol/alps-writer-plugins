// A changed line is carried only when the prompt embeds it; the probe reads the change from git.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  carriedChanges,
  changedProbes,
  knownCaseIds,
} from "../evals/skills/evidence-selection.mjs";

test("a short edited line is carried when its surrounding block is embedded", () => {
  const root = mkdtempSync(path.join(tmpdir(), "probe-git-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    mkdirSync(path.join(root, "plugins/adr-writer/skills/demo"), { recursive: true });
    const file = "plugins/adr-writer/skills/demo/SKILL.md";
    const before =
      "# Demo\n\nA verdict is never more certain\nthan `PASS`.\n\nEnd of the skill body.\n";
    writeFileSync(path.join(root, file), before);
    git("add", ".");
    git("commit", "-qm", "base");
    writeFileSync(path.join(root, file), before.replace("`PASS`", "`FAIL`"));
    const probes = changedProbes("HEAD", [file], root);
    assert.equal(probes[0].mention, "demo/SKILL.md");
    const embedded = readFileSync(path.join(root, file), "utf8").replace("# Demo\n", "");
    assert.deepEqual(carriedChanges(`Skill text:\n${embedded}`, probes), [file]);
    assert.deepEqual(carriedChanges(before, probes), [], "the old text does not carry the change");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a case is known only when its whole ID is a string literal at the base", () => {
  const known = knownCaseIds(
    [{ id: "routing-sync" }, { id: "routing-syn" }, { id: "report-drilldown-overview" }],
    "HEAD",
  );
  assert.equal(known.has("routing-sync"), true);
  assert.equal(known.has("routing-syn"), false, "a prefix of an existing ID is still new");
  assert.equal(
    known.has("report-drilldown-overview"),
    false,
    "an ID that only prefixes longer IDs is new",
  );
});

test("a short line between blank lines and a deleted paragraph are carried in order", () => {
  const root = mkdtempSync(path.join(tmpdir(), "probe-git-blank-"));
  try {
    const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    mkdirSync(path.join(root, "plugins/adr-writer/skills/demo"), { recursive: true });
    const file = "plugins/adr-writer/skills/demo/SKILL.md";
    const before =
      "## Steps\n\n1. Read the ADR\n\n3. **Build the plan**\n\nOld paragraph to delete.\n\n4. Ship it\n";
    writeFileSync(path.join(root, file), before);
    git("add", ".");
    git("commit", "-qm", "base");
    const after = before
      .replace("**Build the plan**", "**Plan the build**")
      .replace("Old paragraph to delete.\n\n", "");
    writeFileSync(path.join(root, file), after);
    const probes = changedProbes("HEAD", [file], root);
    assert.deepEqual(carriedChanges(`Embedded:\n${after}`, probes), [file]);
    assert.deepEqual(carriedChanges(`Embedded:\n${before}`, probes), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
