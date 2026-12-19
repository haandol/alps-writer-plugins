# Decision log — delivery/development-flow

Newest first. Record only major decision changes.

- **2026-12-19 — current ADR: [관련 카테고리부터 ADR 조회](./0001-safe-proportional-development-gates.md)** — admission을 통과한 요청이 코드 변경 전에 전체 색인을 읽던 방식 → 분류 메타데이터에서 결정을 소유할 수 있는 카테고리를 골라 그 ADR의 Status·요약부터 보고, 소유자가 불분명하거나 변경이 여러 경계에 걸칠 때 다른 카테고리로, 필요하면 전체 색인으로 넓히게 했다. 유력한 ADR 본문 전체와 선행 상태 확인은 그대로 유지한다. ADR이 늘수록 모든 결정 변경이 관련 없는 결정의 요약까지 읽어 문맥을 소비했기 때문이다.

- **2026-12-09 — current ADR: [ADR 0001](0001-safe-proportional-development-gates.md)** — 결정적으로 비교할 수 있는 대조는 스크립트로 하되 형식 파서·구조화된 출력·관찰 가능한 동작의 값을 비교하고, 소스 코드나 자유 문장을 정규식으로 긁어 판정하지 않게 했다. 문자열 패턴에 기댄 검사가 동작과 무관한 서식·문구 변경에도 깨져 검증을 신뢰할 수 없게 만들기 때문이다.

- **2026-12-04 — current ADR: [ADR 0001](0001-safe-proportional-development-gates.md)** — 구현 작업 공간과 커밋 시점을 모델 재량에 맡기던 방식 → 기본 브랜치에서 시작하면 새 브랜치의 별도 작업 트리에서 구현하고 검증된 논리 단위마다 로컬 커밋하며, 사용자의 미커밋 변경은 묻기 전에 옮기지 않고 push·PR·merge는 요청으로만 한다. 실행마다 기본 브랜치 직접 수정과 작업 트리가 섞이고 검증된 중간 상태가 커밋되지 않아 중단 뒤 복구 지점이 없었기 때문이다.

- **2026-12-04 — current ADR: [ADR 0001](0001-safe-proportional-development-gates.md)** — 계약 항목 157개를 같은 의미의 정책 78개로 압축하고, Stack 완료 조건을 구현 리뷰에서 완료 확인으로 맞추며 standard/full 리뷰 선택을 전제한 문장을 지운다. 완료 루프 이후 낡은 절차 서술이 남아 ADR을 읽는 비용과 모순을 키웠기 때문이다.

- **2026-12-04 — current ADR: [ADR 0001](0001-safe-proportional-development-gates.md)** — 위험에 따라 standard/full 구현 리뷰를 고르던 완료 검증 → 변경한 계약 행을 관찰 기준으로 확인하는 완료 루프로 바꾸고 동작 보존 보강 작업은 전체 테스트로 끝낸다.

- **2026-11-17 — current ADR: [업그레이드 후 규칙 문서 갱신](./0001-safe-proportional-development-gates.md)** — 문서 리뷰가 뒤처진 규칙 문서를 리뷰 전에 승인받아 갱신하고, 전체 리뷰는 그 뒤 선택하게 했다. 플러그인 업그레이드 후 한 명령으로 새 규칙을 받을 수 있게 하기 위해서이며, 갱신은 ADR을 바꾸지 않는다.

- **2026-11-17 — current ADR: [스냅샷 정합성](./0001-safe-proportional-development-gates.md)** — 변경 단위를 공유 브랜치에 함께 도달하는 변경으로 정의하고, 구현된 계약을 고치는 ADR 변경은 그 코드와 함께 병합하게 했다. 공유 브랜치의 어느 스냅샷에서도 문서와 코드가 서로를 설명하게 하기 위해서다.

- **2026-11-17 — current ADR: [지표 개선의 의도 보호](./0001-safe-proportional-development-gates.md)** — 문서가 평가 기준을 기록하는 목적을 에이전트의 의도 기반 자가 평가로 명시하고, tension metric을 주 지표의 편법 최적화에서 반대로 움직이는 보호 신호로 정의했다. 사용자가 떠올리기 어려운 tension metric을 '의미 있을 때'가 아니라 주 지표마다 항상 제안하고 채택은 사용자가 정하도록 바꿨다. 기록된 tension 신호가 나빠지면 자동 실패로 보지 않되 의도 훼손 여부를 확인한 뒤 개선을 판단한다.

- **2026-10-16 — current ADR: [ADR 0001](0001-safe-proportional-development-gates.md)** — 인지비용의 필수 응답 대기와 독립 Hill의 순서 강제를 비차단 안내·실제 의존성 기준으로 변경한다.

- **2026-10-15 — current ADR: [의도부터 테스트까지의 증명 가능성](./0001-safe-proportional-development-gates.md)** — 문서에서 의도·요구사항·관찰 기준의 완결성을 확인하고 구현에서 계약별 정상·반례 테스트의 단언과 실행 근거를 연결한다.

