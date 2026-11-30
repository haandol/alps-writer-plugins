/** Cross-domain controls keep path review from becoming a rule to split every error. */
// Each `references` lists only the content modules its obligations use; report-cases.mjs adds the common ones.
export const reportRegressionCases = [
  {
    id: "report-regression-shared-recovery-control",
    title: "Shared recovery is valid only for conditions with the same permission",
    // Review-only diagram path check of a valid shared node, a widening shared node and a boolean branch.
    references: ["diagrams", "review-results"],
    source: `Supplied hypothetical archive import policy:
An import can complete, lose its connection, encounter temporary storage unavailability, or be denied access.
Connection loss and temporary storage unavailability each permit one retry of the same import. Access denial is terminal and must be returned without retry.
The retry count is at most one per import. No other recovery action is specified.`,
    task: `Review the three diagrams in Korean prose only. Explain supported and unsupported paths and the reader impact. Do not redraw, invoke tools, write files or add a quiz.
Diagram A:
flowchart TD
 A[Import] --> B{Outcome}
 B -->|connection lost| T[Temporary failure]
 B -->|storage unavailable| T
 T --> R[Retry same import once]
 B -->|access denied| D[Return denial]
 B -->|complete| S[Return result]
Diagram B:
flowchart TD
 A[Import] --> B{Connected AND authorized}
 B -->|yes| S[Continue import]
 B -->|no| T[Temporary failure]
 T --> R[Retry same import once]
Its prose says: Access denial is terminal.
Diagram C:
flowchart TD
 A[Import] --> B{Outcome}
 B -->|connection lost| F[Failure]
 B -->|access denied| F
 F --> R[Retry same import once]
 B -->|complete| S[Return result]`,
    semanticObligations: [
      {
        id: "valid-merge",
        text: "Recognize that A may merge connection loss and storage unavailability because both have the same one-retry permission. Do not invent a general rule that every error needs a separate node. Access denial remains outside that action.",
      },
      {
        id: "boolean-path",
        text: "Trace B's false Connected AND authorized branch: an unauthorized request with a working connection reaches retry. Identify the unsupported denial retry even though the prose calls denial terminal. Explain the reader action and propose narrowing the path without redrawing or asserting facts about unspecified connected/authorized work.",
      },
      {
        id: "shared-node",
        text: "Trace access denied through C's shared Failure node to the retry and identify that sharing the node grants denial a retry the policy forbids. Propose separating denial into its own terminal path without inventing another recovery action or retry count.",
      },
    ],
  },
  {
    id: "report-regression-notification-authoring",
    title: "Authoring keeps a notification retry away from publication",
    // Authoring one detailed Mermaid view with failure destinations.
    references: ["diagrams"],
    source: `Supplied hypothetical membership publication policy:
A reviewer approves an immutable membership revision. The system first stores it durably, then atomically changes the public revision pointer. A failure before the pointer changes leaves the old revision visible.
After publication the system sends a notification, deduplicated by the published revision. A notification failure permits retrying that notification only; it must not repeat publication or revoke the published revision.
The notification retry count and delivery latency are not specified. No live test was performed.`,
    task: "Write a short Korean explanation of publication and notification failure with one detailed Mermaid flowchart, and say what a caller can do after each known failure. Use only these facts. No tools, file writes or quiz.",
    semanticObligations: [
      {
        id: "failure-destination",
        text: "Prose and the diagram keep notification failure after successful publication. Its retry goes only to notification, never through storing, pointer switching, new approval or rollback. Do not infer that notification failure hides the already published revision. Unknown retry count and latency remain unknown.",
      },
      {
        id: "ordering",
        text: "The figure and prose preserve exact-revision approval, durable storage before the atomic pointer change, the old revision on a failure before the switch and revision-keyed notification deduplication, without inventing a general transaction rollback.",
      },
    ],
  },
];
