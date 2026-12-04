import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parseLint, PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const ADR = "docs/adr/billing/0001-cap-refunds.md";
const adr = (status, rows, decision = "Refunds are capped per order.") => `# ADR 0001: Cap refunds

## Status

${status}

## Purpose

Refunds need a ceiling.

## Decision

${decision}

### Requirement contract

${rows.map((row) => `- ${row}`).join("\n")}

## Consequences

Support handles larger refunds.
`;

test("a missing Requirement contract heading is warned before the review expands the ADR", () => {
  withTmp((dir) => {
    write(
      dir,
      ADR,
      adr("Proposed", ["A refund needs a reason."]).replace(
        "### Requirement contract",
        "### 계약 행",
      ),
    );
    const rows = spawnSync(
      process.execPath,
      [
        path.join(PLUGIN_ROOT, "scripts/adr-impl-review-validate.mjs"),
        "--contract-rows",
        ADR,
        "--compact",
      ],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(rows.status, 0, rows.stderr);
    assert.equal(rows.stdout.trim(), "D0\tDecision");
    assert.match(rows.stderr, /requirement-contract-missing/);
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: {
          billing: {
            feature: "Billing",
            adrs: [{ path: ADR, status: "Proposed", summary: "Refunds are capped per order." }],
            dependsOn: [],
          },
        },
      }),
    );
    const lint = parseLint(dir);
    assert.ok(
      lint.warnings.some((w) => w.rule === "requirement-contract-missing"),
      JSON.stringify(lint.warnings),
    );
  });
});

test("an unindented line directly after a requirement bullet stays in that row", () => {
  withTmp((dir) => {
    write(
      dir,
      ADR,
      adr("Proposed", ["A refund needs a reason\nwritten by the customer.", "A refund is logged."]),
    );
    const rows = spawnSync(
      process.execPath,
      [path.join(PLUGIN_ROOT, "scripts/adr-impl-review-validate.mjs"), "--contract-rows", ADR],
      { cwd: dir, encoding: "utf8" },
    );
    assert.equal(rows.status, 0, rows.stderr);
    assert.deepEqual(
      JSON.parse(rows.stdout).map((row) => row.adrBasis),
      ["Decision", "A refund needs a reason written by the customer.", "A refund is logged."],
    );
  });
});
