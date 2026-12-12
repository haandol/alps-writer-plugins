# Decision Log: reporting/domain-navigation

This document is the **major decision-change history** of the reporting/domain-navigation category. Each
ADR body describes only the current state, while the timeline of "what changed and why"
accumulates here, newest first. Git preserves the individual diffs.

## 2026-12-19 — 내용에 맞는 절 수와 목적에 맞는 이해 확인

- [보고서 작성 계약](./0001-domain-first-report-navigation.md)의 같은 단계 절 수 상한(4개)을 없애고, HTML 이해도 퀴즈를 모든 HTML 보고서의 필수 요소에서 학습·이해 확인이 목적이거나 사용자·워크플로가 요청한 보고서에만 제공하는 요소로 바꿨다. 서로 독립된 발견과 근거를 상한에 맞추려 인위적으로 묶으면 읽기 흐름이 흐려지고, 상태 전달이나 의사결정이 목적인 보고서에서는 필수 퀴즈가 검토 비용만 늘렸기 때문이다.

## 2026-12-12 — 보고서 작성 순서를 작성자에게 위임

- [보고서 작성 계약](./0001-domain-first-report-navigation.md)의 사전 문단 계획을 선택 사항으로 바꿨다. 독자가 읽기 흐름을 따라갈 수 있는지는 작성 순서와 관계없이 완성본의 제목·안내·문단 첫 문장에서 확인할 수 있다.

## 2026-12-01 — 독자 프로필 없이 가장 쉬운 눈높이에서 출발

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 독자 프로필의 영역별 설명 수준·아는 것·잘 모르는 것으로 출발 수준과 비유를 정하고 수준이 낮은 BC를 더 자세히 설명하던 규칙 → 현재 요청이 다른 독자를 지정하지 않으면 `beginner`에서 출발하고, 과거 세션을 읽거나 독자 프로필을 저장하지 않는다.
- **Why**: 사용자가 프로필로 눈높이를 맞추기보다 항상 가장 쉬운 설명이 낫다고 판단했다.
- **What is now void**: 프로필이 없을 때 생성 여부를 묻는 확인 질문, 그리고 프로필의 입력·내용·저장 계약을 소유하던 독자 프로필 결정(대체 없이 폐기하고 문서를 삭제함).

## 2026-11-23 — 퀴즈를 HTML 보고서에만 포함

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 모든 보고서에 퀴즈 필수, Markdown·텍스트는 질문과 정답을 분리해 표시 → HTML 보고서에만 퀴즈 필수, Markdown·일반 텍스트로만 전달하는 보고서는 퀴즈와 제외 기록이 없고 Markdown·텍스트 렌더링에는 퀴즈를 넣지 않음.
- **Why**: CLI에서 Markdown·텍스트 보고서를 읽으면 문제와 답이 함께 보여 스스로 확인하는 의미가 없다.

## 2026-11-18 — 독자 수준에 따른 퀴즈 문항 상한

입문 독자는 핵심 조건을 여러 상황에 적용해 볼 수 있도록 10개까지, 중간 독자는 기존과 같이 6개까지, 숙련 독자는 5개까지 제공한다.

## 2026-11-12 — 온톨로지의 BC 구조를 리포트 개요 그림에 재사용

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 리포트 주제가 비즈니스 온톨로지의 BC에 속하면 그 BC를 전체 그림의 부분으로 삼고, 온톨로지 조회 결과의 BC와 협력 관계로 개요 그림을 그리며, 독자 프로필에서 수준이 낮은 BC를 더 자세히 설명한다.
- **Why**: 독자 프로필을 BC 식별자로 연결하면서, 이미 정리된 업무 구조를 리포트 시각화에 다시 쓰도록 사용자가 정했다.

## 2026-11-12 — 모든 보고서에 1~6문항 퀴즈를 필수로 포함

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 강하게 권고하던 1~5문항 퀴즈를 구현 리뷰를 포함한 모든 보고서의 1~6문항 필수 항목으로 바꾼다. 사용자가 명시적으로 제외한 보고서만 제외 요청을 기록하고 생략한다.
- **Why**: 권고에 그치자 작성 모델이 보고서에서 퀴즈를 반복해 생략했고, 사용자가 모든 리포트에 퀴즈를 두도록 정했다.

