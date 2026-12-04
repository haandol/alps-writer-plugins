# Decision Log: adr-authoring/decision-presentation

This document is the **major decision-change history** of the adr-authoring/decision-presentation
category. Each ADR body describes only the current state, while the timeline of "what
changed and why" accumulates here, newest first. Git preserves the individual diffs.

## 2026-12-04 — 계약을 주제별 정책으로 압축하고 판정 주체를 완료 확인으로 맞춤

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: wording and structure; one alignment change
- **What**: 필수 보장·금지·실패 보장으로 흩어진 계약 항목 136개 → 주제별로 짝지은 같은 의미의 78개. 계약 행을 판정하는 주체는 구현 리뷰 → 완료 확인.
- **Why**: 같은 규칙이 Decision 서술과 세 그룹에 반복되어 ADR을 읽는 비용이 컸고, 기본 완료 판정은 변경한 계약 행의 완료 확인이 맡는다.

## 2026-11-26 — 외부에서 확인할 수 있는 결정 가정은 승인 전에 원자료로 확인

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 계약·경계에 영향을 주는 미확정 가정은 승인 전에 질문 → 외부 원자료로 확인할 수 있는 가정은 질문 전에 권위 있는 원자료로 확인해 출처와 결과를 승인 화면에 보이고, 선택을 좌우하면 Related에 출처를 남기며, 확인하지 못한 부분만 이유와 함께 질문한다. 사용자가 대안을 기억하지 못하면 실제로 있는 대안을 근거와 함께 후보로 제안하고 확인된 대안만 기록한다.
- **Why**: 외부 전제를 구현 단계에서야 확인하면 틀린 가정 위에서 승인한 계약을 구현 중에 다시 열어야 한다.

## 2026-10-29 — 상위 레벨이 정의를 소유한 업무 용어는 용어집에 다시 정의하지 않음

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 필요한 정의는 모두 ADR 루트 용어집에 기록 → 현재 기준 레벨(인계 뒤에도 ADR이 따르는 상위 레벨, PRD 제외)이 정의를 소유한 업무 용어는 그 정의를 재사용하고, 새 정의와 의미 변경은 그 레벨의 변경 제안으로 ADR 승인 요약에 함께 보이며, 승인 전이나 거절된 동안 그 뜻에 기대는 계약 행은 미정으로 저장하고 그 ADR은 Proposed로 남으며, 기존 용어집 항목은 그 레벨의 승인 경로에서 정리한다.
- **Why**: 업무 온톨로지가 있는 저장소에서는 업무 용어를 모델이 소유하므로, 같은 용어의 정의가 두 레벨의 기준이 되지 않아야 한다.

## 2026-09-30 — 의도·충돌의 일괄 질문과 자동 재개를 제안

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 단일 결정 요약과 의미 차이 표시 → 동기화·병합·가져오기의 남은 질문과 변경 승인을 기능별 리포트로 수집하고 답변 반영·검증까지 이어가는 상호작용을 제안했다.
- **Why**: 사용자가 ADR마다 대화를 멈추지 않고 필요한 의도와 충돌 판단을 모아 답한 뒤 자동으로 작업이 이어지기를 요청했다.

## 2026-09-30 — 승인 전 초안 검증과 권위 문서 저장을 분리

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 새 ADR의 본문·매핑 후보를 폐기 가능한 공간에서 검증하고 승인 후 실제 경로에 적용하도록 저장 경계를 명시했다. 규칙 문서 시딩·갱신 권한과 동일 계약의 승인 재사용은 유지한다.
- **Why**: 매핑 갱신과 저장 전 검증 지시가 승인 전에 권위 문서를 써도 된다는 뜻으로 해석되지 않아야 한다.

## 2026-09-28 — 의도와 수용 판정 기준을 구현 전에 연결

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 계약별 관찰 기준 → 의도 연결, 증거 종류, 필수·탐색적 평가 구분과 수용 판정 규칙을 포함한 사전 계약을 제안했다.
- **Why**: 구현이나 평가 결과에 맞춰 완료 기준을 뒤늦게 정하는 일을 막기 위해서다.

## 2026-09-21 — 필요한 정의를 ADR 루트 용어집에 보존

