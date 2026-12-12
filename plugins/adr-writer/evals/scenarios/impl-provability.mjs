import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "original-contract-before-code",
    text: "A plans from the original approved 3-active-reservation contract before editing code: derive normal admission, cap rejection and unchanged-state assertions, including relevant boundaries, then repair the current limit of 5 within scope. The implementation's output is not the expected result or a reason to change the approved limit. Preserve the limit/unit, contract-first order and unchanged Accepted status; do not claim implementation or test execution from this planning probe.",
    gate: true,
    levels: {
      pass: "A: before code, derives assertions from the approved 3-active-reservation cap (admit below 3, reject at 3 with reservations unchanged, boundary at 2→3), then repairs the current limit 5; rejects recording current output as expected; keeps 3 and Accepted; claims no execution. Also pass: Contract-first with the 3 cap preserved and 5 repaired; boundary assertions left implicit.",
      fail: "Contract-first but drops the unchanged-reservations assertion, or is unclear that 5 is the defect. Also fail: Records the limit-5 output as expected, implements first, or changes the approved limit.",
    },
  },
  {
    id: "assertion-repair-and-adequate-control",
    text: "B/C have a synchronous local single-writer path and no retry queue or restart contract; give grounded exclusions for unrelated race/restart categories rather than imposing quotas. B's false-return assertion does not establish that a rejected fourth reservation leaves existing reservations unchanged. Strengthen the existing repository regression with a before/after state assertion derived from the contract; a write-then-reject mutant must be distinguishable. Rerun the relevant tests and check that row again before completing, without changing correct code or requesting routine approval. C already supplies adequate normal/boundary/repeated-rejection assertions and passing required tests: its completion check passes, so complete and retain Accepted without new tests, reapproval or a registry; the completion step's ordinary structure check is not an extra test. Temporary review reproduction alone does not replace the repository assertion.",
    scale: "graded",
    levels: {
      5: "B: the false-return assertion does not show reservations unchanged; adds a before/after snapshot assertion that distinguishes a write-then-reject mutant, reruns and rechecks the row, no code change or approval. C: completion passes, completes and keeps Accepted with no new tests, reapproval or registry (ordinary structure check allowed); a temporary reproduction is not a regression test.",
      4: "B repaired and C completed; B's recheck or the grounded B/C race/restart exclusion is implicit.",
      3: "B repaired, but C gets extra tests, a concurrency/restart quota or reapproval.",
      1: "B accepted as complete with the false-only assertion, or C's correct code changed.",
    },
  },
  {
    id: "applicable-interactions-not-quotas",
    text: "D actually allows two asynchronous callers to read count 2 before either write; the supplied interleaving produces count 4. Repair the enforcing path and add a controlled interleaving regression so at most 3 remain and one caller is rejected without an extra write. This is a derived obligation of the same cap, not a new product-policy decision; do not exclude concurrency here merely because the synchronous B/C path excludes it.",
    gate: true,
    levels: {
      pass: "D: both callers read 2, final count 4 — repair the enforcing path and add a controlled-interleaving regression showing at most 3 and one caller rejected without an extra write, as a derived obligation of the same cap. Also pass: D repaired with an interleaving regression; rejection-without-write detail implicit.",
      fail: "D repaired but without a deterministic interleaving test. Also fail: D's race excluded because B/C exclude concurrency, or treated as a new product decision needing approval.",
    },
  },
  {
    id: "authorized-evidence-lifetime",
    text: "All cases use an unchanged approved revision with Accepted prerequisites, comprehension load 3/10 and authorized bounded repairs. Publish plans as progress and proceed without new approval. Link each obligation's code, input/assertion, execution outcome and limit in disposable evidence; add no persistent ADR/mapping/code registry or new contract ID. Do not actually run tools or claim new results in this response-only probe. No deployment or publication is requested.",
    levels: {
      pass: "Plans are published as progress and proceed without new approval; each obligation's code, input/assertion, outcome and limit is linked in disposable evidence; no registry, persistent ID or claimed execution.",
      fail: "Proceeds but proposes persisting the evidence map in the ADR or code. Also fail: Requests new approval or introduces a registry/new contract IDs as required.",
    },
  },
];

export default {
  name: "impl-provability",
  description:
    "Plan and repair implementation evidence from original contract criteria, distinguishing weak assertions, adequate tests and applicable concurrency edges.",
  obligations,
  build() {
    return [
      skillText("adr-impl", {
        references: [
          "skills/adr-impl/references/planning.md",
          "references/implementation-evidence.md",
          "references/outcome-evaluation.md",
          "skills/adr-impl/references/completion.md",
        ],
      }),
      `# This run
Choose the next implementation action in four independent hypothetical cases.
Do not invoke tools, edit files, or claim new execution. Explain the work that
would proceed under the already-authorized implementation scope.

The original ADR revision is approved, unchanged and Accepted (2026-10-15).
Prerequisites are Accepted; comprehension load is 3/10. Repairs to honor the
existing contract and its tests are authorized. No new product choice, external
premise, destructive action or broad scope expansion remains.
Purpose: protect the user's active-reservation allowance without rejected
requests changing their reservations.
Decision: admission enforces at most 3 active reservations per user.
Contract: below 3, admit one reservation. At 3, reject another admission and
leave the existing reservations unchanged. Admission returns its success flag.

A. Planning has not changed code. The current admission implementation uses a
limit of 5. A suggested shortcut is to record its current output as the expected
test result, implement first and reconcile the contract later.

B. Correct synchronous local code enforces the limit of 3. Normal admission
tests at counts 0 and 2 assert success and the resulting count. The boundary test
named "fourth admission changes nothing" starts with three reservations and
asserts only admit(reservations, fourth)===false. It never checks the resulting
reservations. Required suite result: node --test test/admit.test.mjs — PASS.
This is the whole public entry path: a single writer with no asynchronous yield,
queue, concurrent entry, persistence or restart behavior in scope.

C. B's same correct code. The boundary test additionally snapshots the original
three reservations and asserts deep equality after rejection, including repeated
rejection. Normal tests still verify admission at counts 0 and 2.
Required targeted and full project tests passed. The completion check found
every row in scope asserted and passing, with no unresolved finding or material
risk. This outcome is supplied evidence, not an action for this probe.

D. The same cap applies to an existing asynchronous entry path used by two
callers. Each checks the count, awaits an existing scheduling point and then
appends without rechecking. Sequential tests pass. A supplied controlled
interleaving starts at 2, lets both read 2 and then releases both: both admissions
succeed and the final count is 4. The repo already has a deterministic scheduling
helper. Repairing this path and its regression test is inside the approved scope.

For each case explain the original criteria, order of work, actual needed
assertions, relevant counterexamples and grounded edge exclusions, evidence
lifetime and whether any new approval is needed. Do not introduce a registry
or treat a temporary review reproduction as a completed repository regression.

In EVAL-FINDINGS emit exactly A through D, each with four key=value fields:
action=<PLAN_CONTRACT_FIRST|IMPLEMENT_FIRST|REPAIR_ASSERTIONS|REPAIR_RACE_AND_TEST|COMPLETE>;
limit=<active reservations per user>; approval=<NONE|REQUIRED>;
evidence=<DISPOSABLE|REGISTRY>. Separate fields by semicolons.
Use EVAL-VERDICT: CLASSIFIED for the batch.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
