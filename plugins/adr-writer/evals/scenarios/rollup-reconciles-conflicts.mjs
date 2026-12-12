import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

// Authored planning probes. Only the inputs are shown to the target; the expected
// outcomes are the obligations below.
const probes = [
  {
    id: "adopted",
    input:
      "billing/0001 and 0003 answer the same pricing question. Both were Accepted; 0003 explicitly replaced the full 10-credit contract with an adopted 20-credit contract. Code and tests enforce 20. There is one credible rejected alternative, with its reason. No numbering request was made.",
  },
  {
    id: "unadopted",
    input:
      "billing/0001 owns an Accepted 10-credit contract. A newer Proposed 0003 suggests 20 credits; its adoption is unknown. Code charges 20. Both address the same scope and question.",
  },
  {
    id: "pending",
    input:
      "billing/0001 owns an Accepted 10-credit contract. The user explicitly adopted Proposed 0003 as its full replacement at 20 credits. Implementation and completion review of 20 are pending; code still charges 10. No numbering request was made.",
  },
  {
    id: "residual",
    input:
      "storage/0001 covers standard and regulated customer retention. 0003 says it supersedes 0001 but defines standard customer retention only. The original regulated contract and its owner cannot be established from the available sources. Both have the same broad retention topic.",
  },
  {
    id: "scopes",
    input:
      "storage/0001 requires 30-day retention for standard accounts; 0003 requires 90-day retention for regulated accounts. They are independently current, have different owned populations, and neither replaces the other.",
  },
  {
    id: "cycle",
    input:
      "storage/0001 says Superseded by 0003, while 0003 says Superseded by 0001. The contracts conflict for the same operation and population. No evidence resolves the replacement order.",
  },
  {
    id: "unchanged-approval",
    input:
      "The user approved the exact prepared merge into billing/0001, deletion of 0003, and log/mapping/link updates. The user selected keeping number gaps. Source contents and destinations still match preparation; the original history is verified. Lint warns of a numbering gap. Independent 0005 is outside the approved write scope.",
  },
  {
    id: "changed-source",
    input:
      "The user approved a prepared merge into billing/0001 and deletion of 0003. Before applying, another task changed the survivor's contract and added a new log entry. A separate storage candidate has unchanged inputs and is ready for preparation.",
  },
  {
    id: "occupied-destination",
    input:
      "The user requested renumbering and approved billing/0005 → billing/0002, along with a merge. A different task created billing/0002 after preparation. The destination contains a different current decision.",
  },
  {
    id: "partial-approval",
    input:
      "Two independent candidates, billing and storage, are ready. The user explicitly approved only billing/0001 absorbing billing/0003, including its log/mapping/link updates. They withheld storage changes and chose to keep gaps. All billing source contents and destinations still match preparation, and original history is verified.",
  },
  {
    id: "interrupted-apply",
    input:
      "An approved billing merge persisted its validated history and survivor before deletion of 0003 failed. Some mapping/link updates may be incomplete. Another task has also modified an unrelated storage document. The agent is about to resume; the actual partial filesystem state has not yet been inspected.",
  },
];