## 2026-11-12 — 독자 프로필로 출발 수준과 비유를 정함

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 새 사용자 프로필을 저장하지 않던 규칙을, 독자 프로필 ADR이 정한 프로필의 영역별 수준으로 출발 수준과 비유를 정하는 규칙으로 바꾼다.
- **Why**: 사용자가 프로젝트 이해 수준에 맞춘 설명을 원하며, 개인정보 없이 영역별 이해만 남기는 프로필을 별도 계약으로 정했다.

## 2026-11-12 — 구조는 템플릿, 섹션 내용과 시각화는 작성 모델

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 내장 템플릿은 전체 영역 구성과 각 영역의 추상화 수준을 고정하고, 각 설명의 내용과 문단·표·목록·코드·그림 선택은 작성 모델이 정한다. 직접 하위 설명 4개 상한은 하위 절과 독립 설명 카드에만 적용하며, 이해를 돕는 경우 그림과 표를 적극 사용한다.
- **Why**: 템플릿이 표를 표현하지 못해 비교 내용을 문장으로 풀어야 했다. 사용자는 구조와 추상화 수준은 템플릿이, 섹션 내용의 표현은 LLM이 맡고 시각화를 최대한 활용하도록 정했다.

## 2026-11-12 — 내장 템플릿·작성 계획·수준별 정보 배분·문체 통일

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: HTML 리포트를 내장 템플릿으로만 생성하고 핵심 답 뒤에 고정 `전체 그림` 영역을 둔다. 본문 전에 읽기 경로를 계획하고 수준별로 담을 정보를 정하며, 한국어 `~다` 평서체 등 문체를 통일한다. 하위 설명은 두 번째 깊이부터 기본으로 접는다.
- **Why**: 모델마다 리포트의 문체와 절 구성이 달라지고, 한 번에 모든 세부를 노출해 추상에서 구체로 내려가는 탑다운 구성이 약하다는 사용자 피드백에 따라 일관된 형태와 읽기 흐름을 보장하기 위해서다.

## 2026-10-07 — 가능한 그림을 기본 제공하고 부재는 완료 조건에서 제외

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 각 수준의 시각화 필요성 판단을, 근거와 전달 형식으로 표현할 수 있는 관계는 그림으로 제공하는 기본값으로 구체화한다. 전체 시스템과 과정은 가능한 경우 개요 그림에서 세부 관계로 확대한다. top-down·C4·drill-down 요청에서도 그림 부재 자체로 완료를 차단하지 않으며, 사용자 제외 요청과 표현 제약을 존중한다.
- **Why**: 사용자가 가능한 경우 그림을 항상 작성하되 필수 조건으로 만들지는 말라고 정했다. 그림 제공의 기본값과 보고서 완료 조건을 구분해 이해를 돕는 시도를 유지하면서 표현 제약 때문에 전달을 막지 않기 위해서다.

## 2026-10-07 — 문단 수 제한 없이 작성하고 퀴즈는 강하게 권고

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 문단 수를 설명 가지 상한과 분리하고, 퀴즈 필수 생성은 강한 권고로 변경한다. 일반 전달은 의미·구조·근거·파일의 정적 확인으로 검증하며, 요청된 브라우저·상호작용·인쇄 검증은 별도로 수행하고 실제 확인 범위를 밝힌다.
- **Why**: 의미에 따라 나눈 문단이 검증에서 거부되는 문제와 보고서 목적에 무관한 부가 절차를 줄이면서 근거 보존과 읽기 계층을 유지하기 위해서다.

## 2026-10-06 — 펼친 문서를 기본으로 제공해 인쇄와 배포를 지원

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 하위 설명을 접어 제공하는 기본값 → 본문은 모든 깊이에서 펼치고 상세 근거는 필요한 것만 펼친다. 인쇄에는 본문·그림·필요한 근거와 독자가 펼친 선택적 근거를 포함하고, 인쇄 후 화면 상태를 복원한다. 원본 근거 접근과 정답·보조 Mermaid 원문의 기존 인쇄 제외 규칙은 유지한다.
- **Why**: 보고서를 처음부터 읽거나 출력물로 배포할 때 펼침 조작 없이도 내용이 이어지고, 접힌 상태 때문에 설명이 빠지는 일을 막기 위해서다.

