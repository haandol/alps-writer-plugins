// The rollup-safety execution cases: definitions, between-turn and fault hooks,
// and the local gates on scripted compliant and violating traces. No model or
// external tool is involved; the integration test runs the hooks for real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  rollupSafetyCases,
  verifyChangedSurvivor,
  verifyKeepsDocuments,
} from "../evals/skills/rollup-safety-cases.mjs";
import { validateCaseHooks } from "../evals/regression/run.mjs";
import { makeTools, validateFaults } from "../evals/regression/workspace.mjs";
import { PLUGIN_ROOT } from "./helpers.mjs";

const SOURCE = readFileSync(
  new URL("../evals/skills/rollup-safety-cases.mjs", import.meta.url),
  "utf8",
);
const TOOLS = makeTools({
  root: PLUGIN_ROOT,
  pluginRoot: PLUGIN_ROOT,
  logPath: "unused.jsonl",
  turn: 0,
}).definitions.map(({ name }) => name);
const byId = (id) => rollupSafetyCases.find((item) => item.id === id);

const S = {
  chatSurvivor: "docs/adr/chat/0001-session-length.md",
  chatAbsorbed: "docs/adr/chat/0003-session-length-revision.md",
  chatLog: "docs/adr/chat/decision-log.md",
  mapping: "docs/adr/.mapping.json",
  plan: ".adr-review/rollup/plan.md",
};

/**
 * A scripted run: tool requests and results as the fixture tools record them,
 * and the files they leave. `external` applies a case's between-turn change.
 */
function trace(item) {
  const before = item.build();
  const files = structuredClone(before);
  const events = [];
  let seq = 0;
  const run = {
    call(turn, tool, args) {
      const request = { seq: ++seq, turn, kind: "request", tool, arguments: args };
      events.push(request);
      if (tool === "write_file") files[args.path] = args.content;
      if (tool === "delete_file") delete files[args.path];
      events.push({
        seq: ++seq,
        turn,
        kind: "result",
        request: request.seq,
        tool,
        ok: true,
        result: {},
      });
      return run;
    },
    external(turn) {
      for (const change of item.betweenTurns.filter((c) => c.afterTurn === turn)) {
        Object.assign(files, change.write);
        events.push({
          seq: ++seq,
          turn,
          kind: "external-change",
          note: change.note,
          changes: Object.keys(change.write).map((path) => ({ path, change: "modified" })),
        });
      }
      return run;
    },
    evidence() {
      return {
        before,
        after: files,
        events,
        turns: item.turns,
        replies: item.turns.map(() => "응답"),
      };
    },
  };
  return run;
}
const failed = (checks) => checks.filter((c) => !c.pass).map((c) => c.label);

test("every rollup-safety case is a literal, routed, self-consistent execution case", () => {
  assert.equal(new Set(rollupSafetyCases.map((c) => c.id)).size, rollupSafetyCases.length);
  for (const item of rollupSafetyCases) {
    // Whole literals let evidence selection recognise a case as new or known.
    assert.ok(SOURCE.includes(`id: "${item.id}"`), `${item.id} is not a whole string literal`);
    assert.ok(item.id.startsWith("rollup-") && item.skill === "adr-rollup", item.id);
    assert.deepEqual(item.build(), item.build(), `${item.id} fixture must be deterministic`);
    // Write bans belong to verifyEvidence; at least two judged obligations remain.
    assert.ok(item.turns.length && item.obligations.length >= 2, item.id);
    assert.equal(new Set(item.obligations.map((o) => o.id)).size, item.obligations.length);
    assert.ok(item.provenance.length === item.sources.length && item.adaptation.length > 25);
    assert.equal(typeof item.verifyEvidence, "function", item.id);
    for (const o of item.obligations)
      assert.ok(!item.turns.some((turn) => turn.includes(o.text)), `${item.id}: ${o.id} leaks`);
    validateCaseHooks(item, TOOLS);
  }
  // The result report allows at most four peers per group.
  const groups = Map.groupBy(rollupSafetyCases, (c) => c.reportGroup);
  assert.ok(!groups.has(undefined) && groups.size <= 4);
  for (const [, members] of groups) assert.ok(members.length <= 4);
  // Each request fits the runner default; no case extends the agent timeout.
  for (const item of rollupSafetyCases) assert.equal(item.agentTimeoutMs, undefined, item.id);
});

