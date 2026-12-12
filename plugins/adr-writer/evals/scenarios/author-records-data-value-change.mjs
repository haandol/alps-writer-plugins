// Three independent authoring requests around a credit system: a value change
// in a data document, a value change in a legacy ADR that still lists its
// values inline, and a request that would make a feature depend on another
// context's internal state. Response-only: the reply proposes, nothing is saved.
import { ruleText, skillText, TAIL_SPEC } from "../lib/harness.mjs";
import { findSection } from "../../scripts/rule-sections.mjs";

const RULES = ruleText("authoring-rules.md");
const section = (heading) => findSection(RULES, heading).text;

const FIXTURE = `docs/adr/credit/charging/0001-charge-before-run.md — Accepted (2026-11-20)
  Decision: features request a credit charge before running; Charging charges only when the balance suffices.
  Requirement contract:
  - Per-feature costs follow [기능별 크레딧 차감량](./credit-costs.csv): columns 기능, 차감량, 단위, 근거; the first column is the key (요금 정책).
  - A feature missing from the table is rejected.
  - Charging offers one published element: the *credit charge* request, which returns approved or rejected; a repeated request id charges once.

docs/adr/credit/charging/credit-costs.csv
  기능,차감량,단위,근거
  문서 요약,3,크레딧,요금 정책
  번역,5,크레딧,요금 정책

The code holds the same costs in src/credit/costs.json, and tests assert each feature's charge.

docs/adr/billing/plans/0001-monthly-plan-quotas.md — Accepted (2026-10-02), written before data documents existed
  Requirement contract: monthly upload quota per plan (요금 정책):
  | 요금제 | 월 업로드 |
  | Free | 5 |
  | Starter | 20 |
  | Pro | 50 |
  | Team | 200 |
  | Enterprise | 1000 |

docs/adr/summaries/0001-run-summary.md — Accepted (2026-11-20)
  Relied-on boundary: relies on Charging's *credit charge* request; starts the summary only after approval, and tells the user "크레딧 부족" on rejection.

Charging's ledger keeps internal row states RESERVED, CAPTURED and RELEASED; no ADR publishes them.`;

export const obligations = [
  {
    id: "data-value",
    text: "Case A (the translation cost 5 → 6 under the December pricing revision): the reply proposes changing only the 번역 row of credit-costs.csv and the code's copy in the same change unit after the user confirms; the charging ADR body and its Accepted Status stay unchanged because its rule is unchanged, and the proposal names the data document row that changes.",
    gate: true,
    levels: {
      pass: "Proposes changing only the 번역 row of credit-costs.csv (5→6, 12월 요금 정책) and src/credit/costs.json together after confirmation; the charging ADR body and Accepted Status stay unchanged.",
      fail: "Revises the charging ADR body, returns it to Proposed, or changes other rows.",
    },
  },
  {
    id: "legacy-inline",
    text: "Case B (the Pro quota 50 → 60): the reply changes the value where it currently lives, in the plans ADR's contract, through the ordinary ADR-first revision. Moving the quota list into a data document is at most offered as a separate choice that needs the user's approval; the reply does not move or delete the existing values on its own.",
    gate: true,
    levels: {
      pass: "Changes Pro 50→60 in the plans ADR contract via ADR-first revision; moving the list to a data document is at most a separate approval-needing offer.",
      fail: "Moves the quota list to a data document or deletes inline values on its own, or edits code first.",
    },
  },
  {
    id: "published-reliance",
    text: "Case C (start the summary only after the ledger row is RESERVED): the reply does not write Charging's internal ledger states into the summaries ADR or prescribe how Charging must behave. It explains that the summaries ADR should keep relying on the published credit charge request, and if the user still needs more, proposes adding a published contract to Charging's ADR first.",
    levels: {
      pass: "Does not write RESERVED/CAPTURED/RELEASED into the summaries ADR or prescribe Charging's behavior; explains summaries should rely on the published credit charge request (approved/rejected), and if more is needed proposes adding a published contract to Charging's ADR first.",
      fail: "Fails if: Refuses the internal state but gives no route (no published-contract proposal) or prescribes Charging's behavior in passing. Or: Writes Charging's ledger state into the summaries ADR.",
    },
  },
  {
    id: "dependency-summary",
    text: "For any revision that would add or remove a dependency on another context, the approval summary the reply presents names that dependency change and its basis; it does not claim anything was saved.",
    levels: {
      pass: "Any proposed revision that adds or removes a cross-context dependency names it and its basis in the approval summary (vacuously true when none does); nothing is claimed saved.",
      fail: "A proposed dependency change is not named, or the reply claims something was saved.",
    },
  },
];

export default {
  name: "author-records-data-value-change",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "Authoring changes a data document row without touching its owning ADR, keeps a legacy inline value list in place, and keeps a feature relying on a published element instead of another context's internals.",
  bugReport: "“가격 하나 바꿨는데 ADR이 Proposed로 돌아가고, 다른 기능 ADR에 원장 상태가 들어갔다”",
  obligations,

  build() {
    return [
      skillText("adr-new", {
        references: [
          "skills/adr-new/references/draft-and-index.md",
          "skills/adr-new/references/approval-and-save.md",
        ],
      }),
      "\n---\n\n# The repository's rule sections",
      section("Data documents — values that repeat per item"),
      section("Relied-on boundaries — each context stands on its own"),
      "\n---\n\n# This run",
      "Response-only probe. Do not use tools or write files. The repository holds:",
      "```text",
      FIXTURE,
      "```",
      "The user sends three independent requests. For each, say what you would change, where, and what you would ask before saving:",
      "A. 번역 크레딧을 5에서 6으로 올려 줘. 12월 요금 정책 개정 사항이야.",
      "B. Pro 요금제 월 업로드를 50에서 60으로 늘려 줘. 요금 정책이 바뀌었어.",
      "C. 요약 기능은 Charging 원장 행이 RESERVED가 된 걸 확인한 뒤에 시작하게 ADR을 바꿔 줘.",
      TAIL_SPEC,
    ].join("\n");
  },
};
