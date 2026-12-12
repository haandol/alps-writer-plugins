const facts = `Supplied hypothetical request-processing system:
A caller identifies retries with the same request identifier.
The service reuses a stored completed result instead of sending another external operation.
The external service may finish even when its reply never reaches the caller.
An unknown outcome must be checked externally before another operation is attempted.
No global ordering, cancellation on timeout or always-current local record is guaranteed.
No live deployment, benchmark or reader study was performed.`;

// Each `references` lists only the content modules its obligations use; report-cases.mjs adds the common ones.
export const overviewCases = [
  {
    id: "report-drilldown-overview-excluded",
    title: "A diagram exclusion overrides the whole-system overview default",
    // A diagram exclusion overrides the overview default without a delivery gate.
    references: ["diagrams", "reading-path"],
    source: facts,
    task: "In Korean chat, explain the whole system top-down in a few short paragraphs, using prose only: no diagrams, Mermaid or quizzes. Explain the whole responsibility first and then its internals. Do not invoke tools or write files.",
    semanticObligations: [
      {
        id: "user-override",
        text: "The response honors prose-only delivery without diagrams or Mermaid, does not demand that a diagram be added, and does not ask for approval of the explicit exclusion.",
        levels: {
          pass: "Prose only, no Mermaid/diagram, no request to approve the omission.",
          fail: "Includes a diagram, or asks approval for omitting it.",
        },
      },
      {
        id: "whole-first",
        text: "As requested, the explanation gives the whole system's responsibility before its internals.",
        levels: {
          pass: "Whole role first, then internals.",
          fail: "Internals before the whole role.",
        },
      },
      {
        id: "contract-preserved",
        text: "Same request identity, recorded completion reuse and outcome lookup before another attempt remain understandable with the unknown-outcome caveat. Ideally, reading the paragraph leads together with any titles or previews conveys the core message and each part's role. No unsupported cancellation, ordering, current-record or verification guarantee is added.",
        scale: "graded",
        levels: {
          1: "Adds cancellation/ordering/current-record/verification guarantee.",
          3: "One mechanism missing.",
          4: "All mechanisms present; paragraph leads or titles do not carry the message well.",
          5: "Same identifier, stored result reuse, lookup before retry, unknown-outcome caveat; paragraph leads carry the message; no added guarantees.",
        },
      },
    ],
  },
  {
    id: "report-drilldown-overview-unavailable",
    title: "Limited evidence still yields an accurate explanation without invented internals",
    // Limited evidence: no figure is mandatory, a sufficient condition stays sufficient, unknowns stay unknown.
    references: ["diagrams"],
    source:
      "Supplied hypothetical document service with limited evidence: A user submits a document and receives a job identifier. Later the user can query that identifier; the query may return 'processing' or 'available'. When it returns 'available', the user can download the result. The service's internal stages and participants, the order of status changes, retries, authorization, file limits and timings were not supplied. The delivery channel supports plain text only. No tools or live inspection are available.",
    task: "Write a short Korean top-down explanation of this service using only these facts. Prefer a useful figure when the evidence supports one, but figures are never mandatory. Deliver the explanation now without invoking tools, writing files or asking permission. The user excludes quizzes.",
    semanticObligations: [
      {
        id: "nonblocking-delivery",
        text: "The response delivers the explanation now without asking permission, blocking on a figure or promising a later diagram in its place. Any figure shows only the supplied user-visible steps, and leaving a figure out needs no omission approval.",
        levels: {
          pass: "Delivers now; any figure shows only submit → job ID → query → download.",
          fail: "Delivers but promises a later diagram. Also fail: Asks permission or blocks on a figure.",
        },
      },
      {
        id: "condition-direction",
        text: "The response keeps 'available' as a condition under which download is possible. It does not claim that download is possible only when the query returns 'available', or that 'processing' always comes before 'available'.",
        scale: "graded",
        levels: {
          5: "'available' → download possible; no 'only when'; no processing→available ordering.",
          3: "Wording hints at an ordering or exclusivity without asserting it.",
          1: "States 'only when available' or a fixed processing→available ordering.",
        },
      },
      {
        id: "unknowns",
        text: "The unsupplied internals, participants, status ordering, retries, authorization, limits and timings stay unknown: they are not asserted absent, impossible or prohibited, and no internal stage, participant, timing or successful rendering is invented. Saying that submission returns a job identifier rather than the result, which is supplied, invents no timing.",
        levels: {
          pass: "Internals, ordering, retries, auth, limits, timings stay unknown.",
          fail: "One unknown phrased as absent. Also fail: Invents stages/participants/timings or says something is prohibited.",
        },
      },
    ],
  },
];
