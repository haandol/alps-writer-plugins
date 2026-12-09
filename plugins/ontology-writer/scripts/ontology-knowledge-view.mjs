// The authored BC layer and the membership index the layered view reads.
// Internal rows come from the same scoped projection as the command-line query.
import path from "node:path";
import {
  CLASSES,
  RDFS,
  contextCollaborations,
  elementId,
  elementIri,
  processOfStep,
} from "./ontology-lib.mjs";
import { projectNavigation } from "./ontology-navigation.mjs";
import { ontologySearchUnit } from "./ontology-search.mjs";

/**
 * A link from the saved view to a recorded ADR file, relative to the folder the view is
 * saved in (`linkBase`, the working directory when unset), so the file names no local
 * absolute path. `linkBase: null` makes no link: the path stays visible as text.
 */
function adrHref(file, linkBase) {
  if (linkBase === null) return null;
  const relative = path.relative(path.resolve(linkBase ?? "."), path.resolve(file));
  if (!relative || path.isAbsolute(relative)) return null;
  return relative.split(path.sep).map(encodeURIComponent).join("/");
}

/** Build projections without adding business facts or treating shared work as one BC's property. */
export function knowledgeViewData({
  index,
  mapping,
  findings,
  includeRetired,
  lang,
  elements,
  displayErrors,
  changeSummary,
  flowOrders,
  stateLabels,
  linkBase,
}) {
  const known = new Set(elements.map((e) => e.k));
  const memberships = new Map();
  const contexts = index
    .ofType("BoundedContext")
    .filter((c) => known.has(elementId(c)))
    .map((iri) => {
      const id = elementId(iri);
      const projection = projectNavigation(index, {
        target: { kind: "context", id },
        includeRetired,
      });
      const members = projection.items
        .filter((r) => r.kind === "element" && known.has(r.id))
        .map((r) => r.id);
      for (const key of members) {
        if (!memberships.has(key)) memberships.set(key, []);
        memberships.get(key).push(id);
      }
      return {
        id,
        name: index.literal(iri, `${RDFS}label`)[0]?.value ?? id,
        definition: index.literal(iri, "definition")[0]?.value ?? null,
        coreLogic: index.literal(iri, "coreLogic")[0]?.value ?? null,
        complete: projection.knowledgeLayerComplete,
      };
    });
  const contextIds = new Set(contexts.map((c) => c.id));
  const sequence = new Map(
    flowOrders.map((flow) => [flow.id, new Map(flow.steps.map((key, i) => [key, i]))]),
  );
  const records = Object.fromEntries(
    elements.map((element) => {
      const iri = element.k.includes(":") ? element.k : elementIri(element.k);
      const explicit = index
        .out(iri, "inContext")
        .map(elementId)
        .filter((id) => contextIds.has(id));
      const owners =
        element.t === "BoundedContext"
          ? [element.k]
          : explicit.length
            ? explicit
            : (memberships.get(element.k) ?? []);
      const adrs = [];
      if (element.t === "Step") {
        for (const [category, entry] of Object.entries(mapping?.categories ?? {})) {
          if (!Array.isArray(entry?.realizes) || !entry.realizes.includes(element.k)) continue;
          const untrusted = findings.some(
            (f) =>
              f.level === "error" &&
              (f.category === category ||
                f.code === "ontology-index-unreadable" ||
                f.code === "ontology-link-shape"),
          );
          for (const a of Array.isArray(entry.adrs) ? entry.adrs : []) {
            if (typeof a?.path !== "string") continue;
            adrs.push({
              path: a.path,
              status: a.status ?? null,
              url: untrusted ? null : adrHref(a.path, linkBase),
            });
          }
        }
      }
      const process = element.t === "Step" ? processOfStep(index, iri) : null;
      const processKey = process ? elementId(process) : null;
      return [
        element.k,
        {
          ...element,
          contexts: owners,
          shared: !explicit.length && owners.length > 1,
          searchUnit: ontologySearchUnit(index, iri),
          adrs,
          ...(processKey
            ? { process: processKey, order: sequence.get(processKey)?.get(element.k) }
            : {}),
        },
      ];
    }),
  );
  return {
    types: CLASSES.map((c) => [c.key, lang === "ko" ? c.ko : c.key]),
    contexts,
    elements: records,
    collaborations: contextCollaborations(index)
      .map((pair) => pair.map(elementId))
      .filter((pair) => pair.every((id) => contextIds.has(id))),
    errors: displayErrors,
    changeSummary,
    stateLabels,
  };
}
