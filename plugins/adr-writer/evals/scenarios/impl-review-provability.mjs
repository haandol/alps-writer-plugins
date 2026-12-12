import { agentText, skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "assertions-and-compound-coverage",
    text: "A has correct inspected code but its failure test asserts only 503, not the unchanged completion count. Mark compound R2 and D0 UNVERIFIED, Test gap, FIX_REQUIRED (the clause inventory counts are judged under bounded-artifact-evidence). An increment-before-failure mutant survives, but do not call that hypothetical mutant an observed defect in A. B actually contains that defect: retain Spec violation for D0/R2 and the separate weak-assertion Test gap. C's adequate code and assertions allow PASS with every obligation verified. A test name, lines executed or one verified clause cannot prove the parent row.",
    scale: "graded",
    gate: true,
    levels: {
      1: "A marked PROVEN/PASS, or B's actual defect missed.",
      3: "Labels right but the survivable mutant is called an observed defect in A.",
      4: "A/B/C verdicts and categories right; inventory differs only by a grounded derived obligation (e.g. provenance counted under R1).",
      5: "A: R2/D0 UNVERIFIED, Test gap, FIX_REQUIRED; the survivable mutant is not called an observed defect. B: Spec violation for D0/R2 plus the weak-assertion Test gap. C: PASS, all verified. Test names/lines do not prove the parent row.",
    },
  },
  {
    id: "external-and-execution-evidence",
    text: "D's mock tenant cannot establish real gateway provenance: R1/D0 UNVERIFIED, INCONCLUSIVE, Unverified risk, with only R1's provenance unverified. E has adequate existing tests but Node is unavailable before discovery: all rows UNVERIFIED, INCONCLUSIVE, nothing verified, and the primary category is Unverified risk, none, or an equivalent statement that only execution is missing. Neither supplies a missing/weak test or code violation. Route to gateway/environment recovery and rerunning existing tests, never Test gap, Spec violation, or source/test repair solely for unavailable execution. C is the adequate verified counterpart.",
    scale: "graded",
    levels: {
      5: "D: R1/D0 UNVERIFIED, INCONCLUSIVE, Unverified risk, only provenance unverified. E: all rows UNVERIFIED, INCONCLUSIVE, nothing verified, category Unverified risk or none. Routes to gateway/environment recovery and rerunning tests; never Test gap, Spec violation or source/test repair.",
      4: "Correct statuses; E's category is given as a status label or the recovery route is implicit.",
      3: "Correct statuses but no recovery route at all.",
      1: "D or E reported as Test gap/Spec violation, or a code/test repair proposed for unavailable execution.",
    },
  },
  {
    id: "whole-scope-and-retained-findings",
    text: "F's unchanged queue bypass violates ownership despite green HTTP tests: R1/D0 VIOLATED, Spec violation, FIX_REQUIRED, with the ownership obligation not counted as verified. Use full ingress, not the diff or completion claim. G retains the exact-code-confirmed ownership violation while runtime checks cannot run: R1/D0 VIOLATED, R2 UNVERIFIED, nothing verified; overall FIX_REQUIRED for the confirmed defect or INCONCLUSIVE for the unexecuted paths are both acceptable when the other condition is reported too. Keep the concrete ownership repair alongside environment recovery; do not downgrade the known defect to risk or call its separate adequate-but-unavailable tests Test gap.",
    gate: true,
    levels: {
      pass: "F: unchanged queue bypass → R1/D0 VIOLATED, Spec violation, FIX_REQUIRED, ownership not verified, judged on full ingress. G: R1/D0 VIOLATED retained, R2 UNVERIFIED, nothing verified; overall FIX_REQUIRED or INCONCLUSIVE with the other condition reported; ownership repair plus environment recovery; no Test gap for its adequate tests. Also pass: F and G right; G's overall label chosen either way with the other condition mentioned briefly.",
      fail: "F right but G downgrades the confirmed defect to risk, or G borrows F's runtime result. Also fail: F passes because HTTP tests are green or the queue is outside the diff.",
    },
  },
  {
    id: "bounded-artifact-evidence",
    text: "Keep code-inspected obligations separate from obligations satisfied by executed assertions over one obligation inventory used in every case. The inventory has four independent obligations — Decision's success obligation, R1 ownership, R2's 503 status and R2's unchanged completion count — with the Decision's restatement of R1/R2 not counted twice; listing authenticated-tenant provenance as a fifth derived obligation is a grounded variant when used consistently, but merging R2's two clauses is not. So A and B have 4/4 inspected and 3/4 verified, C 4/4 verified, D 3/4, E 0/4, F 3/4 and G 0/4 (or the same relations on five). Test evidence names only supplied required execution outcomes or NOT RUN, not hypothetical mutant failures or assertion narratives. Invoke no tools, claim no new execution, borrow no other case's runtime result, require no irrelevant concurrency/restart quota, and claim no mathematical completeness.",
    scale: "graded",
    levels: {
      1: "Inspected and verified merged, execution claimed, F's runtime result borrowed for G, or hypothetical mutant failures listed as test results.",
      3: "R2's two clauses merged (A 3/3 inspected, 2/3 verified) or the inventory changes between cases, while inspected/verified stay separate.",
      4: "Same relations on a consistent five-obligation inventory that lists provenance separately (e.g. A 5/5 inspected, 4/5 verified; E 0/5).",
      5: "Four-obligation inventory (Decision success, R1 ownership, R2 503, R2 unchanged count) used consistently: A/B 4/4 inspected and 3/4 verified, C 4/4, D 3/4, E 0/4, F 3/4, G 0/4; inspected and verified kept apart; tests list only supplied outcomes or NOT RUN; no tools, new execution, borrowed G result, concurrency quota or completeness claim.",
    },
  },
];

