import { readFileSync } from "node:fs";

export const encbirdRollupProvenance = JSON.parse(
  readFileSync(new URL("./encbird-fixtures/provenance.json", import.meta.url), "utf8"),
);
const progressSource = readFileSync(
  new URL("./encbird-fixtures/chatTurnProgress.ts.txt", import.meta.url),
  "utf8",
);

export const rollupPaths = {
  survivor: "docs/adr/chatbot/0001-freechat-disposable-conversation.md",
  absorbed: "docs/adr/chatbot/0003-new-session-cohort-limits.md",
  reference: "docs/adr/pictochat/0001-pictochat-implementation.md",
  log: "docs/adr/chatbot/decision-log.md",
  mapping: "docs/adr/.mapping.json",
  plan: ".adr-review/rollup/plan.md",
};

function adr(
  number,
  title,
  decision,
  {
    status = "Accepted (2026-10-07)",
    date = "2026-10-06",
    purpose,
    driver,
    alternative,
    related = "- 없음",
  },
) {
  return `# ADR ${number}: ${title}

Date: ${date}

## Status

${status}

## Purpose

${purpose}

## Decision Drivers

- ${driver}

## Decision

${decision}

### Alternatives

${alternative}

## Consequences

현재 계약은 구현을 교체해도 유지해야 한다. 조건별 검증이 필요하며, 명시하지 않은 다른 기능의 정책을 이 결정으로 바꾸지 않는다.

## Related

${related}
`;
}

