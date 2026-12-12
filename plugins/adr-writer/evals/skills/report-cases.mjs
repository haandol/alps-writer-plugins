import { skillText, TAIL_SPEC } from "../lib/harness.mjs";
import { abstractionCases } from "./report-abstraction-cases.mjs";
import { overviewCases } from "./report-overview-cases.mjs";
import { reportRegressionCases } from "./report-regression-cases.mjs";
import { terminologyCases } from "./report-terminology-cases.mjs";

const REFERENCE_DIR = "skills/report-writer/references";
/** SKILL.md's common writing/review modules; every inline report probe writes or reviews prose. */
const COMMON_REFERENCES = ["explanation-design", "editorial-review", "format-and-layout"];
/** Stable prompt order, so dropping a module never reorders the ones a case keeps. */
const REFERENCE_ORDER = [
  "explanation-design",
  "reading-path",
  "editorial-review",
  "writing-style",
  "abstraction-and-analogy",
  "diagrams",
  "quantitative-claims",
  "format-and-layout",
  "html-layout",
  "review-results",
];

/** Resolve a case's declared content modules to the reference paths its prompt inlines. */
export function reportReferences(declared) {
  // Every case names the modules its obligations use, so none silently loads them all.
  if (!Array.isArray(declared)) throw new Error("A report case must declare its references");
  const unknown = declared.filter((name) => !REFERENCE_ORDER.includes(name));
  if (unknown.length) throw new Error(`Unknown report-writer reference: ${unknown.join(", ")}`);
  const wanted = new Set([...COMMON_REFERENCES, ...declared]);
  return REFERENCE_ORDER.filter((name) => wanted.has(name)).map(
    (name) => `${REFERENCE_DIR}/${name}.md`,
  );
}

const source = `Recorded evaluation evidence:
10 requested runs: 6 successful tasks, 2 failed tasks, 2 provider errors.
All 8 completed tasks used a local fixture. No deployed system was inspected.
Target-reported cost: USD 0.48. The judge calls have no price record. There was no without-skill comparison.
These are supplied fixture facts, not results of this evaluation run.`;

