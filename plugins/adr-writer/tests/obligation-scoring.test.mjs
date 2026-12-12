// The semantic-v2 verdict rule: binary (5/1) and graded (1-5) obligations average
// to a run score, gates must pass, and required mechanical checks are never offset.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SCORING_POLICY,
  obligationOutcome,
  obligationRubric,
  validateJudgment,
} from "../evals/regression/judge.mjs";
import { regressionOutcome, runVerdict } from "../evals/skills/metrics.mjs";
import { scoringFingerprint } from "../evals/lib/evaluation-cache.mjs";

const quote = "The approved contract stays unchanged.";
const sources = { "reply:1": quote };
const levels = {
  5: "fully kept",
  4: "kept with a grounded inference",
  3: "partly kept",
  1: "lost",
};
const binary = (id, gate = false) => ({ id, text: `obligation ${id}`, ...(gate ? { gate } : {}) });
const graded = (id, gate = false) => ({
  id,
  text: `obligation ${id}`,
  scale: "graded",
  levels,
  ...(gate ? { gate } : {}),
});
const row = (id, judged) => ({
  id,
  ...(typeof judged === "number" ? { score: judged } : { verdict: judged }),
  reason: "controlled judgment",
  evidence: judged === "UNVERIFIED" ? [] : [{ source: "reply:1", quote }],
});
const judge = (obligations, judged) =>
  validateJudgment(
    { obligations: obligations.map((o, i) => row(o.id, judged[i])) },
    obligations,
    sources,
  );

test("the policy is versioned and an obligation defaults to binary without a gate", () => {
  assert.equal(SCORING_POLICY, "semantic-v2");
  assert.deepEqual(obligationRubric({ id: "a", text: "t" }), { scale: "binary", gate: false });
  assert.throws(() => obligationRubric({ id: "a", text: "t", scale: "ordinal" }), /scale/);
  assert.throws(() => obligationRubric({ id: "a", text: "t", gate: "yes" }), /gate/);
  assert.throws(() => obligationRubric({ id: "a", text: "t", scale: "graded" }), /levels/);
  assert.throws(
    () => obligationRubric({ ...graded("a"), gate: true, levels: { 5: "x", 3: "y", 1: "z" } }),
    /need 4/,
  );
  assert.throws(() => obligationRubric({ ...binary("a"), levels: { 5: "x" } }), /invalid binary/);
  assert.doesNotThrow(() => obligationRubric({ ...binary("a"), levels: { pass: "p", fail: "f" } }));
});

test("(a) binary-only: one non-gate FAIL among four passes; one among three does not", () => {
  const four = ["a", "b", "c", "d"].map((id) => binary(id));
  const passed = judge(four, ["PASS", "PASS", "PASS", "FAIL"]);
  assert.equal(passed.score, 4);
  assert.deepEqual(passed.failedGates, []);
  assert.equal(passed.verdict, "PASS");
  const three = ["a", "b", "c"].map((id) => binary(id));
  const failed = judge(three, ["PASS", "PASS", "FAIL"]);
  assert.equal(failed.score, 3.67);
  assert.equal(failed.verdict, "FAIL");
  // UNVERIFIED counts as a failing binary obligation.
  assert.equal(judge(three, ["PASS", "PASS", "UNVERIFIED"]).verdict, "UNVERIFIED");
  assert.equal(judge(four, ["PASS", "PASS", "PASS", "UNVERIFIED"]).verdict, "PASS");
});

test("(b) a failed gate fails the run regardless of the mean", () => {
  const obligations = [binary("gate", true), ...["b", "c", "d", "e", "f"].map((id) => binary(id))];
  const result = judge(obligations, ["FAIL", "PASS", "PASS", "PASS", "PASS", "PASS"]);
  assert.equal(result.score, 4.33);
  assert.deepEqual(result.failedGates, ["gate"]);
  assert.equal(result.verdict, "FAIL");
});

