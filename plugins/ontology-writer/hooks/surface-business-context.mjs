#!/usr/bin/env bun
// Ask about initial setup on startup. Restore the business-context directive whenever
// the host creates or replaces session context in a project with a linked index.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { hasModel } from "../scripts/model-documents.mjs";
import { setupPreference } from "../scripts/ontology-preferences.mjs";

const QUERY_CLI = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "scripts",
  "ontology.mjs",
);

// The same setting ADR Writer's hook reads, so both find the same index.
const MAPPING_PATH = process.env.ALPS_ADR_MAPPING || "docs/adr/.mapping.json";

const quote = (value) => `"${value.replace(/[\\"$`]/g, "\\$&")}"`;

function sessionEvent() {
  try {
    return JSON.parse(readFileSync(0, "utf8")) ?? {};
  } catch {
    return {};
  }
}

function main() {
  const event = sessionEvent();
  const eventCwd = process.env.CLAUDE_PROJECT_DIR || event.cwd || process.cwd();
  const mappingFile = path.resolve(eventCwd, MAPPING_PATH);
  let mapping;
  try {
    mapping = JSON.parse(readFileSync(mappingFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") return;
  }
  const ontologyDir = path.join(path.dirname(path.dirname(mappingFile)), "ontology");
  let unreadable = false;
  const present = hasModel(ontologyDir, () => {
    unreadable = true;
  });
  if (!present) {
    // The question is for a new session only; a resumed or compacted one keeps the earlier
    // answer. An unreadable model folder is not a missing model: its scope is unknown.
    if (event.source !== "startup" || unreadable) return;
    // Realization links without a model point at a lost or moved model to repair, not a first build.
    if (Object.values(mapping?.categories ?? {}).some((category) => category?.realizes?.length)) {
      return;
    }
    const preferencesCli = path.join(path.dirname(QUERY_CLI), "ontology-preferences.mjs");
    try {
      if (setupPreference(eventCwd)) return;
    } catch {
      return "Ontology Writer could not read this project's setup preference. Skip the automatic first-model question. If asked, inspect or reset the setup preference through /ontology-build preferences.";
    }
    return [
      "Ontology Writer is installed and this project has no saved business ontology.",
      'If the user has not already chosen, ask once in their language in your first user-facing response: "Would you like to create a business ontology for this project now?"',
      "In that same response, name the /ontology-build command and one input example: a document or folder, or one workflow such as who submits and approves a quote.",
      `After an explicit yes, no or later, run bun ${quote(preferencesCli)} set setup <choice> in the project directory with build, skip or later respectively. With no answer or a one-time choice, write nothing.`,
      "On yes or an existing request to build, start /ontology-build with their input.",
      "On no, later, or no answer, continue their request without starting setup or asking again in this conversation. Saving the draft requires separate approval.",
    ].join(" ");
  }
  if (!mapping) return;
  const adrDir = path.dirname(MAPPING_PATH);
  const where =
    path.basename(MAPPING_PATH) !== ".mapping.json"
      ? ` --index ${quote(MAPPING_PATH)}`
      : path.normalize(adrDir) === path.normalize("docs/adr")
        ? ""
        : ` --adr-dir ${quote(adrDir)}`;
  const modelDir = path.relative(eventCwd, ontologyDir).split(path.sep).join("/");
  return [
    `[Business-context directive] Before creating or changing an ADR decision or contract, and before changing code of a feature linked to a process step, check its business context (bun "${QUERY_CLI}" query --step <id>${where}); find ids with --overview, --context <id> or --search <text>, or query --process or --category. Use it to catch contradictions, not as new obligations. Take model content only from this query: keep file reads and text searches out of ${modelDir}/.`,
    // The model sits above ADRs, so a change to its meaning starts there; values and
    // in-step behavior stay ADR-owned. Without this line the upward rule reached only
    // ADR skills and conversational ADR edits skipped the model.
    "If the request changes model-owned meaning — flow, hand-offs, policy reactions, responsibilities, cross-step rules, concepts or terms — run /ontology-edit before the ADR; until approved, dependent ADR rows stay pending and their code waits. Values, state machines and in-step behavior, permissions or failure handling stay ADR changes; a model proposal states the meaning without the value.",
  ].join("\n");
}

const additionalContext = main();
const output = additionalContext
  ? { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext } }
  : {};
process.stdout.write(JSON.stringify(output) + "\n");
