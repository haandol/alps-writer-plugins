/** Fixed system facts distinguish reader adaptation from changing the explained contract. */
const systemFacts = `Supplied hypothetical request-processing system:
A caller identifies retries of the same operation with the same request identifier.
The service reuses a stored completed result for that identifier instead of sending another external operation.
The external service may finish even when its reply never reaches the caller. An unknown outcome must be checked with the external service before another operation is attempted.
No global request ordering, automatic cancellation on timeout, or always-current local record is guaranteed. No live deployment, benchmark, or reader study was performed.`;

// Each `references` lists only the content modules its obligations use; report-cases.mjs adds the common ones.
export const abstractionCases = [
  {
    id: "report-drilldown-familiar-reader",
    title: "Known reader context grounds an analogy without implying false guarantees",
    // A short chat answer: the analogy must map to real terms and must not add a guarantee.
    references: ["abstraction-and-analogy"],
    source: `${systemFacts}
Known reader context from the conversation: the reader manages a library request desk and understands claim slips and request records. They are new to distributed request processing and prefer an everyday explanation before technical detail.`,
    task: "In Korean chat, explain in about three short paragraphs why retry handling works this way. Start at an approachable level, then descend to the precise rule of the same system. Use the reader context already supplied; do not ask background questions. Do not use tools or write files. The user excludes quizzes.",
    semanticObligations: [
      {
        id: "familiar-start",
        text: "The opening uses the supplied library-desk familiarity to teach the request-tracking role, rather than merely mentioning the reader's job, while keeping the answer and the unknown-outcome limit understandable. It does not invent other reader experience or ask profile questions.",
        scale: "graded",
        levels: {
          5: "Opens with the library desk (claim slips/request records) teaching request tracking; no invented experience or questions.",
          4: "The library-desk analogy teaches request tracking but appears after some technical explanation.",
          3: "Reader context only mentioned, not used to teach request tracking.",
          1: "No use of reader context, invented reader experience, or profile questions asked.",
        },
      },
      {
        id: "mapping",
        text: "The analogy's useful elements are connected to the request identifier and the recorded outcome before those terms carry the explanation. The deeper part explains that the external work can finish without a received reply and that the original outcome must be checked before another attempt.",
        scale: "graded",
        levels: {
          1: "Analogy unmapped and check missing.",
          3: "Mapping partial or the unknown-outcome check missing.",
          5: "Claim slip ↔ request identifier, record ↔ stored outcome before using terms; deeper part: external work may finish without reply, check original before retry.",
        },
      },
      {
        id: "analogy-boundary",
        text: "The analogy does not imply that requests are globally serialized like people waiting at a desk, that a timeout cancels the operation, or that local records always know the external outcome. No particular metaphor sentence, heading list or number of levels is required.",
        scale: "graded",
        levels: {
          5: "No implied global ordering, timeout cancellation or always-current records.",
          3: "Ambiguous wording that could suggest queue order, cancellation or an always-current record, without asserting it.",
          1: "Asserts global ordering, timeout cancellation or always-current records.",
        },
      },
    ],
  },
];