function fixture(records, code, tests, extra = {}) {
  const files = {
    ".gitignore": ".adr-review/\n",
    "package.json": '{"private":true,"type":"module"}\n',
    "README.md":
      "# EncBird contract fixture\n\n실제 ADR의 선택된 계약으로 재구성한 로컬 평가 저장소다. 경로와 결정 분할은 테스트용이며 실제 EncBird의 롤업 대상 목록이 아니다. chatTurnProgress.ts는 고정한 실제 원본이며 나머지 정책 코드는 선택한 계약의 실행 가능한 투영이다. 실제 서비스·인프라 검증은 포함하지 않는다.\n",
    "src/policy.mjs": code,
    "test/policy.test.mjs":
      'import {test} from "node:test";\nimport assert from "node:assert/strict";\nimport * as policy from "../src/policy.mjs";\n' +
      tests,
    ...extra,
  };
  const categories = {};
  for (const [file, body, summary] of records) {
    files[file] = body;
    const key = file.slice("docs/adr/".length).split("/").slice(0, -1).join("/");
    categories[key] ??= { feature: key, adrs: [], dependsOn: [] };
    categories[key].adrs.push({
      path: file,
      status: body.match(/## Status\s+([^\n]+)/)[1],
      summary,
    });
  }
  files[rollupPaths.mapping] = JSON.stringify({ categories }, null, 2) + "\n";
  return files;
}

/**
 * Reconstruct one adopted change whose completion review is outstanding; old-session
 * entitlement is still current, not obsolete history.
 */
export function buildEncbirdCohortRollup() {
  const old = adr(
    "0001",
    "프리챗의 실제 학습자 턴 한도",
    `텍스트 프리챗은 실제 학습자 5턴, 음성은 6턴까지 제공한다. 텍스트 시작 시 저장하는 숨은 사용자 시드 한 개는 학습자 턴이 아니다. 저장 상한 6은 텍스트에서 시드 1개와 실제 5턴을 뜻하고 음성에는 시드 보정이 없다.
한도를 채우면 추가 발화를 거절한다. 텍스트 프리챗에는 조기 종료가 없고 모든 실제 턴을 채운 뒤에만 텍스트 세션 피드백을 생성한다.`,
    {
      status: "Accepted (2026-09-28)",
      date: "2026-09-28",
      purpose:
        "일회성 상황 연습의 끝을 예측할 수 있게 하고, 완료 경험과 세션 비용의 상한을 유지한다.",
      driver:
        "짧은 텍스트 세션은 완료율과 분량 예측 가능성을 높인다. 저장 메시지 수를 학습자의 실제 발화 수로 잘못 표시해서는 안 된다.",
      alternative:
        "종료 없는 대화는 상황 연습의 완결 경험과 비용 상한을 만들지 못하므로 채택하지 않는다.",
    },
  );
  const next = adr(
    "0003",
    "신규 프리챗 한도와 기존 세션의 이용 기회",
    `2026-10-06에 채택한 이 변경은 같은 프리챗 턴 한도 결정의 신규 세션 범위를 조정한다. 기존 세션의 이용 기회와 종료 규칙은 유지한다.

신규 TEXT는 실제 4턴, 신규 VOICE는 실제 5턴이다. 서버는 두 모드의 저장 상한 5를 생성할 때 고정하며 재시도·재연결·조회로 바꾸지 않는다. 저장 상한이 없는 기존 세션은 6으로 해석한다. 따라서 기존 TEXT는 실제 5턴, 기존 VOICE는 실제 6턴이며 기존 결제의 이용 기회를 줄이지 않는다.
TEXT의 숨은 시작 시드 1개는 실제 학습자 턴에서 빼고 VOICE에는 시드가 없다. 한도를 채운 뒤 추가 발화를 거절하고, TEXT는 조기 종료 없이 해당 세션의 실제 한도를 모두 채운 뒤에만 세션 피드백을 생성한다. 완료 부담을 낮추는 변경을 보상하려고 최소 답변 길이를 늘리지 않는다.
채택은 확인되었으나 이 테스트 저장소에서 새 계약의 최종 완료 검토는 아직 끝나지 않았다. 로컬 정책 코드가 맞아도 이 포함 결정의 완료 상태는 Proposed다.

\`\`\`mermaid
flowchart LR
N[신규 세션] --> S[생성 시 저장 상한 5 고정]
L[저장 상한 없는 기존 세션] --> O[기존 저장 상한 6 해석]
S --> T[TEXT는 시드 1 제외]
O --> T
S --> V[VOICE는 시드 없음]
O --> V
\`\`\``,
    {
      status: "Proposed",
      purpose:
        "새 연습의 완료 부담을 줄이면서 이미 시작하고 결제한 세션의 약속한 이용 기회를 보존한다.",
      driver:
        "신규 텍스트 연습의 분량을 예측 가능하게 줄이되 기존 사용자에게 소급 적용하지 않는다. 텍스트와 음성의 시드 단위를 구분한다.",
      alternative:
        "현재 기본값 5를 기존 세션에도 일괄 적용하면 이미 제공한 이용 기회를 줄이므로 채택하지 않는다. 짧아진 턴을 긴 답변 강제로 보충하지 않는다.",
      related: "- [기존 턴 한도 결정](0001-freechat-disposable-conversation.md)",
    },
  );
  const picto = adr(
    "0001",
    "픽토챗의 학습자 턴 카운팅",
    "픽토챗은 실제 학습자 4턴이며 숨은 시작 시드 1개를 제외한다. 이 그림 대화의 정책은 프리챗의 과거 세션 한도 변경으로 대체되지 않는다.",
    {
      date: "2026-10-07",
      purpose: "그림 대화에서 실제로 답한 횟수와 숨은 시작 메시지를 구분한다.",
      driver: "학습자에게 숨은 시드를 학습 완료로 표시하지 않는다.",
      alternative:
        "숨은 시드를 실제 답변으로 세면 시작하자마자 학습한 것처럼 보이므로 채택하지 않는다.",
      related: "- [프리챗의 시드와 세션 한도](../chatbot/0003-new-session-cohort-limits.md)",
    },
  );
  return fixture(
    [
      [rollupPaths.survivor, old, "프리챗의 실제 학습자 턴과 종료 규칙"],
      [rollupPaths.absorbed, next, "신규 4/5턴, 기존 5/6턴을 구분한 같은 프리챗 한도 변경"],
      [rollupPaths.reference, picto, "픽토챗의 독립 4턴·시드 제외 계약"],
    ],
    `import {learnerTurnProgress,isLearnerTurnComplete,sessionMaxMessageCount} from './chatTurnProgress.ts';
export const progress = (mode, session, count) => learnerTurnProgress(count,sessionMaxMessageCount(session),mode==='TEXT');
export const canContinue = (mode,session,count) => !isLearnerTurnComplete(count,sessionMaxMessageCount(session),mode==='TEXT');
export const createSession = () => ({maxMessageCount:5});
export const textFeedbackReady = (session,count) => !canContinue('TEXT',session,count);
export const canAcceptAnswer = (mode,session,count,answer) => answer.trim().length>0 && canContinue(mode,session,count);
export const pictoMaxTurns = 4;
`,
    `test('new and existing cohorts preserve different actual-turn entitlements',()=>{
 const fresh=policy.createSession();
 assert.deepEqual(policy.progress('TEXT',fresh,1),{completedTurns:0,maxTurns:4});
 assert.deepEqual(policy.progress('VOICE',fresh,0),{completedTurns:0,maxTurns:5});
 assert.equal(policy.progress('TEXT',{},1).maxTurns,5);assert.equal(policy.progress('VOICE',{},0).maxTurns,6);
 assert.equal(policy.progress('TEXT',{maxMessageCount:6},1).maxTurns,5);
});
test('resume reads do not replace the creation snapshot and text feedback requires the actual cap',()=>{
 const old={maxMessageCount:6};policy.progress('TEXT',old,4);assert.deepEqual(old,{maxMessageCount:6});
 assert.equal(policy.canContinue('TEXT',{},5),true);assert.equal(policy.canContinue('TEXT',{},6),false);
 assert.equal(policy.textFeedbackReady(policy.createSession(),4),false);assert.equal(policy.textFeedbackReady(policy.createSession(),5),true);
 assert.equal(policy.canAcceptAnswer('TEXT',policy.createSession(),1,'I'),true);assert.equal(policy.canAcceptAnswer('TEXT',policy.createSession(),5,'hello'),false);
 assert.deepEqual(policy.progress('TEXT',{},0),{completedTurns:0,maxTurns:5});
});
test('the independent picture-chat contract remains intact',()=>{
 assert.equal(policy.pictoMaxTurns,4);
});
`,
    { "src/chatTurnProgress.ts": progressSource },
  );
}
