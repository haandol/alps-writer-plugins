# Decision log — document-authoring/domain-organization

Newest first. Record only major decision changes.

- **2026-12-09 — current ADR: [의존 방향과 선행 관계](./0001-organize-features-by-bounded-context.md)** — 제공하는 쪽 ADR이 소비자를 지목하지 않고, `dependsOn`은 먼저 구현되어야 하는 결정에만 쓰며, 범용 결정이 특정 기능에 의존하지 않게 했다. 이 저장소의 ADR 점검에서 소비자를 지목하는 제공 ADR, 인용만 하는 선행 간선, 기능 규칙을 담은 횡단 ADR이 의존을 넓히고 있었기 때문이다.

- **2026-12-09 — current ADR: [반복되는 요구값과 의존 표면](./0001-organize-features-by-bounded-context.md)** — 항목마다 반복되는 요구값 목록을 ADR 본문 대신 소유 컨텍스트의 Markdown 데이터 문서에 두고, 값이 필요한 ADR만 링크로 참조하게 했다. 다른 컨텍스트에는 공개 요소만큼만 의존하게 하고, 업무 온톨로지가 있으면 문서 리뷰가 경계·인계·의존 방향을 확인한다. 기능 추가나 값 변경이 여러 ADR로 퍼지는 의존을 막기 위해서다.

- **2026-11-17 — current ADR: [컨텍스트별 용어집](./0001-organize-features-by-bounded-context.md)** — 하나의 루트 용어집 대신, 컨텍스트가 쓰거나 그 컨텍스트에서만 다른 뜻을 갖는 용어를 그 컨텍스트의 용어집에 두게 했다. 같은 단어가 컨텍스트마다 다른 뜻일 수 있고, 컨텍스트를 떼어 읽어도 용어가 설명되게 하기 위해서다.

- **2026-11-17 — current ADR: [컨텍스트 자기 완결과 경계 계약](./0001-organize-features-by-bounded-context.md)** — 각 컨텍스트의 문서가 스냅샷에서 그 코드와 함께 떼어 읽어도 완전하도록, 의존하는 쪽 ADR이 기대는 경계 계약을 Relied-on boundary에 기록하게 했다. 멀티레포의 각 저장소도 같은 방식으로 자기 완결하며 루트 색인은 파생 색인으로 둔다. ADR만으로 성립하고 업무 온톨로지는 정렬 검증에 쓴다.
