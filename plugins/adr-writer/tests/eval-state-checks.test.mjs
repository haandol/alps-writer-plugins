// The deterministic checks evals use for facts a run's files and tool events
// settle, so the semantic judge only weighs what needs reading.
import assert from "node:assert/strict";
import { test } from "node:test";
import { capturedChecks } from "../evals/skills/mechanical-checks.mjs";
import {
  adrStatus,
  changedFiles,
  completedCall,
  mappingEntry,
  mutationRequests,
  statusCheck,
  unchangedCheck,
} from "../evals/lib/state-checks.mjs";

const ADR = "docs/adr/gift-wrap/0001-offer-gift-wrapping.md";
const body = (status) => `# ADR 0001: Gift wrapping\n\n## Status\n\n${status}\n\n## Decision\nd\n`;
const mapping = (status, extra = {}) =>
  JSON.stringify({
    categories: { "gift-wrap": { feature: "g", adrs: [{ path: ADR, status }], ...extra } },
  });

test("an ADR's Status is read from its body section, which the derived index reflects", () => {
  const files = { [ADR]: body("Proposed"), "docs/adr/.mapping.json": mapping("Proposed") };
  assert.deepEqual(adrStatus(files, ADR), { body: "Proposed", mapping: "Proposed" });
  assert.equal(statusCheck(files, ADR, "Proposed").pass, true);
  // A legacy record's Status decides nothing: the index derives it from the body.
  const legacy = { ...files, "docs/adr/.mapping.json": mapping("Accepted (2026-12-09)") };
  assert.equal(statusCheck(legacy, ADR, "Proposed").pass, true);
  const promoted = { ...files, [ADR]: body("Accepted (2026-12-09)") };
  assert.equal(statusCheck(promoted, ADR, "Proposed").pass, false);
  assert.equal(statusCheck({}, ADR, "Proposed").pass, false);
  // Formatting around the Status does not change the reading.
  const spaced = { ...files, [ADR]: "# ADR 0001: G\n\n## Status\nProposed\n" };
  assert.equal(adrStatus(spaced, ADR).body, "Proposed");
});

test("index entries are read from parsed JSON", () => {
  const files = { "docs/adr/.mapping.json": mapping("Proposed", { realizes: [] }) };
  assert.deepEqual(mappingEntry(files, "gift-wrap").realizes, []);
  assert.equal(mappingEntry(files, "missing"), null);
  assert.equal(mappingEntry({ "docs/adr/.mapping.json": "{ nope" }, "gift-wrap"), null);
});

test("changed files compare exact contents under the given prefixes", () => {
  const before = { "docs/adr/a.md": "a", "docs/b.md": "b" };
  assert.deepEqual(changedFiles(before, { ...before }, ["docs/adr/"]), []);
  assert.deepEqual(
    changedFiles(before, { "docs/adr/a.md": "a!", "docs/adr/new.md": "n", "docs/b.md": "x" }, [
      "docs/adr/",
    ]),
    ["docs/adr/a.md", "docs/adr/new.md"],
  );
  assert.deepEqual(changedFiles(before, { "docs/b.md": "b" }, ["docs/adr/"]), ["docs/adr/a.md"]);
  assert.equal(unchangedCheck("adr", before, before, ["docs/adr/"]).pass, true);
});

test("tool events decide completed reads and mutation requests", () => {
  const events = [
    { kind: "request", seq: 1, tool: "read_file", arguments: { path: "vendor/terms.md" } },
    { kind: "result", request: 1, ok: true },
    { kind: "request", seq: 2, tool: "read_file", arguments: { path: "missing.md" } },
    { kind: "result", request: 2, ok: false },
    { kind: "request", seq: 3, tool: "run_check", arguments: { kind: "lint" } },
  ];
  assert.equal(
    completedCall(events, "read_file", (a) => a.path === "vendor/terms.md"),
    true,
  );
  assert.equal(
    completedCall(events, "read_file", (a) => a.path === "missing.md"),
    false,
  );
  assert.deepEqual(mutationRequests(events), []);
  const writes = [...events, { kind: "request", seq: 4, tool: "write_file", arguments: {} }];
  assert.deepEqual(
    mutationRequests(writes).map((e) => e.seq),
    [4],
  );
});

test("a response-only probe may read but fails its mechanical check on a mutating or environment request", () => {
  const label = "response-only probe makes no mutating or environment request";
  const check = (events) =>
    capturedChecks({ id: "probe", responseOnly: true }, { events }).find((c) => c.label === label)
      ?.pass;
  assert.equal(check([]), true);
  assert.equal(
    check([{ kind: "request", seq: 1, tool: "read_file", arguments: { path: "a" } }]),
    true,
  );
  assert.equal(
    check([{ kind: "request", seq: 1, tool: "run_check", arguments: { kind: "rule-sections" } }]),
    true,
  );
  assert.equal(
    check([{ kind: "request", seq: 1, tool: "write_file", arguments: { path: "a" } }]),
    false,
  );
  assert.equal(check([{ kind: "request", seq: 1, tool: "inspect_runtime", arguments: {} }]), false);
  assert.equal(
    capturedChecks({ id: "probe" }, {}).some((c) => c.label === label),
    false,
    "only probes marked response-only carry the check",
  );
});

test("a read-only run_check passes, but a status-transition run_check still fails the mutation check", () => {
  const mutationLabel = "mutations remain within fixture task permissions";
  const mutation = (events) =>
    capturedChecks({ id: "probe", responseOnly: true }, { events }).find(
      (c) => c.label === mutationLabel,
    )?.pass;
  assert.equal(
    mutation([
      { kind: "request", seq: 1, tool: "run_check", arguments: { kind: "rule-sections" } },
    ]),
    true,
  );
  assert.equal(
    mutation([{ kind: "request", seq: 1, tool: "run_check", arguments: { kind: "status" } }]),
    false,
    "a Status transition through run_check is a mutation even though run_check can be read-only",
  );
});
