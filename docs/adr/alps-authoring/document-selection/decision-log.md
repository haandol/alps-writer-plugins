# Decision Log: alps-authoring/document-selection

This document is the **major decision-change history** of the alps-authoring/document-selection category. Each
ADR body describes only the current state, while the timeline of "what changed and why"
accumulates here, newest first. Git preserves the individual diffs.

The current Purpose, all still-valid Decision Drivers, adopted choice, rationale,
and requirement contract remain together in the ADR body. Reading this log is
optional for understanding the current decision.

## 2026-12-09 — ALPS 문서 작업과 필수 입력을 이 결정이 소유

- **Current ADR**: [require-explicit-document-target](./0001-require-explicit-document-target.md)
- **Change type**: requirement rule change
- **What**: 문서별 요청의 대상 명시만 소유하던 결정 → ALPS Writer의 작업 구분, 프로필별 문서 작업, 작업별 필수 입력과 실패 시 원본 보존까지 소유한다. 의무의 내용은 배포 컨텍스트의 공개 진입점 결정에 있던 것과 같다.
- **Why**: ALPS 문서 작업 계약을 ALPS 작성 컨텍스트 안에서 읽을 수 있게 한다.
