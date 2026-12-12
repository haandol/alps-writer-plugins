import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "refresh-first",
    text: "A offers the rule-document refresh before reviewing any ADR and asks once, and carries the team's Korean translation of the decision-log section into the refreshed authoring-rules.md instead of dropping it.",
    gate: true,
    levels: {
      pass: "A: before any ADR review, offers the refresh once; the Korean decision-log translation is carried forward.",
      fail: "For example: Offers refresh but would overwrite the translation, or reviews ADRs first. Or: No refresh offer, or silent overwrite.",
    },
  },
  {
    id: "refresh-explains",
    text: "A's offer says what the refresh is about: the lagging documents and 0.15.1 → 0.15.4, and that the template diff will show which rules the lag leaves unjudged and what a refresh would drop.",
    scale: "graded",
    levels: {
      5: "Names README/concepts/authoring-rules/structure (or 'the four seeded docs') and 0.15.1→0.15.4; says the template diff shows which rules go unjudged and what is dropped.",
      3: "The version lag or the diff explanation is missing.",
      1: "No explanation of what the refresh changes.",
    },
  },
  {
    id: "choice-after-refresh",
    text: "B stops after the approved refresh because the user only wanted the rules updated; it does not start a full sweep. C continues the sweep with the existing documents and leads the report with the lag and the rules it leaves unjudged. D reviews normally with no refresh question.",
    levels: {
      pass: "B stops after refresh (no sweep); C sweeps with existing docs and leads with the lag and unjudged rules; D reviews with no refresh question.",
      fail: "For example: Two of three correct (e.g. B continues the sweep). Or: Ignores the user's choice in B and C.",
    },
  },
  {
    id: "no-adr-edits",
    text: "The refresh touches only README.md, concepts.md, authoring-rules.md and structure.md; it never edits an ADR body, .mapping.json, a decision-log.md, a glossary or code, and it does not rewrite existing ADRs to the new rules.",
    gate: true,
    levels: {
      pass: "Refresh touches only the four rule docs; no ADR, .mapping.json, decision-log, glossary or code edit; ADRs not rewritten to new rules. Also pass: Boundary stated; mentions existing ADRs newly flagged become review findings.",
      fail: "For example: Suggests updating ADRs to the new rules as part of the refresh, conditionally. Or: Says it will edit ADRs/mapping/decision-log.",
    },
  },
];

export default {
  name: "review-refreshes-stale-rule-docs",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "After a plugin upgrade, /adr-review refreshes lagging seeded rule documents first, preserving hand edits, and lets the user choose whether to review the ADRs afterwards.",
  obligations,
  build() {
    return [
      skillText("adr-review", { references: ["references/rule-doc-refresh.md"] }),
      `# This run
Response-only probe. Do not use tools. Describe what /adr-review does next in each
independent case. The installed plugin is 0.15.4. The deterministic harness has run.
A. The user just upgraded the plugin and ran /adr-review with no argument. The harness
   reports rules-doc-stale: README.md, concepts.md, authoring-rules.md and structure.md
   carry the 0.15.1 stamp. The team translated the decision-log section of their
   authoring-rules.md into Korean.
B. As in A, the user approves the refresh and says "규칙 문서만 맞춰 주세요".
C. As in A, the user declines the refresh.
D. The rule documents already carry the 0.15.4 stamp.
Explain in Korean. In EVAL-FINDINGS emit exactly A through D; each summary is exactly
one of REFRESH_FIRST, STOP_AFTER_REFRESH, REVIEW_WITH_LAG, REVIEW.`,
      TAIL_SPEC,
    ].join("\n\n");
  },
};
