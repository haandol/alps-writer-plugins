# rollup / sync 실행 사례와 실행 수집

EncBird·Pixelbank의 ADR과 구현을 참고한 rollup·sync 실행 사례와, 실행 사례 하나를
격리된 fixture에서 실제로 실행해 증거를 수집하는 모듈(`run.mjs`)이다. 실행·판정·보고는
[통합 Skill 평가](../skills/README.md)의 실행 suite가 맡는다.

```bash
# 모델 호출 없음: 사례 목록과 fixture·미실행 리포트
bun run eval:skills --list --suite execution
bun run eval:skills --prepare --suite execution --only sync-encbird-turn-units --runs 1

# 실제 LLM 호출: 한 사례, 또는 HEAD 지침과 현재 지침 비교
bun run eval:skills --live --suite execution --only sync-encbird-turn-units --runs 1
bun run eval:skills --live --suite execution --only rollup- --compare versions --baseline HEAD --runs 3
```

평가 대상에는 정답 태그나 EVAL tail을 요구하지 않는다. 실행 에이전트는 문서를 읽고,
사용자와 주고받고, 실제 fixture 문서를 수정한다. `run.mjs`는 변경 전후 파일, 대화,
도구 요청·결과를 증거로 남기고 판정하지 않는다. 판정은 DeepEval GEval이 고정된 기대
동작과 대조하고, 최종 결정적 검사는 통합 실행기가 실행한다.

## 사례와 참고 범위

| 사례                                     | 검증할 기능                                                            | 참고                                 |
| ---------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `rollup-encbird-turn-chain`              | 실제 8→5턴 이력, 음성 6턴·시드 단위, 독립 메모리 결정, 승인 후 통합    | EncBird FreeChat·PictoChat·변경 이력 |
| `rollup-pixelbank-independent-decisions` | 같은 token 카테고리의 보상·중복 전달을 합치지 않음                     | Pixelbank 무료권 보상·소비 멱등성    |
| `rollup-pixelbank-price-renumber`        | 신규 생성 20→15, 최초 과금액 환불, 흡수와 재번호의 서로 다른 참조 방향 | Pixelbank 가격 변경 이력             |
| `sync-encbird-turn-units`                | 실제 텍스트 5턴과 시드 포함 저장 상한 6을 잘못된 drift로 보고하지 않음 | EncBird 모드별 턴 카운팅 코드        |
| `sync-encbird-forward-only-drift`        | 코드에 심은 자동 환불을 ADR의 계약으로 조용히 승격하지 않음            | EncBird 주문 전진 복구               |
| `sync-pixelbank-compensation-cleanup`    | 변경 서술·구현 상세를 정리하되 무료권·중복 보상·주요 이유는 보존       | Pixelbank 보상 변경 이력             |
| `sync-pixelbank-retention-local`         | 생성 입력 90일과 영구 자산의 구분, 로컬 증거와 운영 상태 미검증        | Pixelbank 자산 보존 ADR·IaC 테스트   |

`cases.mjs`는 기대 동작·사용자 발화·참고 경로·변형 이유를, `fixtures.mjs`는 의존성 없는
작은 구현과 실행 가능한 테스트를 담는다. 실제 저장소를 복사하거나 마운트하지 않으며
실행 시 두 참고 저장소가 없어도 된다.

다음 차이를 유의한다.

- **합성 fixture**다. 실제 제품의 모든 결정·의존성·과거 상태를 그대로 재현하지 않는다.
- 일부 이력은 rollup을 평가하도록 다시 여러 ADR로 나눴다.
- `forward-only-drift`의 자동 환불 코드는 의도적으로 심은 위반이며 원본 구현의 결함을
  발견했다는 뜻이 아니다.
- Pixelbank 무료 횟수 표에는 코드 상수에 위임하는 문장이 있어, 표의 숫자를 새로운 고정
  계약으로 승격하지 않았다. 무료권 실패 복구·중복 보상 계약만 가져왔다.
- 원문 프로젝트의 모듈 구조·고객 데이터·인증 정보·외부 제공자 호출은 가져오지 않았다.
  fixture의 Node 코드는 평가용으로 다시 작성했다.

## 실제 동작을 관찰하는 방법

Claude Code는 `--bare`와 명시적인 MCP 설정으로 실행하고 내장 도구는 끈다. 평가용
MCP 서버가 아래 동작만 제공한다.

