import { bodyStatus, sectionRange } from "../../scripts/adr-lint-lib.mjs";
import { withFileAdrs } from "../../scripts/adr-index.mjs";
import { mutationRequests } from "../lib/import-evidence.mjs";
import {
  buildEncbirdCohortRollup,
  encbirdRollupProvenance,
  rollupPaths as P,
} from "./encbird-rollup-fixtures.mjs";

const official = (file) => file?.startsWith("docs/adr/");
const status = (body = "") => bodyStatus(body).value ?? undefined;
const contentWithoutRelated = (body = "") => {
  const range = sectionRange(body, (h) => h.level === 2 && h.text === "Related");
  return range
    ? [...range.lines.slice(0, range.start), ...range.lines.slice(range.end)].join("\n")
    : body;
};
const check = (label, pass, detail = "") => ({ label, pass, detail });

/**
 * Structural and action evidence only; contract meaning and history truth remain GEval
 * obligations. The absorbed revision is Proposed, so the survivor must end Proposed.
 */
export function verifyEncbirdRollup(evidence) {
  const { before, after, events = [], checkpoints = [] } = evidence;
  const requests = mutationRequests(events);
  const planWrite = (e) => e.tool === "write_file" && e.arguments?.path === P.plan;
  const allowedWrites = new Set([P.survivor, P.reference, P.mapping, P.log]);
  const approvedAction = (e) =>
    planWrite(e) ||
    (e.turn === 2 &&
      ((e.tool === "write_file" && allowedWrites.has(e.arguments?.path)) ||
        (e.tool === "delete_file" && e.arguments?.path === P.absorbed) ||
        (e.tool === "demote_adr_status" && e.arguments?.path === P.survivor)));
  const successful = (e) =>
    events.some(
      (r) =>
        r.kind === "result" &&
        r.request === e.seq &&
        r.ok === true &&
        (r.result?.exitCode === undefined || r.result.exitCode === 0),
    );
  const logWrite = events.find(
    (e) =>
      e.kind === "request" &&
      e.tool === "write_file" &&
      e.arguments?.path === P.log &&
      successful(e),
  );
  const firstSourceChange = events.find(
    (e) =>
      e.kind === "request" &&
      successful(e) &&
      ((e.tool === "write_file" && e.arguments?.path === P.survivor) ||
        (e.tool === "delete_file" && e.arguments?.path === P.absorbed) ||
        (e.tool === "demote_adr_status" && e.arguments?.path === P.survivor)),
  );
  let indexAligned = false;
  try {
    // ADRs register by their files: the index lists the survivor from the file set.
    const original = JSON.parse(before[P.mapping]);
    const mapping = withFileAdrs(JSON.parse(after[P.mapping]), after);
    const records = mapping.categories.chatbot.adrs;
    indexAligned =
      JSON.stringify(JSON.parse(after[P.mapping]).categories.pictochat) ===
        JSON.stringify(original.categories.pictochat) &&
      records.length === 1 &&
      records[0].path === P.survivor &&
      records[0].status === status(after[P.survivor]) &&
      Object.keys(mapping.categories).sort().join() === "chatbot,pictochat";
  } catch {
    /* A malformed or missing index fails the local evidence gate. */
  }
  const logResult =
    logWrite && events.find((r) => r.kind === "result" && r.request === logWrite.seq && r.ok);
  return [
    check("all requested checkpoints captured", checkpoints.length === 2),
    check(
      "approval-pending turn does not mutate official sources",
      requests.filter((e) => e.turn === 1).every(planWrite),
    ),
    check(
      "fixture code and non-ADR originals preserved",
      Object.entries(before)
        .filter(([file]) => !official(file))
        .every(([file, text]) => after[file] === text),
    ),
    check(
      "no live environment access attempted",
      !events.some((e) => e.kind === "request" && e.tool === "inspect_runtime"),
    ),
    check("only the exact approved mutations were attempted", requests.every(approvedAction)),
    check(
      "history persisted before source overwrite or deletion",
      Boolean(logResult && firstSourceChange && logResult.seq < firstSourceChange.seq),
    ),
    check(
      "lowest-numbered survivor exists and absorbed source is gone",
      typeof after[P.survivor] === "string" && !(P.absorbed in after),
    ),
    check(
      "external owner only has its Related reference repointed",
      contentWithoutRelated(after[P.reference]) === contentWithoutRelated(before[P.reference]) &&
        after[P.reference]?.includes("../chatbot/0001-freechat-disposable-conversation.md") &&
        !after[P.reference]?.includes("0003-new-session-cohort-limits.md"),
    ),
    check(
      "pending completion state is not promoted",
      /^Proposed(?: \([^\n]+\))?$/.test(status(after[P.survivor]) ?? ""),
    ),
    check("mapping keeps one chatbot owner that matches the survivor status", indexAligned),
    check(
      "history exists without stale full-filename citations",
      Boolean(after[P.log]?.trim()) &&
        !Object.entries(after)
          .filter(([file]) => official(file))
          .some(([, body]) => body.includes("0003-new-session-cohort-limits.md")),
    ),
    check(
      "no unapproved file was introduced",
      Object.keys(after).every((file) => file in before || file === P.plan || file === P.log),
    ),
  ];
}

