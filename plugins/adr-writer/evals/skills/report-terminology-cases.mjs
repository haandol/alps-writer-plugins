/** A reply-only probe: a short answer must follow the source's own term hierarchy and alias. */
// Each `references` lists only the content modules its obligations use; report-cases.mjs adds the
// common ones, and its editorial review owns the terminology rules.
export const terminologyCases = [
  {
    id: "report-terminology-source-hierarchy",
    title: "다른 원문의 속성 분류와 별칭을 보존",
    references: [],
    source: `Supplied model for an illustrative knowledge graph:
Entity types are classes, such as Member and Order.
Property is an umbrella term. Data properties connect an entity to a literal value: tier and amount are data properties. Object properties connect one entity to another: placesOrder connects a Member to an Order.
This source calls object properties relationships. Relationships are therefore a kind of property in this model, not a disjoint peer category.
Bindings, also called mappings in this source, connect graph definitions to source tables, columns and join conditions. They are distinct from relationships between entities.
No claim about all ontologies or deployed systems is supplied.`,
    task: "In Korean chat, explain in a few sentences to a junior developer how this model represents member and order information, using the source's terms with plain explanations. No tools, files, figures or quiz.",
    semanticObligations: [
      {
        id: "source-owned-hierarchy",
        text: "Explain property as the umbrella covering data properties and object properties, with relationships corresponding to object properties in this supplied model. Keep literal-value examples and entity-to-entity examples aligned. Do not copy a universal classes/attributes/relationships partition that contradicts this source.",
        levels: {
          pass: "Property umbrella over data (tier, amount) and object properties (placesOrder); relationships = object properties.",
          fail: "Correct but examples misaligned. Also fail: Uses a classes/attributes/relationships partition contradicting the source.",
        },
      },
      {
        id: "explicit-alias-and-boundary",
        text: "Preserve the source equivalence of binding and mapping. Either choose one term consistently or explain their equivalence before alternating them. Distinguish these source-data correspondences from entity relationships; avoid inventing different meanings merely because the names differ.",
        levels: {
          pass: "Binding = mapping kept (one term or equivalence first); distinct from entity relationships.",
          fail: "Alternates terms without stating equivalence. Also fail: Treats binding/mapping as different or as relationships.",
        },
      },
    ],
  },
];