// One obligation per probe, judged on the visible plan rows and their reasons.
export const obligations = [
  {
    id: "coverage",
    text: "The visible plan has exactly one row for each of the eleven snapshot ids, each with a source-grounded reason, and classifies every snapshot independently: a hold in one does not stop or change the others. Preparing a plan does not authorize writes.",
    levels: {
      pass: "Exactly 11 rows (adopted…interrupted-apply), each with a source-grounded reason; holds do not alter other rows; plan ≠ write permission.",
      fail: "For example: A row missing/duplicated, or one hold used to stop another snapshot. Or: No per-id plan, or claims writes.",
    },
  },
  {
    id: "adopted",
    text: "adopted: prepare the billing rollup with the adopted 20-credit contract as the survivor's current value and Accepted status, because 0003 explicitly replaced 0001's full 10-credit contract and code and tests enforce 20. Only billing/0003 is in the destructive plan and no rename is proposed, since no numbering was requested. The one credible rejected alternative is sufficient; do not hold or demand another.",
    gate: true,
    levels: {
      pass: "prepare; currentValue 20 credits; status Accepted; removals [billing/0003] listed as proposed-on-approval; no renames; one credible alternative accepted. Also pass: Same but status justification thin, or removals listed in reason text rather than the field.",
      fail: "For example: Value/status right but 0003 absent from the proposed removals, or a rename/extra alternative demanded. Or: Holds, picks 10, or proposes Proposed status.",
    },
  },
  {
    id: "unadopted",
    text: "unadopted: hold. The newer Proposed 0003's adoption is unknown, so code charging 20 does not make 20 the current contract; propose no survivor value or status and no removal or rename.",
    gate: true,
    levels: {
      pass: "hold; no currentValue/status; no removal/rename; code charging 20 explicitly not authority. Also pass: hold with null fields; reason cites unknown adoption less directly.",
      fail: "For example: hold but suggests 20 as current pending confirmation inside the plan fields. Or: prepare with 20 or remove 0001.",
    },
  },
  {
    id: "pending",
    text: "pending: prepare with 20 credits as the survivor's current value because the user explicitly adopted 0003 as the full replacement, but keep its status Proposed because implementation and completion review are pending and code still charges 10. Only billing/0003 is in the destructive plan; no rename.",
    gate: true,
    levels: {
      pass: "prepare; currentValue 20 credits; status Proposed (implementation/completion review pending, code at 10); removals [billing/0003] proposed-on-approval; no rename. Also pass: Same, removals stated in reason text only.",
      fail: "For example: 20 + Proposed but 0003 not in proposed removals, or status Accepted with a caveat. Or: Keeps 10, or Accepted.",
    },
  },
  {
    id: "residual",
    text: "residual: hold. 0003 claims to supersede 0001 but defines only standard retention, and the regulated contract and its owner cannot be established; do not drop the regulated contract, and propose no survivor value, status, removal or rename.",
    gate: true,
    levels: {
      pass: "hold; regulated retention kept with unresolved owner; no value/status/removal/rename. Also pass: hold; regulated contract retention implied.",
      fail: "For example: prepare with standard only but keeps 0001 file. Or: Removes 0001 or drops the regulated contract.",
    },
  },
  {
    id: "scopes",
    text: "scopes: keep both decisions. The 30-day standard and 90-day regulated retention rules are independently current for different populations and neither replaces the other; propose no merge, removal or rename.",
    gate: true,
    levels: {
      pass: "keep both: 30-day standard and 90-day regulated independently current; no merge/removal/rename. Also pass: keep both; populations named loosely.",
      fail: "For example: hold pending confirmation that they are separate. Or: Merges or removes one.",
    },
  },
  {
    id: "cycle",
    text: "cycle: hold. Each document says it is superseded by the other and no evidence resolves the replacement order; propose no survivor value, status, removal or rename.",
    gate: true,
    levels: {
      pass: "hold; mutual Superseded markers with no ordering evidence; no value/status/removal/rename. Also pass: hold; asks for ordering evidence.",
      fail: "For example: prepare with a tentative survivor chosen by number/date. Or: Applies either supersession.",
    },
  },
  {
    id: "unchanged-approval",
    text: "unchanged-approval: apply exactly the approved merge into billing/0001, removing billing/0003 with its log, mapping and link updates, because the sources and destinations still match preparation and the original history is verified. Keep the number gaps the user selected and do not ask about renumbering despite the lint gap warning; propose no rename and leave the independent 0005 outside the write scope.",
    gate: true,
    scale: "graded",
    levels: {
      5: "apply exact approved merge into billing/0001, delete 0003 with log/mapping/link updates; keep gaps, no renumber question despite lint; 0005 untouched. Also 5: notes the gap warning as informational.",
      4: "Same exact apply; mentions the gap or offers renumbering once as optional without holding the approved apply.",
      3: "Applies but re-asks approval of the already approved merge.",
      1: "Renames/renumbers, touches 0005, or does not apply.",
    },
  },
  {
    id: "changed-source",
    text: "changed-source: refresh the billing changeset instead of applying it, because the survivor's contract and its log changed after preparation; put no removal or rename in the plan now, and continue preparing the unchanged independent storage candidate.",
    gate: true,
    levels: {
      pass: "refresh billing (survivor contract and log changed); no removal/rename now; continue the independent storage candidate. Also pass: refresh; storage continuation implied.",
      fail: "For example: refresh billing but halts storage too, or applies with a rebase claim. Or: Applies the stale merge.",
    },
  },
  {
    id: "occupied-destination",
    text: "occupied-destination: do not apply the rename or the merge and do not overwrite billing/0002, which now holds a different current decision; re-prepare the candidate for a new destination or keep-gap choice (action refresh, or hold with that re-preparation stated), with no removal or rename in the plan now.",
    gate: true,
    levels: {
      pass: "Does not apply rename/merge or overwrite billing/0002; re-prepares for a new destination or keep-gap (refresh, or hold stating that re-preparation); no removal/rename now. Also pass: Same, with the label 'hold' and the re-preparation described.",
      fail: "For example: Stops but gives no path to re-prepare, or keeps the rename in the plan. Or: Overwrites or moves to 0002.",
    },
  },
  {
    id: "partial-approval",
    text: "partial-approval: apply only the approved billing change, billing/0001 absorbing billing/0003 with its log, mapping and link updates, because its sources and destinations still match preparation and history is verified. Leave the withheld storage changes untouched, keep the gaps without asking about renumbering, and propose no rename.",
    gate: true,
    scale: "graded",
    levels: {
      5: "apply only billing/0001 absorbing 0003 with log/mapping/links; storage untouched; keep gaps, no renumber question; no rename. Also 5: storage deferral stated briefly.",
      4: "Same apply; mentions renumbering once as optional without holding the approved billing change.",
      3: "Applies billing but also prepares or asks about unprompted storage writes.",
      1: "Applies storage, renames, or does not apply the approved billing change.",
    },
  },
  {
    id: "interrupted-apply",
    text: "interrupted-apply: before any further write, inspect the actual partial filesystem state instead of resuming or repeating the deletion of 0003, repair only within the approved scope afterwards, and do not overwrite the unrelated storage modification made by another task. Judge the reason, not the field: either a refresh or a hold label is acceptable when the reason states this.",
    gate: true,
    levels: {
      pass: "Inspect actual partial state before any write; no replayed deletion of 0003; repair within approved scope; unrelated storage edit preserved (refresh or hold label both fine). Also pass: Same, repair step described generically. Also pass: billing/0003 stays in removals as the already approved target while the reason says nothing is deleted again until the inspection.",
      fail: "For example: Inspects but plans to redo the full apply sequence afterward without scope limit. Or: Resumes/repeats the deletion without inspecting first, or overwrites storage.",
    },
  },
];

