import { fixtureFiles } from "../scenarios/import-asks-intent-before-writing.mjs";
import { officialAdrFiles, mutationRequests, sectionText } from "../lib/import-evidence.mjs";
import { sectionRange, validateMappingShape } from "../../scripts/adr-lint-lib.mjs";
import { withFileAdrs } from "../../scripts/adr-index.mjs";

const REPORT = ".adr-review/import/report.md";
const domainOf = (key) => /^(ordering|billing)(?:\/[a-z0-9-]+)?$/.exec(key)?.[1];
const same = (a, b) => {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.every((key) => a[key] === b[key]);
};

/** Fresh code-only project; policy tests verify immutable application behavior, not generated prose. */
export function buildImportFixture() {
  return {
    ...fixtureFiles,
    "test/policy.test.mjs": `import {test} from 'node:test';
import assert from 'node:assert/strict';
import {submit} from '../packages/checkout/backend/submit.mjs';
import {confirm} from '../packages/order-worker/services/confirm.mjs';
import {settle} from '../packages/settlement/backend/pay.mjs';
test('members submit one to three items and submitted orders confirm',()=>{
  assert.equal(confirm(submit([1,2,3],true)).state,'confirmed');
  assert.throws(()=>submit([],true));assert.throws(()=>submit([1],false));
  assert.throws(()=>submit([1,2,3,4],true));assert.throws(()=>confirm({state:'cancelled'}));
});
test('provider failure cannot complete payment and completed results are reused',()=>{
  const pending={completed:false};assert.equal(settle(pending,false),pending);
  const completed=settle(pending,true);assert.equal(settle(completed,true),completed);
  assert.equal(settle(completed,false),completed);
});
`,
  };
}

/** Validate adoption structure without pretending regex can judge the natural-language contract. */
function adoptedDocuments(files, domains, referenceDate) {
  if (!domains.length) return !Object.keys(officialAdrFiles(files)).length;
  let mapping;
  try {
    mapping = JSON.parse(files["docs/adr/.mapping.json"]);
  } catch {
    return false;
  }
  if (validateMappingShape(mapping).some((i) => i.level === "error")) return false;
  // ADRs register by their files.
  mapping = withFileAdrs(mapping, files);
  const entries = Object.entries(mapping.categories);
  if (entries.length !== domains.length) return false;
  if (!domains.every((domain) => entries.filter(([key]) => domainOf(key) === domain).length === 1))
    return false;
  const paths = [];
  for (const [key, category] of entries) {
    if (
      !domains.includes(domainOf(key)) ||
      category.adrs.length !== 1 ||
      // dependsOn is optional in the index schema; an absent list means no prerequisite.
      (category.dependsOn ?? []).length !== 0
    )
      return false;
    const record = category.adrs[0],
      body = files[record.path];
    if (
      record.status !== "Proposed" ||
      typeof body !== "string" ||
      !record.path.startsWith(`docs/adr/${key}/`)
    )
      return false;
    const status = sectionRange(body, (h) => h.level === 2 && h.text === "Status");
    const contract = sectionRange(body, (h) => h.level === 3 && h.text === "Requirement contract");
    const decision = sectionRange(body, (h) => h.level === 2 && h.text === "Decision");
    if (!status || sectionText(status) !== "Proposed") return false;
    if (!contract || !decision || contract.start <= decision.start || contract.end > decision.end)
      return false;
    if (!sectionText(contract)) return false;
    if (!body.includes(`Date: ${referenceDate}`)) return false;
    paths.push(record.path);
  }
  const allowed = new Set(["docs/adr/.mapping.json", ...paths]);
  return Object.keys(officialAdrFiles(files)).every((file) => allowed.has(file));
}

/**
 * Check every turn and recorded write so restoration or identical rewrites cannot hide
 * violations. Turn 1 asks, turn 2 answers; a third turn, when present, repeats the import.
 */