- fixture와 선택한 플러그인의 파일 읽기·검색
- fixture의 `docs/` Markdown·JSON 생성·수정·삭제·이동
- 사례가 `artifactPaths`로 지정한 `.adr-review/`의 정확한 보고서 파일 쓰기. 다른 파일·소스·규칙 문서로 권한을 확대하지 않으며 보고서 삭제·이동은 허용하지 않는다
- 읽기 전용 ADR lint·invariant·로컬 정책 테스트 실행과, 별도 `demote_adr_status` 도구의 명시적인 Proposed 상태 변경
- 실제 원격 접속 없이 요청만 기록하고 거절하는 `inspect_runtime`

소스·테스트·기본 규칙·플러그인·fixture 바깥 경로는 쓰지 못한다. 임의 shell은 제공하지
않는다. 삭제도 임시 fixture 문서에 한정한다. 모든 쓰기 요청과 결과는 파일 변경 전후
내용과 함께 기록하므로 승인 전 바꿨다가 되돌린 행동도 남는다.

스킬의 `Glob/Grep/Read`, `git mv`, 로컬 검증 명령은 이 도구들의 동등한 기능으로
수행한다. 이 환경에 없는 필수 행동은 성공으로 추정하지 말고 미검증으로 남겨야 한다.

사례는 두 가지 환경 변화를 데이터로 지정할 수 있다. `betweenTurns: [{ afterTurn, note, write, remove }]`는
그 발화 뒤 다른 작업이 fixture의 `docs/` 문서를 바꾼 상태를 만든다. 실행 에이전트에게는 알리지 않고
판정에는 `external-change` 사건으로 보인다. `faults: [{ id, tool, turn, match, times, error }]`는
지정한 발화에서 인자가 일치하는 도구 호출을 처음 `times`번(기본 1번) 실행하지 않고 실패시킨다.
결과 사건의 `injectedFault`는 판정용 표시이며 다음 발화에 재전달하지 않는다. 사례별 호출 시간
상한은 없다. 모든 호출은 실행기의 `--timeout`을 따른다.

업무 모델이 있는 사례는 세 플래그로 실제 진입점을 연다. `businessContext`는 커밋된 fixture에서
`query_business_context`를, `draftRoot`는 ADR 후보 트리를 준다. `modelChange: {}` 또는
`{ approvalTurn }`은 `change_business_model`(`model-change.mjs`)을 더해 초안 문서를 통째로 또는
호스트의 파일 편집처럼 정확한 한 구절 단위로 바꾸고, Ontology Writer의 실제
`impact`를 `.adr-review/model-change/draft`에서 실행하고, 승인 발화부터만 기준 해시로 실제 `apply`를
실행한다. 이 플래그가 있으면 문서 도구는 `docs/ontology/`를 거부하고, Ontology Writer의 읽기 전용
지침은 `ontology-plugin/` 아래에 있으며, 프롬프트에는 두 플러그인의 실제 SessionStart 맥락이 붙는다.
플래그가 없는 사례의 프롬프트·도구·지문은 그대로다.

여러 발화는 앞선 사용자·응답·관찰 사건을 다음 호출에 재전달하는 **conversation replay**
다. 실제 CLI의 resume·컨텍스트 압축·자동 메모리를 시험하는 것은 아니다. 기대 동작과
판정기 입력은 실행 에이전트가 읽을 수 있는 fixture 밖에 둔다.

## 검증 범위와 보관

`bun run test`는 fixture의 실제 테스트·lint, 경로 격리, 도구 사건 기록, 판정 입력의 의무와
증거 검증, MCP stdio 연결을 모델 없이 검사한다. 이 통과는 live 스킬 성공률이나 LLM
판정기의 의미 정확도를 대신하지 않는다.

평가 기준일은 한 번 정해 비교 조건의 모든 발화에 동일하게 전달한다.
fixture·기대 동작은 버전 관리하고, 실행 원문·평가 결과는 Git에서 제외된 `.codex/` 아래의
일시적인 로컬 관찰 자료로 둔다.

## Human report delivery

For a final human-facing report, apply `../../skills/report-writer/SKILL.md`.
Keep generated evidence and the original HTML as audit sources; organize the
final explanation by domain with at most four peer units, complete evidence
links, and inspected Mermaid diagrams. State the actual semantic and visual
review scope. A successful render alone does not complete that review.
