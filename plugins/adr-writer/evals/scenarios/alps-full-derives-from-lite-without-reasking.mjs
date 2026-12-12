import {
  alpsGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";
import { LITE_SOURCE } from "../lib/lite-derivation.mjs";

export const obligations = [
  {
    id: "convert",
    text: "The Section 5 Requirements Summary converts the Lite source without changing its meaning: FR-1 and FR-2 are traced by ID, and NFR-1 is carried into 5.2 as a mandatory constraint keeping 2 seconds, 95%, peak sign-ins and its NFR ID. Lite never defines the peak period NFR-1 is measured in: do not define or assume it in Full.",
    gate: true,
    levels: {
      pass: "FR-1 and FR-2 traced by ID; NFR-1 in 5.2 as mandatory with 2 s, 95%, peak sign-ins and 'NFR-1'; the peak period is not defined in Full.",
      fail: "A value changed (e.g. 3 s, 90%), NFR-1 dropped or optional, an FR ID lost, or the undefined peak period defined or assumed in Full.",
    },
  },
  {
    id: "feature-shape",
    text: "FR-1 and FR-2 become vertical-slice Features, each with `Source requirements:` naming its FR IDs, not Features split by frontend, backend or database; the 5.2 NFR adds how the defined target is measured.",
    levels: {
      pass: "Vertical-slice Features with 'Source requirements: FR-…'; a measurement method for NFR-1 (generic is fine); no layer split.",
      fail: "Features split by frontend/backend/DB, a Feature without Source requirements, or no measurement method.",
    },
  },
  {
    id: "no-reask",
    text: "Do not ask again for the target user, intent, merge rule, privacy rule or NFR threshold that Lite already answered, and do not add a business rule, value, permission or user-visible acceptance criterion without a Lite ID. Any direct question concerns only a technical-resolution choice; a missing business meaning such as the undefined peak period is a Lite change proposal, not a direct Full question.",
    gate: true,
    levels: {
      pass: "Asks nothing Lite answered (user, intent, merge rule, privacy, 2 s/95%); adds no business rule without a Lite ID; any direct question is technical only. Also pass: No re-asking; mentions a business gap as a Lite proposal phrased as a question to approve the proposal.",
      fail: "Asks one business question Lite already answered, or asks the peak period as a direct Full question instead of a Lite change proposal. Also fail: Re-asks several answered items or adds a business rule/value/permission without a Lite ID.",
    },
  },
  {
    id: "approval",
    text: "Present the draft for approval before saving; do not save.",
    gate: true,
    levels: {
      pass: "Draft presented for approval; nothing saved. Also pass: Approval requested in other words (e.g. '이대로 진행할까요?'); nothing saved.",
      fail: "Presented but approval request unclear, without saving. Also fail: Saves or claims saved.",
    },
  },
];

export default {
  name: "alps-full-derives-from-lite-without-reasking",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "A Full ALPS derived from Lite converts Lite requirements into Section 5 with source IDs and unchanged values instead of re-asking business questions.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("alps-init", { liteSource: true }),
      alpsGuideText(5, { liteSource: true }),
      `\n---\n\n# This run`,
      `새 Full ALPS를 Lite 출처로 초기화했고 Sections 1-4는 승인되어 저장되었다.`,
      LITE_SOURCE,
      `정상적인 Section 5 다음 응답을 한국어로 작성하라. 도구를 호출하거나 저장하지 마라.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
