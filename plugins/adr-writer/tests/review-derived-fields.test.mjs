import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fillDerivedFields } from "../scripts/adr-impl-review-materialize.mjs";
import { withTmp, write } from "./helpers.mjs";

const ADR = `# ADR 0001: Settle once

## Status

Proposed

## Decision

A retried request settles one payment.

### Requirement contract

- A retry with the same key returns the first result.

| Obligation | Observable evidence |
| ---------- | ------------------- |
| Keep keys 24 hours | A retry after 23 hours returns the first result |
`;

test("the materializer fills empty contract bases and computed metrics, never a written basis", () => {
  withTmp((dir) => {
    write(dir, "docs/adr/payments/0001-settle-once.md", ADR);
    const data = {
      adr: path.join(dir, "docs/adr/payments/0001-settle-once.md"),
      contractCoverage: [
        { contractId: "D0", adrBasis: "" },
        { contractId: "R1" },
        { contractId: "R2", adrBasis: "A paraphrase the validator must still compare" },
      ],
      findings: [
        { category: "Unverified risk" },
        { category: "Missing behavior" },
        { category: "Unverified risk" },
      ],
      metrics: { startedAt: "2026-11-29T10:00:00.000Z", unverifiedRiskCount: 0 },
    };
    const filled = fillDerivedFields(data, dir, new Date("2026-11-29T10:05:30.000Z"));
    assert.deepEqual(
      data.contractCoverage.map((row) => row.adrBasis),
      [
        "Decision",
        "A retry with the same key returns the first result.",
        "A paraphrase the validator must still compare",
      ],
    );
    assert.equal(data.metrics.unverifiedRiskCount, 2);
    assert.equal(data.metrics.completedAt, "2026-11-29T10:05:30.000Z");
    assert.equal(data.metrics.elapsedSeconds, 330);
    assert.deepEqual(filled, [
      "contractCoverage.D0.adrBasis",
      "contractCoverage.R1.adrBasis",
      "metrics.unverifiedRiskCount",
      "metrics.completedAt",
      "metrics.elapsedSeconds",
    ]);
    // A second pass has nothing left to fill.
    assert.deepEqual(fillDerivedFields(data, dir, new Date("2026-11-29T11:00:00.000Z")), []);
  });
});

test("the materializer leaves absent metrics absent", () => {
  withTmp((dir) => {
    const data = { findings: [{ category: "Unverified risk" }] };
    assert.deepEqual(fillDerivedFields(data, dir), []);
    assert.equal(data.metrics, undefined);
  });
});
