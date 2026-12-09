# Decision Log: delivery/plugin-surface

This document is the **major decision-change history** of the delivery/plugin-surface category. Each
ADR body describes only the current state, while the timeline of "what changed and why"
accumulates here, newest first. Git preserves the individual diffs.

## 2026-12-09 — ALPS 문서 작업 계약을 문서 선택 결정으로 이전

- **Current ADR**: [limit-public-plugin-entrypoints](./0001-limit-public-plugin-entrypoints.md)
- **Change type**: requirement rule change
- **What**: 이 결정이 함께 소유하던 ALPS Writer의 작업 구분, 프로필별 문서 작업과 작업별 필수 입력 의무 → 공개 진입점 수의 상한과 대상별 통합 원칙만 소유하고, ALPS 문서 작업 계약은 alps-authoring의 문서 선택 결정이 소유한다.
- **Why**: 공개 진입점 수를 정하는 배포 결정이 ALPS 작성 컨텍스트의 작업 계약을 소유하면 두 컨텍스트가 서로를 읽어야 이해된다.

## 2026-12-01 — 독자 프로필 작업을 공개 진입점에서 제거

- **Current ADR**: [limit-public-plugin-entrypoints](./0001-limit-public-plugin-entrypoints.md)
- **Change type**: requirement rule change
- **What**: 리포트 스킬에서 독자 프로필 생성·갱신·보기·수정·삭제에 접근하도록 유지하던 의무 → 독자 프로필 기능이 폐기되어 해당 작업과 Ontology Writer의 독자 프로필 공개 스킬을 제공하지 않는다.
- **Why**: 사용자가 독자 프로필 없이 항상 가장 쉬운 설명으로 리포트를 쓰기로 했다.
