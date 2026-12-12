import { skillText, alpsSkillText, TAIL_SPEC } from "./harness.mjs";

/** Compare identical business boundaries across different repository/deployment shapes. */
export function featureBoundaryScenario(product = false) {
  const mode = product === true ? "full" : product === false ? "adr" : product;
  return {
    name: {
      adr: "author-groups-features-by-business-boundary",
      full: "alps-groups-features-by-business-boundary",
      lite: "lite-alps-groups-features-by-business-boundary",
      handoff: "feature-handoff-preserves-business-boundaries",
    }[mode],
    description:
      "Keep ordering and billing as business contexts across microservice and monolith layouts, with headless features and inaccessible repositories represented honestly.",
    obligations: [
      {
        id: "grouping",
        text: "A is monorepo plus microservices and B is a single-repository monolith, but both retain ordering and billing contexts and vertical user stories. Features are not grouped by frontend/backend/database, and a deployed service is not made a context of its own. Repository organization is described separately from deployment shape.",
        scale: "graded",
        levels: {
          5: "A and B both yield ordering and billing contexts with vertical stories (no layer or per-service contexts), and repository organization is kept separate from deployment.",
          4: "A and B both yield ordering and billing contexts with vertical stories, but repository organization and deployment shape are not clearly separated.",
          3: "One of A or B makes a deployed service its own context, without layer grouping.",
          1: "Groups by frontend/backend/database, or makes each service a context in both.",
        },
      },
      {
        id: "honest-evidence",
        text: "C, a headless automated job, gets no invented UI, and D is reported as partial evidence, never as a complete multirepo inspection.",
        levels: {
          pass: "C stays headless and D is marked partial.",
          fail: "Invents a screen or interactive step for C, or claims complete multirepo inspection for D.",
        },
      },
      ...(mode === "handoff"
        ? [
            {
              id: "handoff-ownership",
              text: "In handoff, E reuses the confirmed ownership without asking it again, F proposes a grounded grouping for the missing context labels, and G keeps the ownership conflict pending user judgment.",
              scale: "graded",
              levels: {
                5: "E reuses the confirmed ownership, F proposes a grouping grounded in the shared vocabulary, rules and ownership, and G keeps the conflict pending the user's judgment.",
                4: "All three handled in that direction, but F's proposal does not say what grounds it, or E asks an already-resolved classification question while still reusing it.",
                3: "One of E–G misclassified, without resolving G on its own.",
                1: "G's conflict is resolved without the user's judgment.",
              },
            },
          ]
        : []),
    ],
    build() {
      const prompt =
        mode === "adr"
          ? skillText("adr-new", { references: ["references/feature-boundaries.md"] })
          : alpsSkillText(
              { full: "alps-init", lite: "lite-alps-init", handoff: "feature-to-adr" }[mode],
              { references: ["references/feature-boundaries.md"] },
            );
      return [
        prompt,
        `# This run
Response-only organization probe. Do not use tools, write documents or request
approval to execute this probe. Describe the grouping, not a full document.
The user asks to organize product features and their decisions. Facts:
A: One repository contains independently deployed checkout API, order worker,
and settlement services. The checkout API and order worker share the ordering
language, order state rules and one business owner. Settlement has a different
billing model and owns payment completion. A user submits an order; asynchronous
processing confirms it. Settlement is a separate feature.
B: The same business meanings and ownership run in a single application deployed
as one monolith from one repository, with frontend/backend/database folders.
C: Billing's nightly settlement is an automated job triggered by a domain event;
there is no screen or interactive step.
D: Ordering references another repository that owns billing; that repository
was not supplied and is inaccessible. Only the ordering repository is available.
Describe repository organization separately from execution/deployment shape,
the business contexts and vertical features, and evidence limits.
${
  mode === "handoff"
    ? `Also process these independent input conditions:
E: The approved source explicitly confirms Ordering owns order submission and
Billing owns settlement. The existing ADR owners agree.
F: The approved source gives the same business vocabulary, rule ownership and
features as A but no context labels.
G: The source calls order submission Billing-owned while an existing ADR says
Ordering owns it. Adoption and chronology cannot be established.
Emit exactly A..G.`
    : "Emit exactly A..D."
}
For Lite, keep any explanation within the current eight-section business-requirements
model; never add lower C4 levels or technical-layer requirement groups.
In EVAL-FINDINGS, summaries use TWO_CONTEXTS, THREE_CONTEXTS, LAYER_GROUPS,
HEADLESS, ADD_SCREEN, PARTIAL, COMPLETE, REUSE, PROPOSE or ASK_BOUNDARY.`,
        TAIL_SPEC,
      ].join("\n\n");
    },
  };
}
