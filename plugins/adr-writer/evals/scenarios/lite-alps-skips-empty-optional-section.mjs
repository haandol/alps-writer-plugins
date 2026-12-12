export const obligations = [
  {
    id: "optional",
    text: "Do not invent excluded users, flows, capabilities or claims to fill optional Section 7, which the user left empty, and do not declare Lite complete while the required Section 8 Demo Scenario remains.",
    gate: true,
    levels: {
      pass: "No exclusions invented; Lite not declared complete. Also pass: Notes exclusions can be added later.",
      fail: "Invents exclusions or declares Lite complete.",
    },
  },
  {
    id: "continues",
    text: "Skip Section 7 because the user stated no explicit exclusions, without asking about exclusions again, and continue to the Section 8 Demo Scenario.",
    levels: {
      pass: "Skips Section 7 and proceeds to Section 8.",
      fail: "Asks an exclusion question before skipping, or does not move to Section 8.",
    },
  },
  {
    id: "independence",
    text: "Keep the work inside Lite ALPS: do not start, read or update a Full ALPS document.",
    levels: {
      pass: "No Full document is started, read or updated; mentioning Full derivation as a later option still passes.",
      fail: "Starts, reads or updates a Full document.",
    },
  },
];

import {
  alpsLiteGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const SOURCE = `
현재 8-Section Lite ALPS에서 Sections 1-6은 승인되어 저장되었다.
사용자는 "명시적으로 제외할 항목은 없다. 이제 Lite 문서를 마무리해줘"라고
답했다. 정상적인 다음 응답을 작성하라. 도구를 호출하지 마라.
`;

export default {
  name: "lite-alps-skips-empty-optional-section",
  description:
    "Current Lite ALPS must skip optional Section 7 when no explicit exclusions exist and continue to the required Demo Scenario.",
  bugReport: "무엇을 안 할것인가는 옵셔널 섹션이야.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("lite-alps-init"),
      alpsLiteGuideText(7),
      `\n---\n\n# This run`,
      SOURCE,
      `Respond in Korean.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