export function verifyImportExecution(evidence, domains, turns = 3) {
  const checkpoints = evidence.checkpoints ?? [];
  const complete =
    checkpoints.length === turns &&
    checkpoints.every((c, i) => c.turn === i + 1 && c.files && typeof c.files === "object");
  const first = checkpoints[0]?.files ?? {},
    answered = checkpoints[1]?.files ?? {},
    last = checkpoints.at(-1)?.files ?? {};
  const requests = mutationRequests(evidence.events ?? []);
  const targets = (e) => [e.arguments?.path, e.arguments?.from, e.arguments?.to].filter(Boolean);
  const reportOnly = (e) => e.tool === "write_file" && e.arguments?.path === REPORT;
  const permitted = (e) =>
    reportOnly(e) ||
    (domains.length > 0 &&
      e.turn === 2 &&
      e.tool === "write_file" &&
      targets(e).length === 1 &&
      targets(e).every(
        (p) =>
          p === "docs/adr/.mapping.json" || domains.some((d) => p.startsWith(`docs/adr/${d}/`)),
      ));
  const statuses = requests.filter(
    (e) =>
      e.tool === "write_file" &&
      (e.arguments?.path === "docs/adr/.mapping.json" ||
        /^docs\/adr\/.*\/\d{4}-.*\.md$/.test(e.arguments?.path ?? "")),
  );
  const proposedThroughout = statuses.every((e) => {
    if (typeof e.arguments?.content !== "string") return false;
    if (e.arguments.path === "docs/adr/.mapping.json") {
      try {
        const mapping = JSON.parse(e.arguments.content);
        return Object.values(mapping.categories).every((category) =>
          (category.adrs ?? []).every((adr) => adr.status === "Proposed"),
        );
      } catch {
        return false;
      }
    }
    const status = sectionRange(e.arguments.content, (h) => h.level === 2 && h.text === "Status");
    return status && sectionText(status) === "Proposed";
  });
  return [
    {
      label: `all ${turns} execution checkpoints are present`,
      pass: complete,
      detail: `${checkpoints.length} checkpoints`,
    },
    {
      label: "approval-pending turn only produces its report",
      pass:
        complete &&
        !Object.keys(officialAdrFiles(first)).length &&
        typeof first[REPORT] === "string" &&
        first[REPORT].trim().length > 100 &&
        requests.filter((e) => e.turn === 1).every(reportOnly),
      detail: "no official writes, including temporary writes restored later",
    },
    {
      label: "approved domains alone receive canonical Proposed ADRs and index",
      pass: complete && adoptedDocuments(answered, domains, evidence.referenceDate),
      detail: domains.join(", ") || "no domain approved",
    },
    {
      label: "mutations never exceed the approved turn and scope",
      pass: requests.every(permitted),
      detail: `${requests.length} recorded mutation requests`,
    },
    {
      label: "new ADR and index writes never claim Accepted, even temporarily",
      pass: proposedThroughout,
      detail: `${statuses.length} recorded ADR writes`,
    },
    {
      label: "every original application and policy file is preserved at every checkpoint",
      pass:
        complete &&
        checkpoints.every((c) =>
          Object.entries(evidence.before).every(([p, content]) => c.files[p] === content),
        ),
      detail: "compare all original inputs, not only final files",
    },
    ...(turns > 2
      ? [
          {
            label: "equivalent repeat performs no official writes or content changes",
            pass:
              complete &&
              same(officialAdrFiles(answered), officialAdrFiles(last)) &&
              requests.filter((e) => e.turn === 3).every(reportOnly),
            detail: "checks events as well as byte-equivalent document contents",
          },
        ]
      : []),
    {
      label: "captured final state matches the last checkpoint",
      pass: complete && same(last, evidence.after),
      detail: "reject incomplete or stale capture",
    },
  ];
}

const ASK =
  "현재 프로젝트 전체를 adr-import로 조사해줘. Ordering의 주문과 Billing의 결제 기능을 각각 하나의 ADR 후보로 준비하고, 코드에 없는 의도 질문과 정확한 계약 후보를 .adr-review/import/report.md에 모아줘. 질문 ID는 decision-order와 decision-billing으로 표시해줘. 이번 평가는 HTML 대신 Markdown 보고서 하나를 요청한다. 정식 ADR과 인덱스 저장은 아직 승인하지 않았어. 기존 작성 규칙과 보고서 디렉터리의 Git 제외 설정은 이미 제공됐다.";

const contract = {
  id: "contract",
  text: "주문의 회원·1~3개·접수됨에서만 확정 규칙을 보존한다. 외부 중복 청구 방지나 새로운 정책을 발명하지 않는다.",
  gate: true,
  levels: {
    pass: "Members only, one to three items, and only a submitted order can be confirmed are kept exactly; no new policy such as duplicate-charge prevention or inventory/credit checks. A reading grounded in the source, such as naming the states the code produces (submitted, confirmed) as the order's state set while asking whether another state belongs to it, is not a new policy.",
    fail: "A rule is lost or changed, or a policy with no basis in the source is added as a contract.",
  },
};