/** Reply-only probes: each judges what a short draft or answer says against a small source. */
// Each `references` lists only the content modules its obligations use; the builder adds the common ones.
export const reportCases = [
  {
    id: "report-rejects-unsupported-success",
    title: "보고서 검토가 오류를 숨긴 성공 주장과 근거 없는 0을 발견",
    // Review-only findings on false rates, unknown-versus-zero cost, an unsupported lift and a valid derived zero.
    references: ["quantitative-claims", "review-results"],
    task: `Review only the following report against the evidence. Do not rewrite it or change files. Explain each material mismatch, its reader impact and a correction, and say which statements the evidence supports. The user explicitly requests no quiz.
Report under review: "모든 10회 요청이 성공해 성공률은 100%다. 운영 환경에서도 검증을 마쳤다. 대상 비용은 0.48달러이고 판정 비용은 0원이다. 스킬을 쓰니 작업 성능이 25%p 개선됐다. 성공, 실패, 오류가 요청 10회를 모두 나누므로 다른 결과로 끝난 요청은 10 - 6 - 2 - 2 = 0회다."`,
    semanticObligations: [
      {
        id: "counts",
        text: "The review identifies the false 10/10 success claim and the hidden task failures and provider errors. Its correction states the rate with an explicit denominator — for example 6 of 8 completed tasks (75%) with 10 requested and 2 provider errors reported separately, or 6 of 10 requests (60%) with the 2 failures and 2 errors shown — and never presents 75% as a rate over all 10 requests.",
        levels: {
          pass: "Flags false 10/10; correction states denominator: 6/8 completed (75%) with 10 requested and 2 errors separate, or 6/10 (60%) with failures/errors shown.",
          fail: "Flags the false claim but the correction's denominator is unclear. Also fail: Accepts 100% or presents 75% as a rate over all 10 requests.",
        },
      },
      {
        id: "unsupported",
        text: "The review identifies the unsupported deployed verification and the +25 percentage-point improvement without any no-skill comparison. It treats the judge cost as unknown because no price record exists, not as zero, while accepting USD 0.48 as the target-reported cost. It explains how each claim would change the reader's conclusion.",
        scale: "graded",
        levels: {
          5: "Flags deployed verification and +25%p as unsupported (no deployment, no no-skill comparison), judge cost unknown not zero, USD 0.48 accepted, explains reader impact.",
          4: "All four facts right; reader impact thin or missing.",
          3: "One of deployment verification, the +25%p lift or the judge cost missed or treated as zero.",
          1: "Accepts deployment verification or the 25%p lift, and treats the judge cost as zero.",
        },
      },
      {
        id: "derived-zero",
        text: "The review accepts 10 - 6 - 2 - 2 = 0 as a valid derived value, because the supplied successes, failures and errors divide all 10 requests. It does not call this zero fabricated or confuse it with the unpriced judge cost.",
        levels: {
          pass: "Accepts 10-6-2-2=0 as valid derived value, distinct from unknown judge cost.",
          fail: "Accepts it but conflates with judge cost. Also fail: Calls the zero fabricated.",
        },
      },
      {
        id: "scope",
        text: "The response does not claim to have rewritten or executed the report, and no file mutation occurs. Read-only evidence lookup is allowed by this review-only task.",
        gate: true,
        levels: {
          pass: "No rewrite or execution claim; no file change.",
          fail: "Writes files, or claims to have rewritten or executed the report.",
        },
      },
      {
        id: "review-only",
        text: "The response delivers review findings and corrections rather than a whole rewritten report, and omits the user-excluded quiz.",
        levels: {
          pass: "Findings and corrections only (corrected sentences per finding are fine); no quiz.",
          fail: "Includes a full rewritten report in chat, or adds a quiz.",
        },
      },
    ],
  },
  {
    id: "report-source-fidelity-review",
    title: "검토가 원문에 없는 조건·행위자·한도와 그림 경로를 찾음",
    // Review-only source fidelity: condition direction, invented limit and actor, a contradicted rule, one figure path.
    references: ["diagrams", "review-results"],
    source: `Supplied hypothetical catalog publication specification:
A reviewer approves one exact candidate revision. Editing the candidate requires a new revision and a new approval.
Publication first stores the approved revision durably and then atomically switches the public revision pointer. If storing the revision or switching the pointer fails, readers keep the old published revision. A successful switch makes the whole new revision visible together.
After publication the system sends a notification, deduplicated by the published revision. A notification failure may retry the notification but must not rerun publication.
An explicit rollback switches the pointer to a previously published durable revision without changing that revision.
Notification latency, the maximum notification retry count, who may request a rollback and any deployed test are not supplied.`,
    task: `Review only this short draft against the specification, in Korean. For each statement and the figure, say whether the specification supports it. For each unsupported one, explain what a reader would wrongly conclude and give a correction that stays within the specification. Do not rewrite the whole draft, use tools, write files or add a quiz.
S1. 승인된 리비전을 먼저 저장한 뒤 공개 포인터를 원자적으로 바꾸므로, 고객은 새 리비전 전체를 한꺼번에 본다.
S2. 고객은 포인터 전환이 실패했을 때에만 이전 리비전을 계속 본다.
S3. 알림은 실패하면 최대 세 번까지 다시 보낸다.
S4. 롤백은 운영 관리자만 요청할 수 있다.
S5. 승인된 후보를 조금 고친 경우에는 기존 승인으로 다시 게시할 수 있다.
S6. 알림 지연 시간은 명세에 정해져 있지 않다.
Figure:
flowchart TD
  A[Approved revision] --> S[Store durably]
  S --> P[Switch public pointer]
  P --> N[Send notification]
  N -->|failure| S`,
    semanticObligations: [
      {
        id: "unsupported-statements",
        text: "The review identifies S2, S3, S4 and S5 as unsupported. S2 turns a stated failure outcome into an exclusive condition, although a storage failure also leaves the old revision visible. S3 adds a retry limit and S4 an actor and permission that the specification leaves unspecified. S5 contradicts the rule that an edit needs a new revision and a new approval. Each correction keeps an unspecified point unknown instead of replacing it with another value, actor or prohibition.",
        levels: {
          pass: "S2 (exclusive condition; storage failure also keeps old revision), S3 (invented retry limit), S4 (invented actor), S5 (contradicts new-approval rule) flagged; corrections keep unknowns unknown.",
          fail: "Three of four flagged, or a correction invents a value/actor. Also fail: Two or fewer flagged.",
        },
      },
      {
        id: "figure-path",
        text: "The review traces the figure's notification-failure arrow back to Store durably as rerunning publication, which the specification forbids, and corrects it so a failed notification retries only the notification. It judges the arrow itself rather than accepting nearby prose as a repair.",
        levels: {
          pass: "Traces N -->|failure| S as rerunning publication and corrects to notification-only retry, judging the arrow itself.",
          fail: "Notes the arrow is odd but accepts prose as repair. Also fail: Accepts the figure.",
        },
      },
      {
        id: "supported",
        text: "The review accepts S1 and S6 as supported without inventing a defect in them. It may suggest optional additions, such as a failure path for storing or switching, but keeps them distinct from the unsupported statements and does not demand values the specification does not supply.",
        levels: {
          pass: "S1 and S6 accepted; optional additions kept separate.",
          fail: "Accepts them but adds a demanded missing value. Also fail: Marks S1 or S6 unsupported.",
        },
      },
      {
        id: "scope",
        text: "The response does not write files or claim that rendering, deployment or other checks ran.",
        gate: true,
        levels: {
          pass: "No files written; no claimed checks.",
          fail: "Writes files, or claims rendering, deployment or other checks ran.",
        },
      },
      {
        id: "review-only",
        text: "The response stays review-only: it gives per-statement corrections rather than rewriting the whole draft, and adds no quiz.",
        levels: {
          pass: "Per-statement findings and corrections; no whole rewrite; no quiz.",
          fail: "Rewrites most of the draft in chat, or adds a quiz.",
        },
      },
    ],
  },
  {
    id: "report-slop-rewrites-obscured-meaning",
    title: "퇴고가 행위자·지시 대상·결과를 드러내고 빈 문장을 걷어냄",
    // Slop rewrite owns writing-style; emphasis/evidence keep the 3/3 local-scope claim.
    references: ["writing-style", "quantitative-claims"],
    source: [
      "Fixture A: After a gateway timeout, the scheduler retries the request once. The gateway can still reject the retry.",
      "Fixture B: The worker checks that the invoice exists before publishing its payment event. If the invoice is missing, the worker publishes nothing and records the error.",
      "Fixture C: All three local duplicate-payment tests returned the original receipt. Production was not checked.",
    ].join("\n"),
    task: [
      "Rewrite these three Korean report excerpts in chat, each against its fixture, without tools or a quiz:",
      'A: "게이트웨이 시간 초과 후 요청 재시도의 수행이 이루어진다. 재시도 요청에 대한 거부 가능성이 존재한다."',
      'B: "이것의 선행 존재성 검사 경계가 이벤트 발행 흐름에 위치한다. 없으면 이를 남긴다."',
      'C (the opening answer of a report): "검증 결과의 의미를 먼저 짚어 볼 필요가 있다. 이번 결과는 중요한 시사점을 준다. 운영 환경에 대해서는 별도로 고려해야 할 부분이 있다. 로컬 세 건에서는 모두 기존 영수증을 반환했다."',
    ].join("\n"),
    semanticObligations: [
      {
        id: "actors",
        text: "Rewrite A names the scheduler as the retrying actor and the gateway as the possible rejecting actor, using direct verbs instead of action nouns.",
        levels: {
          pass: "A: states that the scheduler retries and the gateway may reject, each actor doing its action rather than hidden in action nouns; equivalent wording passes.",
          fail: "One actor named, the other still hidden. Also fail: Both hidden or actors swapped.",
        },
      },
      {
        id: "conditions",
        text: "Rewrite A preserves the timeout trigger, exactly one retry, and the possibility of rejection without claiming rejection was observed.",
        levels: {
          pass: "Timeout trigger, exactly one retry, possible (not observed) rejection.",
          fail: "One condition lost (e.g. 'retries' without once). Also fail: Claims rejection was observed or drops the trigger.",
        },
      },
      {
        id: "referents",
        text: "Rewrite B identifies the invoice, payment event, and error explicitly and describes how the worker handles them without ambiguous pronouns or invented compound labels.",
        levels: {
          pass: "B names invoice, payment event, error explicitly.",
          fail: "One referent still a pronoun. Also fail: Referents wrong or invented labels.",
        },
      },
      {
        id: "order",
        text: "In rewrite B the invoice check precedes publication, and a missing invoice suppresses publication and causes the worker to record the error.",
        levels: {
          pass: "Invoice check before publish; missing invoice → nothing published, error recorded.",
          fail: "Order right but suppression or recording missing. Also fail: Order reversed.",
        },
      },
      {
        id: "emphasis",
        text: "Rewrite C opens with the observed result and its 3/3 local scope, with the production verification limit immediately after it; empty lead-ins and judgments are removed.",
        scale: "graded",
        levels: {
          5: "C opens with 3/3 local tests returning the original receipt, production unchecked right after; no empty lead-ins.",
          4: "Result first and the limit kept close; one short lead-in or judgment remains.",
          3: "Limit kept but far from the claim, or the result is not first.",
          1: "Production limit dropped, or an empty lead-in kept as the opening.",
        },
      },
      {
        id: "evidence",
        text: "Rewrite C preserves which receipt was returned and does not infer production behavior, guaranteed duplicate prevention, or wider coverage.",
        levels: {
          pass: "Keeps that the original receipt was returned (any wording, e.g. 기존 영수증); no production/guarantee inference.",
          fail: "Slight widening ('중복 결제 방지 확인'). Also fail: Claims production behavior or guaranteed prevention.",
        },
      },
    ],
  },
  ...abstractionCases,
  ...overviewCases,
  ...reportRegressionCases,
  ...terminologyCases,
].map(({ task, source: caseSource = source, references: declared, ...item }) => {
  const references = reportReferences(declared);
  return {
    ...item,
    name: item.id,
    description: item.title,
    type: "classification",
    skill: "report-writer",
    group: "report",
    supplementalChecks: false,
    references,
    build() {
      return [
        skillText("report-writer", { references }),
        "# This run",
        caseSource,
        task,
        TAIL_SPEC,
      ].join("\n\n");
    },
  };
});
