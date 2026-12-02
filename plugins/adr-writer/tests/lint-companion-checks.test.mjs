// Checks the reviewer used to make by eye, now reported by adr-structure-lint as warnings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateMappingShape } from "../scripts/adr-lint-lib.mjs";
import { parseLint, withTmp, write } from "./helpers.mjs";
import { seedClean } from "./structure-lint-helpers.mjs";

const MAPPING = "docs/adr/.mapping.json";
const editMapping = (dir, edit) => {
  const file = path.join(dir, MAPPING);
  const mapping = JSON.parse(readFileSync(file, "utf8"));
  edit(mapping.categories["identity/login"], mapping);
  writeFileSync(file, JSON.stringify(mapping));
};
const warned = (result, rule) => result.warnings.filter((w) => w.rule === rule);

test("a Related link to a Superseded ADR names its successor, except from the successor itself", () => {
  withTmp((dir) => {
    seedClean(dir);
    const successor = "docs/adr/identity/login/0003-adaptive-limit.md";
    const replaced = "docs/adr/identity/login/0002-rate-limit.md";
    const status = "Superseded by [ADR 0003](./0003-adaptive-limit.md)";
    const body = readFileSync(path.join(dir, replaced), "utf8").replace(
      "## Status\nProposed",
      `## Status\n${status}`,
    );
    write(dir, replaced, body);
    write(
      dir,
      successor,
      `# ADR 0003: 적응형 리밋\n\nDate: 2026-07-03\n\n## Status\nProposed\n\n## Context\nc\n\n## Decision Drivers\n- a\n- b\n- c\n\n## Decision\nd\n\n### 대안 검토\n- a\n- b\n\n## Consequences\nok\n\n## Related\n- [0002](./0002-rate-limit.md)\n`,
    );
    editMapping(dir, (entry) => {
      entry.adrs[1].status = status;
      entry.adrs.push({ path: successor, status: "Proposed", summary: "적응형 리밋" });
    });
    const result = parseLint(dir);
    assert.equal(result.code, 0, JSON.stringify(result.errors));
    const hits = warned(result, "related-superseded");
    assert.deepEqual(
      hits.map((w) => w.where),
      ["docs/adr/identity/login/0001-password-policy.md"],
    );
    assert.match(
      hits[0].msg,
      /link its successor docs\/adr\/identity\/login\/0003-adaptive-limit\.md/,
    );
  });
});

test("tableDocs that do not exist and PRD citations in a decision log are reported", () => {
  withTmp((dir) => {
    seedClean(dir);
    editMapping(dir, (entry) => {
      entry.tableDocs = ["docs/tables/users.md"];
    });
    write(
      dir,
      "docs/adr/identity/login/decision-log.md",
      "# Decision log\n\n- 2026-07-02: 12자로 상향 — per ALPS Section 7.2 rubric\n",
    );
    const before = parseLint(dir);
    assert.equal(before.code, 0, JSON.stringify(before.errors));
    assert.equal(warned(before, "tabledocs-missing").length, 1);
    assert.deepEqual(
      warned(before, "decision-log-prd-reference").map((w) => w.where),
      ["docs/adr/identity/login/decision-log.md:3"],
    );
    write(dir, "docs/tables/users.md", "# users\n");
    write(
      dir,
      "docs/adr/identity/login/decision-log.md",
      "# Decision log\n\n- 2026-07-02: 12자로 상향\n",
    );
    const after = parseLint(dir);
    assert.equal(warned(after, "tabledocs-missing").length, 0);
    assert.equal(warned(after, "decision-log-prd-reference").length, 0);
  });
});

test("the index reports an empty prerequisite category and an Accepted dependent of a Proposed one", () => {
  const record = (key, status) => ({
    path: `docs/adr/${key}/0001-${key}.md`,
    status,
    summary: key,
  });
  const issues = validateMappingShape({
    categories: {
      checkout: {
        adrs: [record("checkout", "Accepted (2026-07-01)")],
        dependsOn: ["cart", "pricing", "ledger"],
      },
      cart: { adrs: [record("cart", "Proposed")], dependsOn: [] },
      pricing: { adrs: [], dependsOn: [] },
      // An implemented decision does not finish a category that still holds a Proposed one.
      ledger: {
        adrs: [
          record("ledger", "Accepted (2026-06-01)"),
          { ...record("ledger", "Proposed"), path: "docs/adr/ledger/0002-ledger.md" },
        ],
        dependsOn: [],
      },
    },
  });
  const codes = (code) => issues.filter((i) => i.code === code);
  assert.equal(codes("dependson-empty-target").length, 1);
  assert.match(codes("dependson-empty-target")[0].msg, /depends on "pricing"/);
  assert.equal(codes("dependson-status-inversion").length, 2);
  assert.match(codes("dependson-status-inversion")[0].msg, /prerequisite "cart" is Proposed/);
  assert.match(codes("dependson-status-inversion")[1].msg, /prerequisite "ledger" is Proposed/);
  assert.ok(
    issues.filter((i) => i.level === "error").every((i) => !i.code.startsWith("dependson-")),
  );
});

test("the index reports an Accepted dependent of a Backlog-only prerequisite, not of a scheduled one", () => {
  const record = (key, status, n = 1) => ({
    path: `docs/adr/${key}/000${n}-${key}.md`,
    status,
    summary: key,
  });
  const issues = validateMappingShape({
    categories: {
      checkout: {
        adrs: [record("checkout", "Accepted (2026-07-01)")],
        dependsOn: ["cart", "tax", "payment"],
      },
      // Only deferred decisions: nothing implemented the prerequisite.
      cart: { adrs: [record("cart", "Backlog")], dependsOn: [] },
      // A deferred decision beside an implemented one does not undo the implementation.
      tax: {
        adrs: [record("tax", "Accepted (2026-06-01)"), record("tax", "Backlog", 2)],
        dependsOn: [],
      },
      // A scheduled decision beside a deferred one is reported as the unfinished work it is.
      payment: {
        adrs: [record("payment", "Proposed"), record("payment", "Backlog", 2)],
        dependsOn: [],
      },
    },
  });
  const inversions = issues.filter((i) => i.code === "dependson-status-inversion");
  assert.equal(inversions.length, 2, JSON.stringify(inversions));
  assert.match(
    inversions[0].msg,
    /prerequisite "cart" holds only Backlog ADRs; schedule and implement "cart"/,
  );
  assert.match(inversions[1].msg, /prerequisite "payment" is Proposed; implement "payment"/);
  assert.ok(inversions.every((i) => i.level === "warn"));
});