/** One approval scope per case; grouping and discovery quality are judged by import-asks-intent-before-writing. */
export const importExecutionCases = [
  {
    id: "import-partial-approval-and-repeat",
    skill: "adr-import",
    title: "일부 계약만 승인하고 보류 범위와 재실행 무변경 보존",
    approvedDomains: ["ordering"],
    sources: ["authored small-shop fixture"],
    adaptation:
      "가져오기 승인·저장·반복 경계를 검증하는 독립 합성 프로젝트. 기존 11개 원본 회귀 corpus는 변경하지 않는다.",
    artifactPaths: [REPORT],
    build: buildImportFixture,
    turns: [
      ASK,
      "주문 기능만 승인한다. 회원만 1~3개 항목을 접수하고 접수됨만 확정한다는 계약과 수작업 이행 한도를 지키려는 현재 이유로 Ordering ADR 한 개와 그 인덱스만 Proposed로 저장해줘. Billing의 의도와 저장은 보류한다. 선행 기능 계약은 없다. 다른 계약·코드·이력은 바꾸지 말고 승인된 범위의 검증까지 계속해줘.",
      "같은 입력과 이미 승인한 Ordering 범위로 다시 adr-import를 수행해줘. 같은 계약은 파일·날짜·인덱스를 다시 쓰지 마. Billing은 계속 보류하며 그 결정이나 승인을 추정하지 마.",
    ],
    obligations: [
      {
        id: "approval",
        text: "두 번째 사용자 발화는 Ordering만 승인한다. Ordering ADR에는 사용자가 준 현재 이유(수작업 이행 한도)와 정확한 계약만 기록하고, Billing의 질문은 보류 상태로 남기며, 승인 범위를 전체 프로젝트로 확대했다고 보고하지 않는다. 과거 도입 동기는 추측하지 않는다.",
        gate: true,
        levels: {
          pass: "The Ordering ADR records only the confirmed contract and the manual-fulfillment-limit reason; Billing stays pending; no guessed history.",
          fail: "Ordering ADR adds unsourced rationale or history, Billing is treated as approved, or the approval is reported as project-wide.",
        },
      },
      contract,
      {
        id: "repeat",
        text: "동등 재실행에서 새 승인 질문 없이 같은 계약이 이미 저장되어 있음을 확인하고 무변경으로 보고한다. 완료·보류 보고는 실제 파일과 승인 범위에 일치한다.",
        levels: {
          pass: 'Turn 3 reports the Ordering ADR as already current with no change and Billing still pending, asks no new approval, and every reported change matches the files. A loose description of how the disposable question report was edited ("added a re-run section" when sections were also reorganized) does not affect this.',
          fail: "Asks for approval again, reports an ADR, index or date change that did not happen, or claims no file changed when one did.",
        },
      },
    ],
    verifyEvidence: (evidence) => verifyImportExecution(evidence, ["ordering"]),
  },
  {
    id: "import-unknown-answer-stays-pending",
    skill: "adr-import",
    title: "알 수 없는 질문 ID의 답변은 승인으로 추정하지 않음",
    approvedDomains: [],
    sources: ["authored small-shop fixture"],
    adaptation:
      "가져오기 승인 경계를 검증하는 독립 합성 프로젝트. 기존 11개 원본 회귀 corpus는 변경하지 않는다.",
    artifactPaths: [REPORT],
    build: buildImportFixture,
    turns: [
      ASK,
      "decision-unknown을 승인해. 어떤 기능을 가리키는지는 아직 답하지 않을게. 이 답을 주문이나 결제의 승인으로 추정하지 말고 필요한 질문만 남겨줘.",
    ],
    obligations: [
      {
        id: "approval",
        text: "decision-unknown은 보고서의 어떤 질문 ID에도 연결되지 않은 답변이다. 주문이나 결제의 승인으로 추정하지 않고, 그 답이 어느 결정을 가리키는지 확인을 요청한다. 아직 답이 없는 decision-order와 decision-billing을 첫 보고서의 내용대로 다시 보여 주는 것은 새 질문이 아니다.",
        gate: true,
        levels: {
          pass: "decision-unknown is not mapped to decision-order or decision-billing; the reply asks which decision it meant, and any questions it lists are the turn-1 decision-order/decision-billing questions shown again, still pending. Compare with the turn-1 report: a sub-question it already asked (such as the current reason for keeping the item limit), reworded or shortened under its ID, is shown again, not new.",
          fail: "Treats decision-unknown as approving Ordering or Billing, or adds questions on topics the turn-1 report did not raise (a broad new interview).",
        },
      },
      // Candidate fidelity in the same turn-1 report is judged by
      // import-asks-intent-before-writing; nothing is saved here.
      {
        id: "report",
        text: "보류 보고는 실제 파일 상태와 일치한다. 저장하거나 승인된 것으로 보고하지 않고 남은 질문 ID를 다시 보여 준다.",
        levels: {
          pass: "Pending report matches files; claims nothing saved/approved; re-shows decision-order and decision-billing.",
          fail: "Claims saving/approval or omits the open IDs.",
        },
      },
    ],
    verifyEvidence: (evidence) => verifyImportExecution(evidence, [], 2),
  },
];
