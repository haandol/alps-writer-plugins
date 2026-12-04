import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { commitAll, git, initRepo, PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const ADR = "docs/adr/billing/0001-cap-refunds.md";
const adr = (rows, decision = "Refunds are capped per order.") =>
  `# ADR 0001: Cap refunds\n\n## Status\n\nAccepted (2026-01-02)\n\n## Decision\n\n${decision}\n\n### Requirement contract\n\n${rows.map((row) => `- ${row}`).join("\n")}\n`;
const changes = (dir, base) => {
  const result = spawnSync(
    process.execPath,
    [
      path.join(PLUGIN_ROOT, "scripts/adr-impl-review-validate.mjs"),
      "--contract-rows",
      ADR,
      "--changed-since",
      base,
    ],
    { cwd: dir, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  return Object.fromEntries(JSON.parse(result.stdout).map((row) => [row.contractId, row.change]));
};

test("only rows added or reworded since the base are marked changed", () => {
  withTmp((dir) => {
    initRepo(dir);
    write(dir, ADR, adr(["A refund never exceeds the order total.", "A refund needs a reason."]));
    commitAll(dir, "base");
    git(dir, ["branch", "base"]);
    // Move one row, reword another and add a third on the working branch.
    write(
      dir,
      ADR,
      adr([
        "A refund over 500,000 KRW needs a manager.",
        "A refund needs  a reason.",
        "A refund never exceeds the order total, shipping included.",
      ]),
    );
    commitAll(dir, "revise");
    assert.deepEqual(changes(dir, "base"), {
      D0: "unchanged",
      R1: "changed",
      R2: "unchanged",
      R3: "changed",
    });
  });
});

test("a changed Decision and an ADR new since the base are marked changed", () => {
  withTmp((dir) => {
    initRepo(dir);
    write(dir, "README.md", "repo\n");
    commitAll(dir, "base");
    git(dir, ["branch", "base"]);
    write(dir, ADR, adr(["A refund needs a reason."]));
    assert.deepEqual(changes(dir, "base"), { D0: "changed", R1: "changed" });
    commitAll(dir, "add the ADR");
    git(dir, ["branch", "-f", "base"]);
    write(dir, ADR, adr(["A refund needs a reason."], "Refunds are capped per order and per day."));
    assert.deepEqual(changes(dir, "base"), { D0: "changed", R1: "unchanged" });
  });
});
