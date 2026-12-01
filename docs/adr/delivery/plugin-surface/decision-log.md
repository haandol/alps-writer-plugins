# Decision Log: delivery/plugin-surface

This document is the **major decision-change history** of the delivery/plugin-surface category. Each
ADR body describes only the current state, while the timeline of "what changed and why"
accumulates here, newest first. Git preserves the individual diffs.

## 2026-12-01 — 독자 프로필 작업을 공개 진입점에서 제거

- **Current ADR**: [limit-public-plugin-entrypoints](./0001-limit-public-plugin-entrypoints.md)
- **Change type**: requirement rule change
- **What**: 리포트 스킬에서 독자 프로필 생성·갱신·보기·수정·삭제에 접근하도록 유지하던 의무 → 독자 프로필 기능이 폐기되어 해당 작업과 Ontology Writer의 독자 프로필 공개 스킬을 제공하지 않는다.
- **Why**: 사용자가 독자 프로필 없이 항상 가장 쉬운 설명으로 리포트를 쓰기로 했다.