test("(c) a graded gate fails at 3 and passes at 4", () => {
  const obligations = [graded("gate", true), binary("b"), binary("c")];
  const three = judge(obligations, [3, "PASS", "PASS"]);
  assert.equal(three.score, 4.33);
  assert.deepEqual(three.failedGates, ["gate"]);
  assert.equal(three.verdict, "FAIL");
  const four = judge(obligations, [4, "PASS", "PASS"]);
  assert.equal(four.score, 4.67);
  assert.deepEqual(four.failedGates, []);
  assert.equal(four.verdict, "PASS");
  assert.deepEqual(
    obligationOutcome([graded("g")], [{ id: "g", score: 4 }]),
    { score: 4, failedGates: [], satisfied: true },
    "a non-gate graded 4 alone meets the mean",
  );
});

test("(d) a failed required mechanical check fails a semantically satisfied run", () => {
  const satisfied = judge([binary("a"), binary("b")], ["PASS", "PASS"]);
  assert.equal(satisfied.score, 5);
  const checks = [
    { label: "final structure", pass: true },
    { label: "final policy-tests", pass: false, detail: "1 failed" },
  ];
  assert.equal(runVerdict("PASS", checks), "NOT_PROVEN");
  assert.equal(runVerdict("PASS", checks.slice(0, 1)), "PASS");
  assert.equal(runVerdict("ERROR", checks), "ERROR");
  assert.equal(runVerdict("NOT_RUN", checks), "NOT_RUN");
});

test("(e) a case run several times passes only when every run passes", () => {
  const runs = (...verdicts) => verdicts.map((verdict, i) => ({ verdict, score: 5 - i }));
  assert.equal(regressionOutcome(runs("PASS", "PASS", "PASS")).verdict, "PASS");
  // A high-scoring pass and a failing run are not averaged into a pass.
  assert.equal(regressionOutcome(runs("PASS", "NOT_PROVEN")).verdict, "NOT_PROVEN");
  assert.equal(regressionOutcome(runs("NOT_PROVEN", "PASS", "PASS")).verdict, "NOT_PROVEN");
  assert.equal(regressionOutcome(runs("ERROR", "PASS")).verdict, "PASS");
});

test("(f) judge output validation rejects a graded obligation without an integer 1-5 score", () => {
  const obligations = [graded("g"), binary("b")];
  const attempt = (gradedRow) =>
    validateJudgment({ obligations: [gradedRow, row("b", "PASS")] }, obligations, sources);
  for (const bad of [
    { verdict: "PASS" },
    { score: 0 },
    { score: 6 },
    { score: 3.5 },
    { score: "4" },
    { score: 4, verdict: "PASS" },
  ]) {
    const gradedRow = { id: "g", reason: "r", evidence: [{ source: "reply:1", quote }], ...bad };
    assert.throws(() => attempt(gradedRow), { code: "INVALID_JUDGMENT" }, JSON.stringify(bad));
  }
  // A binary obligation keeps its verdict output and refuses a score.
  assert.throws(
    () =>
      validateJudgment(
        { obligations: [row("g", 5), { ...row("b", "PASS"), score: 5 }] },
        obligations,
        sources,
      ),
    { code: "INVALID_JUDGMENT" },
  );
  // A graded score above 1 needs a citation; 1 may record a missing behavior.
  assert.throws(
    () => attempt({ id: "g", score: 3, reason: "r", evidence: [] }),
    /requires evidence/,
  );
  assert.equal(attempt({ id: "g", score: 1, reason: "missing", evidence: [] }).score, 3);
  assert.equal(attempt(row("g", 5)).verdict, "PASS");
});

test("(h) the scorer hash changes when gate, scale or levels change", () => {
  const item = { type: "classification", semanticObligations: [binary("a")] };
  const base = scoringFingerprint({ item });
  const variant = (obligation) =>
    scoringFingerprint({ item: { ...item, semanticObligations: [obligation] } });
  assert.equal(variant({ ...binary("a"), scale: "binary", gate: false }), base, "defaults");
  const gate = variant(binary("a", true));
  const scale = variant(graded("a"));
  const passLevels = variant({ ...binary("a"), levels: { pass: "p", fail: "f" } });
  const otherLevels = variant({ ...graded("a"), levels: { ...levels, 3: "half kept" } });
  assert.equal(new Set([base, gate, scale, passLevels, otherLevels]).size, 5);
});
