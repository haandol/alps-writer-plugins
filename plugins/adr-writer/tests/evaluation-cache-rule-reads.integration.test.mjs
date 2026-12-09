// The result cache records what each fixture check reads from the seeded rule
// documents (ruleDocumentReads). These tests hold that model to the shipped
// checkers: editing any rule-document content outside what a check is recorded
// as reading must leave its output unchanged, or reused evidence would be stale.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createWorkspace, makeTools } from "../evals/regression/workspace.mjs";
import { chatChain } from "../evals/regression/fixtures.mjs";
import { ruleDocumentReads } from "../evals/lib/evaluation-cache.mjs";
import { STAMPED_RULE_DOCS } from "../scripts/adr-lint-lib.mjs";

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Rewrite every seeded rule document in the fixture, keeping the lines `keep` names. */
function perturb(root, keep) {
  for (const name of STAMPED_RULE_DOCS) {
    const file = path.join(root, "docs/adr", name);
    const lines = readFileSync(file, "utf8").split("\n");
    writeFileSync(
      file,
      lines.map((line) => (!line.trim() || keep(line) ? line : `${line} (perturbed)`)).join("\n"),
    );
  }
}

const outline = (line) => /^\s*(#{1,6}\s|```|~~~)/.test(line) || line.includes("rules-version");

const checks = [
  { kind: "structure", keep: outline },
  { kind: "invariants", keep: () => false },
  { kind: "prerequisites", categories: "chat", keep: () => false },
  { kind: "adr-list", keep: () => false },
  { kind: "adr-resolve", target: "docs/adr/chat/0001-session-length.md", keep: () => false },
  {
    kind: "rollup-references",
    removed: "chat/0003",
    keep: (line) => line.includes("chat/0003") || line.includes("0003"),
  },
];

for (const { keep, ...args } of checks)
  test(`the ${args.kind} check reads no rule-document content beyond its recorded dependency`, () => {
    const scratch = mkdtempSync(path.join(tmpdir(), "rule-reads-"));
    const root = path.join(scratch, "fixture");
    try {
      createWorkspace(root, chatChain(), PLUGIN);
      const tools = makeTools({ root, pluginRoot: PLUGIN, logPath: path.join(scratch, "log") });
      const reads = ruleDocumentReads({ tool: "run_check", arguments: args });
      assert.ok(!reads.includes("template:*"), "the check has a modelled dependency");
      const before = tools.call("run_check", args);
      perturb(root, keep);
      assert.deepEqual(tools.call("run_check", args), before);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });

// A policy suite is fixture code; it is recorded as reading no rule document.
test("no execution fixture's policy suite reads the seeded rule documents", async () => {
  const { catalog } = await import("../evals/skills/catalog.mjs");
  const execution = (await catalog()).filter((c) => c.type === "execution");
  assert.ok(execution.length > 0);
  assert.deepEqual(
    ruleDocumentReads({ tool: "run_check", arguments: { kind: "policy-tests" } }),
    [],
  );
  const names = new RegExp(
    `docs/adr|${STAMPED_RULE_DOCS.map((n) => n.replaceAll(".", "\\.")).join("|")}`,
  );
  for (const item of execution)
    for (const [file, text] of Object.entries(item.build()))
      if (file.startsWith("test/"))
        assert.doesNotMatch(String(text), names, `${item.id} ${file} reads a rule document`);
});