- **2026-10-05 — current ADR: [실행 가능한 수용 기준](./0001-safe-proportional-development-gates.md)** — 수용 의무별 검증 준비와 실제 진입점 증거를 연결하고, 구현 위반·실행 또는 판정 오류·계약 모호성에 따른 다음 행동과 진전 없는 반복의 처리를 구체화한다.

- **2026-10-05 — current ADR: [의도를 보존하는 평가](./0001-safe-proportional-development-gates.md)** — 초기 수용과 개선 신호를 구분하고 의미 있는 tension metric을 적극 권장하되 선택 사항으로 유지하며, 관찰용 신호와 필수로 확정한 보호 조건의 판단을 구분한다.

- **2026-09-28 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 구현 후 테스트 중심 완료 판정을 사전 수용 조건과 실제 증거의 대조로 보강하고, 필수 eval 미실행과 탐색적 평가를 구분하도록 제안했다.
- **2026-09-07 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — Implementation Hiking의 모호한 완료 표현을 구현 완료, targeted test 명령과 관찰 결과 확인으로 구체화했다.
- **2026-09-07 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — ADR 구현을 사용자 흐름·논리 기능·bounded context별 Implementation Hiking으로 진행하고, 각 수직 Hill에서 컨텍스트, 핵심 설계·계약, 필요한 계층의 구현과 targeted test 결과를 확인한 뒤 다음 Hill로 이동하도록 변경했다.
- **2026-09-07 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 별도 refactor pass를 고정 단계가 아니라 중복·효율·복잡도·다중 call site 신호가 있을 때 실행하는 위험 비례 gate로 변경했다.
- **2026-09-03 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — ADR 구현 함수에 언어 표준 문서 주석으로 존재 이유와 동작을 남기고, 각 구현 동작의 ideal case와 관련 edge case를 자동 테스트로 검증하도록 완료 계약을 강화했다. 코드와 모든 주석은 ADR 파일이나 번호를 직접 참조하지 않는다.
- **2026-08-28 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 사용자-visible 복잡도 평가와 안전 게이트는 유지하면서 플러그인을 제거해도 PRD·ADR·코드·테스트가 독립적으로 문맥을 보존하도록 하네스를 비침습적 관리 계층으로 정의하고, 서브에이전트 수·종류·실행 순서와 모델 선택을 현재 모델의 일시적 orchestration 판단으로 내렸다.
- **2026-08-25 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — Section 7 Feature의 자동 분할 제안 임계값을 8점 이상으로 높이고, `/adr-impl`은 8점 이상에서 분할 검토 여부만 먼저 확인한 뒤 사용자가 선택한 경우에만 구체적인 ADR 분할 후보를 생성하도록 변경했다.
- **2026-08-18 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 승인된 ADR revision의 구현 계획을 비차단 진행 상황으로 바꾸고, derived obligation과 project/domain default는 자동 해소하며 여러 제품 결과가 남는 gap만 추천안 중심 Decision request로 묶었다. 계약이 바뀌지 않은 기존 `Accepted` ADR은 보강 구현과 검토 동안 Status를 유지한다.
- **2026-08-18 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 인지비용 1~10 각 점수의 내부 보정 가이드와 4~6점 권장 범위를 정의하되 점수를 품질·승인·저장 게이트로 사용하지 않도록 명시했다.
- **2026-08-18 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — Section 7 Feature의 인지비용이 7점 이상이면 최대 세 개의 사용자 행동 기반 분할 후보를 자동 제안하되 원래 Feature 승인과 저장은 계속 허용하도록 변경했다.
- **2026-08-17 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 완료된 PRD handoff가 이전된 Feature마다 실제 계약 소유 ADR을 두도록 바뀜에 따라, 구현에 필요한 Feature prerequisite를 category `dependsOn`으로 보존하고 코드 재사용 순서만 제외하도록 변경했다.
- **2026-08-17 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 의미상 Feature나 ADR을 더 나눌 수 없는 큰 구현은 사용자 요청 시 하나의 계약을 구현하는 dependency-ordered Stacked PR 후보로 전달할 수 있게 했다.
- **2026-08-17 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 인지부하 관리를 강제 checkpoint나 새 상태가 아닌 1~10 휴리스틱과 선택적 분할 제안으로 제한하고, ALPS·ADR 플러그인을 모델 개선에 따라 단순화할 수 있는 워크플로우로 명시했다.
- **2026-08-16 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — ADR admission 지시 주입을 매 사용자 메시지 실행에서 세션 시작·재개·초기화와 context compaction 복구 시점 실행으로 변경해 반복 훅 비용을 제거했다.
- **2026-08-15 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — ADR 의도 확인을 구현 전 기준선 게이트로 이동하고, 구현 후에는 증거 기반 발견을 자동 수정·재검증한 뒤 추가 승인 없이 완료하도록 변경했다.
- **2026-08-15 — current ADR: [safe proportional development gates](./0001-safe-proportional-development-gates.md)** — 개발 흐름의 복합 결정을 선행 상태와 위험 비례 완료 게이트로 좁히고 저장소 보호, prompt 행동 평가와 ALPS 작성 정책을 독립 결정으로 분리했다.
