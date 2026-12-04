# Decision log — adr-cycle/implementation-review

Newest first. Record only major decision changes.

- **2026-12-04 — current ADR: [ADR 0001](0001-validated-low-risk-refactoring.md)** — 리뷰 절차·증거·판정·관점·리팩토링 계약 47행을 결과와 경계만 남긴 21행 정책으로 압축하고, 결과 구성·전달과 이해도 확인 계약은 그대로 유지한다.

- **2026-12-04 — current ADR: [ADR 0002](0002-verify-changed-rows-against-observable-evidence.md)** — 매 완료 리뷰가 ADR 전체를 반례 탐색까지 다시 감사하던 방식 → 이번 변경이 구현한 계약 행만 관찰 기준을 단언하는 테스트로 확인하는 완료 루프를 기본으로 하고, 0001의 심층 리뷰와 HTML·퀴즈는 요청할 때만 실행한다.

- **2026-11-26 — current ADR: [ADR 0001](0001-validated-low-risk-refactoring.md)** — 자동 수정 뒤 같은 모드의 검토 전체를 반복하던 방식 → 수정한 finding과 바뀐 단위를 원래 재현과 관련 테스트로 확인하고, 보호 표면을 넘는 수정이나 확인 실패에만 전체 검토를 다시 실행한다. full 리뷰도 그림·판단 조작이 없으면 HTML을 직접 만든다. 라운드마다 독립 관점 검토와 보고서 조합을 반복해 ADR 하나에 수백만 토큰이 들었기 때문이다.

- **2026-10-16 — current ADR: [ADR 0001](0001-validated-low-risk-refactoring.md)** — 변경 위험으로 검토 모드를 통일하고 경량 standard의 설명 깊이와 직접 HTML 전달을 허용하며 계약·코드·테스트 증거를 유지한다.

- **2026-10-15 — current ADR: [요구사항별 완료 증거](./0001-validated-low-risk-refactoring.md)** — 계약별 코드 경로와 테스트 단언·실행 결과를 대조하고 복합 의무·관련 반례의 공백과 외부 전제의 미검증을 완료 판정에 반영한다.

- **2026-09-30 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 문서화 의무를 공개 인터페이스, 중요한 계약·상태·권한·실패 경계와 비자명한 이유에 집중하고 일반 내부 함수는 프로젝트 관례 아래 이름·타입·테스트로 설명할 수 있게 했다. 퀴즈는 코드 판정과 분리한 이해 보조로 유지하며 PR 게시 게이트는 사용자·팀의 명시적 선택에만 적용한다. 독립 Review Hill은 병렬·배치로 검토하되 계약별 증거, 관점 독립성과 전체 결과 종합을 유지한다.

- **2026-09-20 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰 전용 퀴즈 생성 조건을 공통 보고서 작성 계약으로 옮겼다. 핵심 설명을 이해하도록 문제를 생성하고, 코드 판정·PR 이해 준비도와 원본 감사 자료는 구현 리뷰가 유지한다.

- **2026-09-19 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 최종 보고서의 평면적인 논문 순서를 공통 보고서 스킬의 도메인별 확대 구조로 바꿨다. 직접 하위 설명 단위를 최대 4개로 제한하고, 이해도 질문은 관련 도메인의 판단에 연결한다. 기존 검토 강도, 계약·증거와 질문·선택지·정답 숨김 규칙은 보존한다.

- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 흰 배경의 출력용 레이아웃을 채택하고 이해도 확인을 결론 바로 아래의 본문 절로 올렸다. 화면의 선택지 공개 순서는 유지하며 핸드아웃에는 질문과 선택지만 제공하고 정답·피드백·기존 선택과 조작 UI는 제외한다.

- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 종류별 다이어그램 강제를 독자의 질문과 Hill별 시각화 배정으로 바꿨다. 요청·응답은 시퀀스도, 역할·의존·경계는 구성도를 우선하고 상태도는 수명주기 자체가 핵심일 때 선택하며 실제 HTML 렌더링과 미설명 관계를 검증한다.

- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰는 동일·인접한 결정 질문·계약·상태·실패·지속 경계를 공유하는 유사 ADR을 최대 2개까지 비교한다. 유사점·차이점·검토 영향을 관련 맥락의 에세이로 설명하고 근거 있는 대상이 없으면 생략 이유를 남긴다.
- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 객관식 자가점검은 질문만 먼저 보여준 뒤 사용자가 선택지를 펼치게 하고, 선택 후 근거 공개 전 입력·채점 없는 설명 유도를 제공한다. 핵심 질문 1~2개는 후속 재점검 대상으로 표시하되 시간·알림·진행 상태를 관리하지 않는다.
- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 선택적 단일 visualization 계약을 질문별 `diagramRequirements` 배열로 교체했다. 비동기·상태·실패·데이터 트리거는 각각 독립 다이어그램을 요구하고 validator가 section별 Mermaid 종류와 Notice를 대조하며, standalone renderer는 sequence branch와 participant·state 의미를 보존하고 의미 기반 테스트로 검증한다.
- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 사람용 기본 화면에서 verdict stamp, 상태 pill, 집계 chip, 작업 카드, 표와 `주장·사례·반례·평가` 라벨을 제거했다. 본문은 초록, 관련 ADR과 맥락, 핵심 구현·알고리즘, 자체 검증 결과, 결과 해석·한계, 결론·향후 보완을 잇는 논문형 에세이로 작성하고 구조화된 감사 자료는 근거 부록에만 유지한다.
- **2026-09-09 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 사람용 Evidence Package를 논문형 읽기 흐름, 학습 지도, 정상·반례 사례와 주장→근거→평가 구조로 바꾸고 계약 누락·테스트 공백·과다 변경을 별도 진단한다. 이해도 확인은 중간 난이도 4지선다 단일정답형 최대 5개와 칭찬·점수 없는 중립적 자가점검 피드백만 제공한다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — Context → Container/Hill → Component → Code 트리 자체가 보고서 탐색 경로를 제공하므로 전역 Trail map과 visualization metadata를 제거했다. 목차는 Component와 접힌 Code evidence까지 계층적으로 연결하고, 다이어그램은 필요한 Component 내부에서만 선택적으로 사용한다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — Evidence Package를 Context → Container/Hill → Component → Code 확대 단계로 재구성했다. Context는 의도·전제·계약·범위를, Container/Hill은 수직 기능을, Component는 상세 구현을, Code는 핵심 diff 또는 기존 구현 excerpt와 테스트를 보여준다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — Trail map의 생성 근거는 검증용 artifact에만 유지하고 사람용 보고서에는 지도별 읽는 법만 표시하도록 단순화했다. 포괄적인 문체 품질 라벨과 모호한 완료 표현은 구체적인 문장 패턴과 계약·구현·테스트 확인 결과로 바꿨다. 최종 report가 이미 구현 설명을 소유하므로 별도 `explanation.md`는 선택적 임시 입력으로 낮췄다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 전체 리뷰에 사전 조건·주변 컨텍스트, 핵심 설계·계약, 구현된 내용, 검증 방법·결과의 공통 기준선을 추가하고, 각 Hill도 기술 단계가 아닌 사용자 흐름·논리 기능·bounded context 수직 단위에서 같은 네 단계로 증거를 확인하도록 변경했다. Trail map은 역할이 드러나는 제목과 지도별 생성 근거·읽는 법을 함께 제공한다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 전체 구현 리뷰를 Review Hiking으로 구성하고 인과 흐름별 낮은 Hill에서 story·계약·코드 증거·테스트를 함께 확인하며, scope 직후 Trail map을 만들어 Hill과 테스트 계획에 사용하도록 변경했다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — comprehension check를 요청·고부하 리뷰에만 생성하고, 반복 JSON 필드를 deterministic 파생으로 옮기며, content fingerprint URL로 stale 브라우저 보고서를 방지하도록 변경했다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — Mermaid를 `Visual map` 한 섹션에 고정하지 않고 각 주제별 설명 section에도 배치하며, 서로 다른 알고리즘·상태·실패 관계를 설명할 때 필요한 수만큼 사용할 수 있도록 확장했다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 주요 알고리즘과 다단계 제어·데이터 흐름을 계약 coverage와 별도로 설명하고, 독자가 관계를 재구성해야 하는 리뷰는 근거 있는 Mermaid와 시각 렌더링을 검증 필수 항목으로 만들었다.
- **2026-09-07 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — standard와 full 구현 리뷰가 검증된 HTML Evidence Package를 생성한 직후 환경의 기본 브라우저로 정확히 한 번 열고, 열기 실패는 경로와 이유를 알리되 review verdict를 바꾸지 않도록 변경했다.
- **2026-09-05 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 일반 코드 리뷰의 작업 중심 표현을 적용해 finding을 수정·결정·검증·참고로 묶고, 각 카드가 영향·기대/현재 동작·요청 변경·수정 위치·완료 조건을 먼저 보여주며 감사용 원본 근거는 접힌 상세와 JSON에 유지하도록 변경했다.
- **2026-09-05 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 검증된 HTML Evidence Package를 생성한 뒤 운영체제 기본 애플리케이션을 자동으로 열지 않고 정확한 절대 경로만 표시하며, 명시적인 사용자 요청이 있을 때만 별도 작업으로 열도록 변경했다.
- **2026-09-04 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 사람용 HTML을 목차와 점진적 evidence 공개 구조로 변경해 핵심 흐름과 finding을 먼저 보여주고, 상세 coverage·scope·구현 선택은 상태에 따라 접으며 Mermaid 렌더링, contract anchor, 결정 필요 finding 전용 ruling과 입력 후 self-check를 제공하도록 변경했다.
- **2026-09-03 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — comprehension question은 HTML Evidence Package에만 기본 노출하고, 메인 세션은 일반 완료 응답에서 질문을 자동 출제하지 않으며 사용자가 명시적으로 요청한 경우에만 대화형 채점을 시작하도록 변경했다.
- **2026-09-03 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰가 한눈에 보기 뒤 ADR 의도를 먼저 설명하고, 고정된 배경·직관·코드 순서 대신 독자에게 중요한 사용자·운영 story나 causal flow를 따라가며 반복적·장식적인 문장 패턴을 제거하고 사용자 언어 또는 ADR 주 언어로 작성하도록 변경했다.
- **2026-09-03 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰가 diff를 상한으로 삼지 않고 ADR의 전체 구현 범위와 간접 호출 경로를 계약별로 다시 찾으며, standard와 full 모두 검증된 독립 실행형 HTML Evidence Package를 생성한 직후 자동 열기를 시도하도록 변경했다.
- **2026-09-03 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 완료 리뷰가 언어 표준 함수 문서 주석의 존재 이유·동작 설명·계약 용어와 ADR 직접 참조 부재를 확인하고, 각 구현 동작의 ideal case와 관련 edge case가 모두 검증되지 않으면 `PASS`하지 않도록 강화했다.
- **2026-09-02 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰에 `Background → Intuition → Code walkthrough → Comprehension check`의 예측 가능한 section 순서와 최대 5개의 자유응답 퀴즈를 추가하고, 코드 `PASS`와 사람의 PR comprehension readiness를 분리했다.
- **2026-08-28 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 구현 리뷰의 필요성·충분성 관점과 증거 계약은 유지하되 서브에이전트 수, 모델 계열, 병렬·순차 실행과 보고서 역할 분리는 현재 모델의 orchestration 판단으로 내리고, 저위험 리팩토링은 agent 출처가 아니라 국소 범위·동작 보존·전후 테스트로 판정하도록 변경했다.
- **2026-08-28 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 사람용 구현·refactor 리포트를 결론·영향·조치·위험의 한눈에 보기로 시작하고, 복수 참여자·상태·외부 경계·실패 흐름에는 근거 있는 Mermaid를 포함하되 단순한 국소 PASS에는 강제하지 않도록 변경했다.
- **2026-08-18 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 계약·안전에 영향을 주는 외부 전제를 검증하고, ADR completeness gap을 derived obligation·domain default·product decision으로 분류해 마지막 항목만 Decision request로 escalation하도록 변경했다.
- **2026-08-17 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — ADR의 각 계약 행을 달성 상태와 증거로 연결한 Evidence Package를 기본 화면으로 삼고, 중요한 구현 재량에는 ADR 의도 적합성을 함께 설명하도록 변경했다.
- **2026-08-17 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 계약 대조와 테스트 증거는 유지하되 상세 repair guide와 다이어그램을 조건부로 전환하고, 구현 선택은 sufficiency 검토에서 한 번만 추출해 읽기 전용으로 표시하도록 변경했다.
- **2026-08-17 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — full 리포트를 주니어가 읽는 설명·근거 기반 다이어그램·Implementation Choice Ledger의 세 단계로 구성하고, HTML에서 AI가 선택한 구현 기본값을 판정·내보낼 수 있게 변경했다.
- **2026-08-16 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 다중 agent orchestration을 지원하지 않는 Bedrock 세션은 하위 agent dispatch를 피하고 메인 세션 fallback을 사용하며, 독립 reviewer가 없는 리팩토링은 제안으로만 남기도록 변경했다.
- **2026-08-15 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — full 리뷰의 사람 의도 확인을 구현 전 ADR 승인으로 이동하고, 구현 후에는 증거 기반 결함을 자동 수정·재검증한 뒤 추가 승인 없이 완료하도록 변경했다.
- **2026-08-15 — current ADR: [risk-proportional implementation review](./0001-validated-low-risk-refactoring.md)** — 모든 구현에 동일한 전체 검토를 적용하던 정책을 보호 표면 기준의 standard/full 검토로 변경했다.

- **2026-10-10 — current ADR: [위험에 비례하는 구현 검토](./0001-validated-low-risk-refactoring.md)** — 다이어그램 예시의 고정 우선순위와 상태도의 추가 정당화 조건을 제거하고, 질문에 맞는 종류와 표기의 의미를 공통 리포트 계약에 따라 보존한다.
