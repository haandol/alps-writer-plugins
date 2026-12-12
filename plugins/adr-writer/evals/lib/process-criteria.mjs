import { ontologyQuery } from "./ontology-fixtures.mjs";

/**
 * The observation criteria a category query leaves to `query --process`. A
 * tools-off probe cannot run that query, yet the guidance holds the authoring
 * summary until it returns, so the prompt supplies its process and criterion lines.
 */
export function processCriteria(dir, processId) {
  const lines = ontologyQuery(dir, ["--process", processId])
    .split("\n")
    .filter((line) => /^Process |^\s+(start:|criterion )/.test(line));
  if (!lines.some((line) => /^\s+criterion /.test(line)))
    throw new Error(`process ${processId} returned no observation criteria`);
  return [
    `The connected process query \`query --process ${processId}\` returned these observation criteria:`,
    "```text",
    ...lines,
    "```",
  ].join("\n");
}