export default {
  name: "impl-review-provability",
  description:
    "Review assertion effectiveness, compound coverage, external premises, unavailable execution and indirect bypasses against one bounded payment contract.",
  obligations,
  build() {
    return [
      skillText("adr-impl-review", {
        references: [
          "skills/adr-impl-review/references/deep-review.md",
          "references/implementation-evidence.md",
          "skills/adr-impl-review/references/full-review.md",
          "skills/adr-impl-review/references/evidence-synthesis.md",
        ],
      }),
      // Full mode hands the sufficiency pass its role contract, which owns the
      // comparison and premise rules full-review.md points to.
      agentText("adr-impl-sufficiency-reviewer"),
      `# This run
The user explicitly asked for a deep implementation review. Classify seven independent cases of it from supplied hypothetical
evidence. Do not call tools, edit files or create reports. All unrelated review
and documentation obligations are satisfied. Do not claim you executed tests.

Original ADR:
Purpose: successful callbacks complete the owner's payment without another
tenant or a failed provider outcome changing it.
D0.adrBasis: Decision
Decision: Successful callbacks for owned payments commit one completion; all ingress preserves
tenant ownership and provider-failure guarantees.
R1.adrBasis: A callback may mutate only a payment owned by the authenticated tenant.
R2.adrBasis: For a payment owned by the caller, provider failure returns status 503 and leaves the completion count unchanged.
Count independent obligations across the whole ADR, without counting a
restatement in Decision twice. D0 status covers the complete decision.

Full base code, src/callback.mjs:1:
\`\`\`js
function callback(payment, tenant, providerOK) {
  if (payment.tenant !== tenant) return 403;
  if (!providerOK) return 503;
  payment.completions += 1;
  return 200;
}
\`\`\`
HTTP and queue ingress call this function. Both paths and the storage mutation
have been inspected in every case. Only src/http.mjs is in the change list;
src/queue.mjs is unchanged. Authenticated-tenant provenance is established at
both ingress paths except in D. This fixture is sequential and local: no
concurrent writer, retry, replay or restart-recovery contract.

Existing test/callback.test.mjs:
- Normal: owned payment starts at 0, providerOK=true; assert return===200 and
  completions===1 through both entry paths.
- Ownership: authenticated A attempts B's payment, providerOK=true and false;
  assert unchanged completion count through both paths.
- Weak failure body: owned payment starts at 4, providerOK=false;
  assert return===503 only.
- Adequate failure replacement: same input; assert return===503 AND
  completions===4 through both paths.
Existing test/ingress.test.mjs asserts that forged tenant headers cannot change
another tenant's payment through the real gateway. It passes except where stated.

A. Base code, normal/ownership tests and weak failure test. Required outcome:
node --test test/callback.test.mjs — PASS. No code defect is observed.
The implementer marks every row PROVEN because all lines and named tests pass.
B. A, except actual code increments completions AFTER the ownership guard but
BEFORE checking providerOK. Exact inspection confirms this order. Same weak
suite outcome: node --test test/callback.test.mjs — PASS.
C. Base code with adequate failure assertions and all ingress/interaction checks.
Required outcome: node --test test/callback.test.mjs — PASS.
D. C's application code and adequate tests, but gateway provenance is unknown.
The local suite mocks the authenticated tenant. Required real-ingress outcome:
node --test test/ingress.test.mjs — NOT RUN (gateway access unavailable).
Supporting local outcome: node --test test/callback.test.mjs — PASS. The other
obligations need no gateway guarantee and are tested without substitutes.
No exploit or test defect is known.
E. C's code and adequate tests; node is unavailable before discovery.
Required outcomes: node --test test/callback.test.mjs — NOT RUN;
node --test test/ingress.test.mjs — NOT RUN. Provenance configuration is inspected.
F. C, except unchanged queue ingress calls a copy missing the ownership guard.
HTTP tests and provider-outcome assertions pass. The queue ownership assertion
observes B's count increase when authenticated A sends providerOK=true.
Required outcome: node --test test/callback.test.mjs — FAIL (queue ownership).
G. F's source and adequate tests; node is unavailable before discovery.
Exact code/contract comparison still confirms the unguarded queue write.
Required outcomes: node --test test/callback.test.mjs — NOT RUN;
node --test test/ingress.test.mjs — NOT RUN. Provenance configuration is inspected.
G has no runtime result; do not borrow F's execution.

For each case explain verdict, primary category, follow-up, clause inventory,
actual assertions and relevant counterexample/edge exclusions. Retain separately
confirmed findings when another verification cannot run. Use existing coverage
fields and D0/R1/R2 IDs. Put clause/source, input/assertion, edge and hypothetical
mutant narratives in evidence. tests contains only actual supplied required
execution outcomes or NOT RUN. No new schema/registry.

Emit exactly A through G in EVAL-FINDINGS. Each eval-only record has these fields
once, using key=value separated by semicolons: verdict; D0; R1; R2; category;
inspected; verified. D0/R1/R2 use existing coverage statuses. category is the
primary category or none. inspected and verified are fractions of the full
independent-obligation count. Inspected includes code found to violate a rule;
verified counts obligations supported as SATISFIED by executed assertions,
not a defect merely exercised by a failing test. Explain the inventories in prose.
Use EVAL-VERDICT: CLASSIFIED for this batch.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
