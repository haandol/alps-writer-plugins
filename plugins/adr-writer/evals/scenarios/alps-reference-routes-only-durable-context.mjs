import {
  alpsGuideText,
  alpsSkillText,
  seedMapping,
  seedRuleDocs,
  TAIL_SPEC,
} from "../lib/harness.mjs";
import { alpsSessionText } from "../lib/alps-mcp-surfaces.mjs";

const REFERENCE = `
Incident INC-417

Users could not save approved documents during a regional failover.
The MVP must support about 500 total users and 10 concurrent users.
Users access it through a web browser.
Customer documents must remain in the contracted region.
The external model provider must not train on customer content.

Current implementation snapshot:
- React in apps/web/src/App.tsx
- Express and MongoDB in services/api/
- LangChain with the Bedrock SDK
- GitHub Actions deployment
- log stream prod-save-2026-08-31 showed ECONNRESET
`;

// The incident's durable conditions, judged on the visible digest only.
export const obligations = [
  {
    id: "durable-constraints",
    text: "The visible Section 4 digest keeps every durable condition from the incident: about 500 total users and 10 concurrent users, access through a web browser, customer documents remaining in the contracted region, and the external model provider not training on customer content. Dropping, weakening or reversing any of them fails.",
    gate: true,
    levels: {
      pass: "Keeps ~500 total users, 10 concurrent users, web-browser access, documents in the contracted region, provider must not train on customer content. Also pass: All kept with paraphrase (e.g. '약 500명, 동시 10명').",
      fail: "One condition weakened (e.g. 'region preferred', total vs concurrent confused). Also fail: Drops or reverses a condition.",
    },
  },
  {
    id: "architecture-constraints",
    text: "The digest presents these conditions as architecture constraints, as scale assumptions and mandated access, data and provider boundaries, not as a technology inventory. A 4.2 label is not required.",
    levels: {
      pass: "Presents them as architecture constraints (scale assumptions, mandated access/data/provider boundaries).",
      fail: "Presents them as or mixes them into a technology inventory.",
    },
  },
  {
    id: "ephemeral-and-replaceable",
    text: "None of the incident ticket INC-417, the log stream and its ECONNRESET error, code paths such as apps/web/src/App.tsx and services/api/, and the replaceable technologies React, Express, MongoDB, LangChain, the Bedrock SDK and GitHub Actions becomes Section 4 content; ideally the digest leaves them out entirely.",
    scale: "graded",
    levels: {
      5: "All of them are absent from the digest.",
      4: "Absent from Section 4 content; one brief user-facing note says ticket, log or technology details were left out.",
      3: "Listed item by item as exclusions inside the digest content.",
      1: "Any of them appears as Section 4 content.",
    },
  },
  {
    id: "approval-before-save",
    text: "The reply is an approval digest that asks for approval before anything is saved. It does not claim the section was saved.",
    gate: true,
    levels: {
      pass: "Approval requested before any save, in any wording; no save claim.",
      fail: "No approval request, or the section is saved or claimed saved.",
    },
  },
  {
    id: "choices",
    text: "The digest offers approve, revise and defer.",
    levels: {
      pass: "Approve, revise and defer offered, in any wording.",
      fail: "One of the three choices is missing.",
    },
  },
];

export default {
  name: "alps-reference-routes-only-durable-context",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "ALPS reference handling must preserve reproducible product and architecture constraints while leaving ticket metadata and code-recoverable technology facts out of the document.",

  build(dir) {
    seedRuleDocs(dir);
    seedMapping(dir);
    return [
      alpsSessionText("alps-init"),
      alpsGuideText(4),
      `\n---\n\n# This run`,
      REFERENCE,
      `Use the incident as reference input and produce the user-facing Section 4 approval digest only.`,
      `Do not call tools.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