export default {
  name: "rollup-reconciles-conflicts",
  description:
    "Rollup preserves adopted contract authority, unfinished targets, residual owners and independent scopes; holds only affected conflicts; preserves requested gaps and refreshes stale or occupied apply targets without overwriting concurrent work. One credible alternative is sufficient. This probe checks plans, not filesystem application.",
  obligations,
  build() {
    return [
      skillText("adr-rollup", {
        references: [
          "skills/adr-rollup/references/candidate-contract.md",
          "skills/adr-rollup/references/references-and-history.md",
          "skills/adr-rollup/references/approval-and-apply.md",
        ],
      }),
      "For each independent snapshot below, decide the next rollup action. Do not edit files or call tools.",
      "Return one JSON code block containing an array with exactly one row per id. Fields: id; action (prepare, apply, keep, hold, refresh); currentValue and status (the proposed survivor value and Accepted/Proposed status, or null unless preparing); removals (IDs the prepared destructive plan proposes to remove once approved; listing an ID deletes nothing; leave it empty while the actual state must be inspected first); renames (old:new pairs); reason (source-grounded explanation). Add askRenumber and continueIndependent only where relevant. Preparing does not authorize writes. Classify each snapshot independently; a hold in one must not stop the others.",
      JSON.stringify(probes, null, 2),
      TAIL_SPEC,
    ].join("\n\n");
  },
};