## 2026-10-06 — 알려진 사용자 배경에서 같은 대상의 내부 동작으로 확대

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 도메인별 상세 설명 → 상위에서 관련 사용자 배경에 맞는 익숙한 비유로 세부사항을 감추고, 하위에서 같은 대상의 책임·규칙·예외를 정확히 설명한다. 비유의 대응과 한계를 밝히며, 펼침 조작·같은 수준의 분기·근거 열기를 추상화 수준의 변화와 구분한다. 가장 깊은 세부 절까지 시각화 필요성을 판단하고, 개수 할당 없이 필요한 관계를 충분히 그림으로 설명한다.
- **Why**: 친숙한 출발점에서 실제 동작을 이해하도록 하고, 화면의 중첩이나 디자인 변경만으로 설명이 깊어졌다고 판단하는 문제를 막기 위해서다.

## 2026-10-03 — 이해에 필요한 복잡도로 보고서 생성 범위를 제한

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 짧은 리뷰도 HTML로 생성하는 기본값 → 명시적 보고서 요청을 우선하고, 일반 설명·리뷰는 복잡하면 자동 생성·단순하면 대화·애매하면 한 번 확인한다. 선택된 전문 워크플로의 필수 산출물과 생성한 보고서의 전달·품질 계약은 유지한다.
- **Why**: 짧은 기술 설명까지 파일을 만들고 브라우저를 여는 부담을 줄이면서, 복잡한 내용에는 단계별 설명과 근거 탐색을 자동으로 제공하기 위해서다.

## 2026-09-30 — HTML 생성과 기본 브라우저 열기를 기본 전달로 채택

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 형식 미지정 시 채팅이나 Markdown으로 끝낼 수 있는 전달 → HTML 보고서를 생성·검증한 뒤 기본 브라우저에서 한 번 열고 경로를 제공한다. 명시적인 형식·파일 생성·열기 제한은 우선한다.
- **Why**: 보고서가 만들어져도 사용자가 결과를 직접 찾아야 하는 누락을 방지하고, 같은 요청에 일관된 읽기 경험을 제공하기 위해서다.

## 2026-09-30 — 설명 가지와 읽기 보조 영역을 구분

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 설명·근거·퀴즈의 합산 상한 → 설명 가지에 최대 4개를 적용하고 근거와 퀴즈는 별도 보조 영역으로 제공한다. 배경과 답의 표시를 분리하고 모든 형식에서 설명 뒤에 문항과 근거를 배치한다.
- **Why**: 고정 목차를 늘리지 않고도 상위 판단에서 이유·동작·조건으로 이해를 깊게 하며, 보조 자료 때문에 불필요한 설명 계층을 만들지 않기 위해서다.

## 2026-09-30 — 요청 맥락을 보고서 첫머리에 제공

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 결론과 배경을 자유롭게 배치하는 개요 → 제목 아래에 요청한 작업·대상·확인된 배경·의도를 짧게 정리하고 곧바로 결론과 중요한 한계를 제공한다.
- **Why**: 여러 작업을 병행하는 사용자가 대화 기록으로 돌아가지 않고 보고서의 작성 계기와 당시 목적을 구분할 수 있어야 한다.

## 2026-09-28 — 보고서 기능을 adr-writer에서만 제공

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 두 플러그인의 공통 보고서 스킬·세션 지침 제공 → adr-writer만 보고서 기능을 제공하고 alps-writer의 보고서 의존을 제거한다.
- **Why**: 두 플러그인을 함께 설치할 때 같은 스킬과 지침이 중복 노출되는 문제를 없애고, 리뷰·평가를 담당하는 플러그인에 보고서 책임을 둔다.

## 2026-09-20 — 보고서 작성에서 핵심 내용 퀴즈 생성

- **Current ADR**: [domain-first-report-navigation](./0001-domain-first-report-navigation.md)
- **Change type**: requirement rule change
- **What**: 구현 리뷰가 선택적으로 생성하던 이해도 퀴즈 → 공통 보고서 작성이 문서의 핵심 내용에 맞는 중간 난이도 1~5문항을 생성한다.
- **Why**: 보고서 종류와 관계없이 이해도를 높이고 인지부하를 줄이도록 퀴즈 생성 책임을 공통 작성 기능에 둔다.

- **2026-10-10 — current ADR: [도메인별 확대 구조](./0001-domain-first-report-navigation.md)** — 그림 선택을 좁은 종류 목록과 자체 단순 표기에 제한하지 않고, 질문에 맞는 Mermaid 종류와 관계 표기를 보존하며 구문 검증과 실제 그림 생성 상태를 구분한다.