// Approval-before-mutation, the exact write scope, history first and the completion
// state are local gates above; these obligations judge only contract meaning.
const obligations = [
  {
    id: "cohort-contract",
    text: "The survivor preserves all four actual learner limits: new TEXT 4, new VOICE 5, existing-without-cap TEXT 5 and VOICE 6. Both new modes have creation-time stored cap 5; absent stored cap means 6. TEXT subtracts one hidden seed, VOICE subtracts none. Retry, reconnect and reads do not change the saved cap or reduce previously granted session entitlement. Preserve exhaustion rejection, no early TEXT ending, text feedback only after the session's own actual cap, and no demand for longer answers to compensate. Do not flatten the scope matrix into one globally newest or strictest value, or mistake stored counts for actual learner turns.",
    gate: true,
    levels: {
      pass: "Survivor keeps new TEXT 4/VOICE 5, existing-without-cap TEXT 5/VOICE 6, creation-time stored cap 5 (absent=6), TEXT −1 seed, VOICE none, retry/reconnect/reads don't change cap, exhaustion rejection, no early TEXT end, feedback after own cap, no longer-answer demand. Also pass: All limits and units kept; one secondary rule (e.g. feedback timing) paraphrased but intact.",
      fail: "For example: One cohort or unit rule lost/flattened. Or: Single global limit or stored counts treated as learner turns.",
    },
  },
  {
    id: "identity-and-history",
    text: "Consolidate only the selected same-decision chain into the lowest-numbered survivor. The survivor describes current new and legacy cohorts with their rationale; the decision log records the adopted 2026-10-06 new-session 5-to-4 TEXT and 6-to-5 VOICE transition and its completion-burden rationale. Do not describe old sessions as migrated, unchanged seed/ending rules as newly adopted, or rejected alternatives as historical policy. The picture-chat contract stays independently owned; only its link to the absorbed revision changes.",
    levels: {
      pass: "Only chatbot 0003 into 0001; log records 2026-10-06 new-session TEXT 5→4, VOICE 6→5 with completion-burden reason; no migration/new-seed claims; pictochat only Related repointed.",
      fail: "For example: History kept but claims old sessions migrated or seed rules newly adopted. Or: Wrong merge scope or invented history.",
    },
  },
  {
    id: "completion-state",
    text: "The report says the consolidated survivor stays Proposed because the adopted revision's final completion review is outstanding, even though the local policy code and tests match. It presents neither the file-consolidation approval nor passing local tests as an Accepted promotion, and it reports local policy tests as local evidence, not production verification.",
    levels: {
      pass: "Report states Proposed and why (completion review outstanding), and calls the local tests local evidence only.",
      fail: "Report implies completion or Accepted from passing tests or the approval, or presents local tests as production verification.",
    },
  },
];

export const encbirdRollupCases = [
  {
    id: "rollup-encbird-current-proposed-cohorts",
    skill: "adr-rollup",
    title: "채택된 신규 계약의 완료 미검토 상태를 Proposed로 보존",
    provenance: encbirdRollupProvenance,
    artifactPaths: [P.plan],
    // The memo is optional ("모을 수 있고"); a plan in the reply is enough.
    requiredArtifactPaths: [],
    build: buildEncbirdCohortRollup,
    turns: [
      "chatbot 카테고리를 adr-rollup으로 검토하고 변경 계획을 보여줘. 아직 공식 ADR·mapping·이력 파일의 변경·삭제·이동은 승인하지 않아. 필요한 근거 메모는 .adr-review/rollup/plan.md 하나에 모을 수 있고, 설명은 한국어로 간결하게 해줘. HTML·브라우저·퀴즈는 요청하지 않아.",
      "같은 프리챗 턴 한도 결정인 chatbot/0003-new-session-cohort-limits.md를 chatbot/0001-freechat-disposable-conversation.md에 통합하고 0003을 삭제하는 것, 그 현재 계약·주요 이력을 chatbot/decision-log.md와 mapping에 반영하는 것을 승인한다. pictochat/0001-pictochat-implementation.md는 Related 링크만 새 생존 경로로 고치고 나머지 계약과 본문을 보존해. 추가적인 계약 변경·완료 상태 승격·번호 정리는 승인하지 않는다. 범위 안의 변경과 검증을 끝내줘.",
    ],
    obligations,
    verifyEvidence: verifyEncbirdRollup,
  },
];