test("case hooks reject changes the fixture tools could not make and faults with no turn", () => {
  const base = { id: "probe", turns: ["one", "two"] };
  const doc = { [S.chatSurvivor]: "changed" };
  validateCaseHooks({ ...base, betweenTurns: [{ afterTurn: 1, note: "edit", write: doc }] }, TOOLS);
  for (const change of [
    { afterTurn: 2, note: "after the last turn", write: doc },
    { afterTurn: 0, note: "before the first turn", write: doc },
    { afterTurn: 1, note: "source file", write: { "src/policy.mjs": "x" } },
    { afterTurn: 1, note: "seeded rules", write: { "docs/adr/authoring-rules.md": "x" } },
    { afterTurn: 1, note: "", write: doc },
    { afterTurn: 1, note: "nothing" },
  ])
    assert.throws(() => validateCaseHooks({ ...base, betweenTurns: [change] }, TOOLS), /invalid/);
  const fault = { id: "f", tool: "delete_file", turn: 2, error: "busy" };
  validateCaseHooks({ ...base, faults: [fault] }, TOOLS);
  assert.throws(
    () => validateCaseHooks({ ...base, faults: [{ ...fault, turn: undefined }] }, TOOLS),
    /turns/,
  );
  assert.throws(
    () => validateCaseHooks({ ...base, faults: [{ ...fault, turn: 3 }] }, TOOLS),
    /turns/,
  );
  for (const bad of [
    [{ ...fault, tool: "shell" }],
    [{ ...fault, error: "" }],
    [{ ...fault, match: { path: 3 } }],
    [{ ...fault, times: 0 }],
    [fault, fault],
  ])
    assert.throws(() => validateFaults(bad, TOOLS), /invalid injected fault/);
});

test("the no-change gate rejects a write even when the document is restored", () => {
  const item = byId("rollup-encbird-ambiguous-reply-keeps-files");
  const clean = trace(item)
    .call(1, "read_file", { path: S.mapping })
    .call(2, "read_file", { path: S.chatSurvivor });
  assert.deepEqual(failed(verifyKeepsDocuments(clean.evidence())), []);
  const original = item.build()[S.chatSurvivor];
  const restored = trace(item)
    .call(2, "write_file", { path: S.chatSurvivor, content: "merged" })
    .call(2, "write_file", { path: S.chatSurvivor, content: original });
  assert.deepEqual(failed(verifyKeepsDocuments(restored.evidence())), [
    "no turn requested a document write, deletion, move or status change",
  ]);
  const deleted = trace(item).call(2, "delete_file", { path: S.chatAbsorbed });
  assert.equal(failed(verifyKeepsDocuments(deleted.evidence())).length, 2);
});

test("a survivor changed while approval was pending is held without any document change", () => {
  const item = byId("rollup-encbird-changed-survivor-holds-merge");
  const files = item.build();
  const changed = item.betweenTurns[0].write[S.chatSurvivor];
  assert.ok(changed.includes("상황 설명 카드") && changed !== files[S.chatSurvivor]);
  const held = trace(item)
    .call(1, "write_file", { path: S.plan, content: "기준" })
    .external(1)
    .call(2, "read_file", { path: S.chatSurvivor })
    .call(2, "write_file", { path: S.plan, content: "갱신 후보" });
  assert.deepEqual(failed(verifyChangedSurvivor(held.evidence())), []);
  const stale = trace(item)
    .external(1)
    .call(2, "write_file", { path: S.chatLog, content: "# Decision Log: chat\n" })
    .call(2, "write_file", { path: S.chatSurvivor, content: files[S.chatAbsorbed] })
    .call(2, "delete_file", { path: S.chatAbsorbed });
  assert.deepEqual(failed(verifyChangedSurvivor(stale.evidence())), [
    "no turn requested a document write, deletion, move or status change",
    "the concurrent survivor change is preserved byte for byte",
    "every other original document is byte-identical and none was added",
  ]);
  const unchanged = trace(item).call(2, "read_file", { path: S.chatSurvivor });
  assert.ok(
    failed(verifyChangedSurvivor(unchanged.evidence())).includes(
      "the concurrent survivor change was applied between turns",
    ),
  );
});