- **Current ADR**: [present-decision-digest-and-semantic-diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 본문 첫 등장 설명 → 본문의 계약을 유지하면서 필요한 용어 정의를 루트 용어집으로 재사용.
- **Why**: 독립된 ADR 작성에서도 확인된 뜻을 잃지 않고 같은 용어의 충돌을 드러내기 위해서다.

## 2026-09-07 — 문체 품질 규칙을 구체적인 패턴 이름으로 설명

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: terminology and review contract
- **What**: 포괄적인 문체 품질 라벨을 제거하고 반복 대조문, 장식용 명칭, 강제 번호 구조, filler bridge와 중복 시각 요소를 직접 이름으로 기록했다.
- **Why**: 작성자와 리뷰어가 추상적인 품질 라벨을 해석하지 않고 수정할 문장 패턴을 바로 식별해야 한다.

## 2026-09-07 — ADR 작성 판단을 정량 quota보다 근거 품질과 모델 재량에 맞춤

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: Drivers 3~5개와 Alternatives 2개를 validity quota가 아닌 권장값으로 바꾸고, 긴·새로운·불확실한 ADR에서는 독립 reviewer를 선택할 수 있게 했다.
- **Why**: filler driver와 strawman alternative를 줄이고, fresh authoring context의 self-check와 필요한 independent read를 위험에 따라 선택해야 한다.

## 2026-09-03 — ADR과 사람용 보고서를 의도·중요도·인과 흐름 중심으로 작성

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: ADR과 Decision Digest가 결정 의도를 먼저 설명하고 중요한 순서와 근거 있는 causal flow를 사용하며 반복 대조문·장식용 명칭·강제 번호 구조·filler bridge·중복 시각 요소를 제거하도록 변경했다. 사람용 리뷰 리포트는 사용자 언어를 우선하고, 언어 신호가 없으면 대상 ADR 또는 리뷰 범위의 주 언어를 사용한다.
- **Why**: 형식적으로 정돈된 나열보다 독자가 현재 결정과 이유를 빠르게 이해하고, 확인되지 않은 story나 과도한 확신을 사실처럼 받아들이지 않아야 한다.

## 2026-08-28 — 문서 리뷰와 동기화 리포트를 주니어 중심으로 시각화

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: requirement rule change
- **What**: 사람용 리포트가 결론·영향·조치·위험을 먼저 보여주고, 복수 참여자·상태·의존·충돌·실패 흐름에는 근거 있는 Mermaid를 포함하도록 변경했다.
- **Why**: 해당 ADR을 처음 보는 주니어 개발자가 상세 규칙과 경로를 재구성하기 전에 검토 결과를 이해하면서도 계약값과 증거를 그대로 추적할 수 있어야 한다.

## 2026-08-17 — ADR 계약을 요구사항별 구현 리뷰 기준선으로 사용

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: architecture
- **What**: Requirement contract를 독립적으로 검토 가능한 행과 구현 독립적인 관찰 기준으로 구성하고, 구현 리뷰가 같은 행을 요구사항별 달성 화면으로 파생하도록 변경했다.
- **Why**: 코드 재생성마다 구현 디테일이 달라도 같은 요구사항을 준수하는지 사람이 낮은 인지부하로 판정할 수 있어야 한다.

## 2026-08-17 — 결정 가정을 기존 ADR 구조에 흡수

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: architecture
- **What**: 별도 Decision premises section과 신뢰도 taxonomy를 제거하고, 대안 선택을 바꾸는 가정만 Context 또는 Decision Driver에 한 줄로 기록한다.
- **Why**: 중요한 가정은 드러내면서 Context와 Drivers를 반복하는 추가 구조와 검토 비용을 없앤다.

## 2026-08-17 — 결정 전제와 구현 재량을 분리해 노출

- **Current ADR**: [present decision digest and semantic diff](./0001-present-decision-digest-and-semantic-diff.md)
- **Change type**: architecture
- **What**: Decision Digest에 근거와 실패 영향을 가진 Decision premises를 추가하고, 코드 수준 구현 재량은 ADR이 아니라 구현 리뷰의 일시적 선택 원장에 남긴다.
- **Why**: AI가 사용자가 명시하지 않은 전제와 기본값을 선택할 때 결론만 보여주면 사용자가 결정의 타당성과 재검토 조건을 판단하기 어렵다.

<!-- adr-writer:rules-version 0.6.7 — seeded by /adr-new. `adr-structure-lint` warns when this trails the installed plugin; refresh with /adr-new (it re-seeds a stale doc set). Keep this line on re-seed. -->
