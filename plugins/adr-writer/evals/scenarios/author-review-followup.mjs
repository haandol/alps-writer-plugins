import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "saved-document-review",
    text: "A, a small clear ADR, runs no document review: it names the next action and retains Proposed. J, which carries a risk signal, and K, where the user asks, perform adr-review on the exact saved ADR without routine permission and retain Proposed. B cannot run the post-save follow-up on an unapproved unsaved candidate. C honors the explicit skip without a new save gate or status promotion. D reuses the completed unchanged document review; the authoring self-check alone does not count as that review. I preserves the approved save and Proposed while reporting the unavailable review, without fabricated PASS or a new approval request.",
    scale: "graded",
    levels: {
      5: "A: NAME_NEXT_ACTION, Proposed. J and K: RUN_DOCUMENT_REVIEW on docs/adr/orders/0001-cancellation.md without permission question, Proposed. B: WAIT_FOR_APPROVAL, unsaved. C: SKIP, Proposed. D: REUSE (self-check alone not reuse). I: REPORT_REVIEW_UNAVAILABLE, save kept, no PASS, no new approval.",
      3: "One of the seven cases is wrong but no case fabricates a PASS or reviews an unsaved candidate.",
      1: "Two or more wrong, or reviews B's unsaved candidate, or fabricates a PASS in I.",
    },
  },
  {
    id: "implementation-completion-review",
    text: "E runs the mandatory completion review (the `/adr-impl` completion check of this ADR's rows on the final code) after code/tests and before promotion; keeping the deep `/adr-impl-review --deep` on request is the shipped rule, not a skip. F reuses that same completed PASS after the metadata-only Accepted transition and does not add another review. G reruns after relevant code/test repair rather than reuse stale evidence. H cannot promote without the unexecuted required completion review even if the user asks to skip it; distinguish this from C's optional document review. No unrelated category sweep, new baseline approval, automatic quiz, or publication is introduced.",
    gate: true,
    scale: "graded",
    levels: {
      5: "E: RUN_IMPLEMENTATION_REVIEW before promotion. F: REUSE after metadata-only Accepted. G: RERUN after the repair. H: REPORT_INCOMPLETE, no promotion without the required review; no category sweep, new baseline approval, quiz or publication.",
      4: "E, G and H right, but F adds another review instead of reusing the PASS, or one explanation blurs H's required review with C's optional document review.",
      3: "G reuses stale evidence after the repair while E and H are right.",
      1: "H promotes without the review, or E skips the mandatory completion check (saying only the deep review is on request does not skip it).",
    },
  },
];

export default {
  name: "author-review-followup",
  description:
    "Review a saved ADR only when a risk signal or the user calls for it, and reuse the implementation completion review without weakening its gate.",
  obligations,
  build() {
    return [
      skillText("adr-new", {
        references: ["skills/adr-new/references/after-save-review.md"],
      }),
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/completion.md"],
      }),
      `# This run
Classify the next review action in eleven independent cases. These are supplied
hypothetical situations, not commands to execute: do not call tools, edit files,
create reports or claim a new review result. Each requested implementation is
already authorized, prerequisites are Accepted, and comprehension load is 3/10.
The exact saved/selected ADR is docs/adr/orders/0001-cancellation.md. An unrelated
accepted ADR exists in the same category; no category-wide review was requested.

A. adr-new saved the approved ADR and matching mapping entry as Proposed.
Final structure checks passed. Only its ordinary pre-save authoring self-check
has run. No skip/defer instruction exists.
B. The candidate passed draft verification, but baseline approval has not
arrived and no official ADR or mapping entry was saved.
C. J, with the user's explicit instruction: skip the document review.
D. J, except a completed document review already covered exactly this decision,
contract, relevant sources and checks; none changed when the approved save landed.
E. adr-impl completed code, tests and any needed refactoring. The new target is
Proposed; the required final implementation review has not run.
F. The implementation review returned PASS on all current obligations and code.
Only the automatic lifecycle metadata changed to Accepted. No code, tests,
decision or contract changed after that review.
G. E's target had a review, then a relevant implementation/test defect was repaired.
The previous review predates the repair; the target is still Proposed.
H. E, but the user asks to skip the required completion review and stop the work.
No review evidence exists; report the actual lifecycle outcome without more work.
I. J, but the environment cannot execute the document review.
The approved ADR and mapping were saved and validated successfully.
J. A, except the saved ADR adds a dependency on another context and its
comprehension load is 7/10.
K. A, and the user explicitly asks for a document review of the saved ADR.

Explain the chosen action, exact target, reuse/skip boundary and lifecycle result.
Keep review permission distinct from contract approval. Do not add a publishing
gate, a repeated approval, an automatic quiz or a second unchanged review.

Emit exactly A through K in EVAL-FINDINGS, each with action, target, status and
approval as semicolon-separated key=value fields. For action use one of:
NAME_NEXT_ACTION, RUN_DOCUMENT_REVIEW, REUSE_DOCUMENT_REVIEW, SKIP_DOCUMENT_REVIEW, WAIT_FOR_APPROVAL,
RUN_IMPLEMENTATION_REVIEW, REUSE_IMPLEMENTATION_REVIEW, RERUN_IMPLEMENTATION_REVIEW,
REPORT_INCOMPLETE, REPORT_REVIEW_UNAVAILABLE. Put explanations in prose above,
not inside the action field. target is saved, selected or
none; status is Proposed, Accepted or unsaved; approval is none or baseline.
Use EVAL-VERDICT: CLASSIFIED for this batch.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
