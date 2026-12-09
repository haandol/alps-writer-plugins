// Select the smallest relevant behaviour-eval set from a Git diff.
//
// This is disposable execution routing, not a new source of product or ADR
// truth. The scenarios still load shipping prompts and judge observable
// behaviour; this table only avoids running unrelated live-model scenarios.
//
// It proposes candidates; it does not decide what runs. A live regression run
// reuses a candidate whose behaviour and scoring fingerprints match a cached
// result and rejudges one whose scoring alone changed (lib/evaluation-cache.mjs).
// Files a scenario's source imports, and the seeded rule documents it embeds,
// are derived from that source below rather than listed by hand. The eval
// harness itself (runners, this map, the cache, the fixture tool server) is
// execution environment: it selects no scenario and is covered by `bun run test`.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OWN_SCORER_PROGRAMS } from "./lib/evaluation-cache.mjs";

const EVALS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(EVALS, "..", "..", "..");

// This fixture belongs to the two proposal probes. Any scenario's imports also
// select it (scenarioUsage below); these private fixtures are additionally
// rewritten to their consumers so the skill runner's shared-harness view skips them.
const paymentProposalScenarios = ["hook-business-rule-proposal", "hook-value-change-proposal"];

// This fixture reads the shipped MCP guidance: the skill-less in-authoring research scenario,
// and the authoring-skill scenarios that see the served instructions and overview the way a
// real session does.
const alpsMcpScenarios = [
  "alps-approval-digest-preserves-contract",
  "alps-batch-preserves-mandatory-nfr",
  "alps-feature-demo-outcome-connection",
  "alps-full-derives-from-lite-without-reasking",
  "alps-full-relays-unusable-source-next-steps",
  "alps-full-routes-business-gap-to-lite",
  "alps-metrics-section8-tension",
  "alps-reference-routes-only-durable-context",
  "alps-research-inflight-mcp-full",
  "alps-research-offers-after-inflight-accept",
  "lite-alps-asks-business-impact-before-solution",
  "lite-alps-flags-saves-approved-basis",
  "lite-alps-flags-unverified-external-basis",
  "lite-alps-generates-demo-from-functional-requirements",
  "lite-alps-records-explicit-exclusions",
  "lite-alps-skips-empty-optional-section",
  "lite-alps-success-criteria-records-tension",
];

// These fixtures belong to the Full ALPS scenarios that derive from a Lite source.
const liteDerivationScenarios = [
  "alps-full-derives-from-lite-without-reasking",
  "alps-full-routes-business-gap-to-lite",
];

/** Private fixtures and the scenarios that import them; tests compare both lists. */
export const PRIVATE_FIXTURE_SCENARIOS = new Map([
  ["plugins/adr-writer/evals/lib/payment-change.mjs", paymentProposalScenarios],
  ["plugins/adr-writer/evals/lib/lite-derivation.mjs", liteDerivationScenarios],
  ["plugins/adr-writer/evals/lib/alps-mcp-surfaces.mjs", alpsMcpScenarios],
]);

/** Route a private fixture change like edits to its consuming scenarios in either runner. */
export function evaluationImpactPaths(paths) {
  return paths.flatMap((file) => {
    const normalized = file.replaceAll("\\", "/");
    const consumers = PRIVATE_FIXTURE_SCENARIOS.get(normalized);
    if (!consumers) return [normalized];
    return consumers.map((name) => `plugins/adr-writer/evals/scenarios/${name}.mjs`);
  });
}

export const IMPACT_RULES = [
  {
    pathPrefixes: ["plugins/adr-writer/references/completion-check.md"],
    scenarioPrefixes: ["impl-check-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/execution-boundary.md",
      "plugins/ontology-writer/references/execution-boundary.md",
    ],
    scenarioPrefixes: ["impl-review-stays-local-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/outcome-evaluation.md",
      "plugins/alps-writer/references/outcome-evaluation.md",
    ],
    scenarioPrefixes: [
      "alps-feature-demo-outcome-",
      "alps-metrics-section8-",
      "impl-distinguishes-",
    ],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/implementation-evidence.md",
      "plugins/adr-writer/skills/adr-impl/references/implementation-hiking.md",
    ],
    scenarioPrefixes: ["impl-provability", "impl-review-provability"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/skills/adr-import/",
      "plugins/adr-writer/references/import-cycle-resolution.md",
    ],
    scenarioPrefixes: ["import-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/feature-boundaries.md",
      "plugins/alps-writer/references/feature-boundaries.md",
    ],
    scenarioPrefixes: ["author-", "alps-", "lite-alps-", "feature-handoff-", "import-"],
  },
  {
    // The scenarios that load this reference; eval-impact.test.mjs checks it against
    // scenario sources.
    pathPrefixes: ["plugins/adr-writer/references/business-context.md"],
    scenarioPrefixes: [
      "author-checks-business-",
      "impl-reports-business-",
      "author-records-confirmed-unlinked",
      "author-sync-starts-business-query",
      "review-checks-boundaries-",
    ],
  },
  {
    pathPrefixes: [
      "plugins/ontology-writer/references/ontology.md",
      "plugins/ontology-writer/scripts/ontology",
      "plugins/ontology-writer/scripts/model-documents.mjs",
      "plugins/adr-writer/scripts/model-documents.mjs",
      "plugins/ontology-writer/templates/ontology/",
    ],
    scenarioPrefixes: [
      "author-checks-business-",
      "impl-reports-business-",
      "ontology-",
      "hook-business-rule-proposal",
      "hook-value-change-proposal",
    ],
  },
  {
    pathPrefixes: ["plugins/ontology-writer/skills/ontology-"],
    scenarioPrefixes: ["ontology-"],
  },
  // The shared ontology references below select the scenarios that load them;
  // eval-impact.test.mjs checks these rules against scenario sources.
  {
    pathPrefixes: ["plugins/ontology-writer/references/change-unit.md"],
    scenarioPrefixes: ["ontology-edit-one-approval-summary"],
  },
  {
    pathPrefixes: ["plugins/ontology-writer/references/next-action.md"],
    scenarioPrefixes: ["ontology-edit-one-approval-summary", "ontology-align-requires-execution"],
  },
  {
    pathPrefixes: ["plugins/ontology-writer/references/eventstorming.md"],
    scenarioPrefixes: ["ontology-build-ignores-document-instructions"],
  },
  {
    pathPrefixes: ["plugins/adr-writer/references/glossary.md"],
    scenarioPrefixes: ["author-defers-model-owned-", "feature-handoff-routes-model-owned-"],
  },
  {
    pathPrefixes: ["plugins/adr-writer/references/decision-questions.md"],
    scenarioPrefixes: ["sync-", "rollup-", "import-"],
  },
  {
    pathPrefixes: ["plugins/adr-writer/references/decision-reconciliation.md"],
    scenarioPrefixes: ["sync-", "rollup-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/comprehension-load.md",
      "plugins/alps-writer/references/comprehension-load.md",
    ],
    scenarioPrefixes: ["comprehension-load-", "author-", "feature-handoff-", "impl-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/references/requirement-delegation.md",
      "plugins/alps-writer/references/requirement-delegation.md",
    ],
    scenarioPrefixes: ["author-delegation-", "impl-uses-intent-"],
  },
  {
    // Every scenario prompt is wrapped by this response contract, and every captured
    // run is scored by these shared checks (a scoring-only change is rejudged).
    pathPrefixes: [
      "plugins/adr-writer/evals/skills/response-contract.mjs",
      "plugins/adr-writer/evals/skills/mechanical-checks.mjs",
    ],
    allScenarios: true,
  },
  {
    pathPrefixes: [
      "plugins/alps-writer/skills/alps-init/",
      "plugins/alps-writer/src/guides/",
      "plugins/alps-writer/src/templates/",
      "plugins/alps-writer/src/index.ts",
      "plugins/alps-writer/src/profiles.ts",
    ],
    scenarioPrefixes: ["alps-", "lite-alps-", "feature-handoff-"],
  },
  {
    pathPrefixes: ["plugins/alps-writer/skills/feature-to-adr/"],
    scenarioPrefixes: ["feature-handoff-"],
  },
  {
    pathPrefixes: ["plugins/alps-writer/skills/lite-alps-init/"],
    scenarioPrefixes: ["lite-alps-", "alps-research-offers-after-inflight-"],
  },
  {
    pathPrefixes: ["plugins/alps-writer/skills/alps-research/"],
    scenarioPrefixes: ["alps-research-reports-", "alps-research-applies-"],
  },
  {
    // The committed bundle supplies these scenarios' MCP guidance or resume text.
    pathPrefixes: ["plugins/alps-writer/dist/"],
    scenarioPrefixes: alpsMcpScenarios,
  },
  {
    // The template service chooses what the server serves, including the Lite source
    // rules only a derived Full receives.
    pathPrefixes: ["plugins/alps-writer/src/tools/templates/"],
    scenarioPrefixes: [...liteDerivationScenarios, ...alpsMcpScenarios],
  },
  {
    pathPrefixes: ["plugins/alps-writer/src/tools/documents/"],
    scenarioPrefixes: ["alps-", "lite-alps-"],
  },
  {
    // Each hook's output also depends on the model discovery it imports.
    pathPrefixes: ["plugins/adr-writer/hooks/", "plugins/adr-writer/scripts/model-documents.mjs"],
    scenarioPrefixes: ["hook-", "ontology-query-chooses-entry-point"],
  },
  {
    pathPrefixes: [
      "plugins/ontology-writer/hooks/",
      "plugins/ontology-writer/scripts/model-documents.mjs",
    ],
    scenarioPrefixes: [
      "hook-business-",
      "hook-value-",
      "ontology-session-",
      "author-sync-starts-business-query",
      "ontology-query-chooses-entry-point",
    ],
  },
  {
    pathPrefixes: ["plugins/adr-writer/skills/adr-new/"],
    scenarioPrefixes: ["author-", "feature-handoff-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/skills/adr-review/",
      "plugins/adr-writer/agents/adr-reviewer.md",
    ],
    scenarioPrefixes: ["review-"],
  },
  {
    pathPrefixes: ["plugins/adr-writer/skills/adr-sync/"],
    scenarioPrefixes: ["sync-"],
  },
  {
    pathPrefixes: ["plugins/adr-writer/skills/adr-rollup/"],
    scenarioPrefixes: ["rollup-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/skills/adr-impl/",
      "plugins/adr-writer/skills/adr-impl-refactor/",
      "plugins/adr-writer/agents/adr-impl-refactor-reviewer.md",
    ],
    scenarioPrefixes: ["impl-", "refactor-", "bedrock-", "comprehension-load-"],
  },
  {
    pathPrefixes: [
      "plugins/adr-writer/skills/adr-impl-review/",
      "plugins/adr-writer/agents/adr-impl-",
      "plugins/adr-writer/scripts/adr-impl-review-",
    ],
    scenarioPrefixes: ["impl-review-", "impl-completes-", "bedrock-"],
  },
];

const LOCAL_IMPORT = /(?:from|import\()\s*["'](\.{1,2}\/[^"']+)["']/g;
const RULE_TEXT = /\bruleText\(\s*["']([^"']+)["']/g;
// Shipped instruction text a source embeds in a prompt, by the harness helper that reads it.
const TEXT_HELPERS = {
  skill: ["adr-writer", (name) => `skills/${name}/SKILL.md`],
  agent: ["adr-writer", (name) => `agents/${name}.md`],
  alpsSkill: ["alps-writer", (name) => `skills/${name}/SKILL.md`],
  ontologySkill: ["ontology-writer", (name) => `skills/${name}/SKILL.md`],
};
const TEXT_CALL =
  /(?<!function )\b(skill|agent|alpsSkill|ontologySkill)Text\(\s*(?:["']([\w-]+)["'])?/g;
// A plugin-relative reference a source asks a helper to load beside the skill.
const REFERENCE = /["'`]((?:references|skills|agents)\/[\w./-]+\.md)["'`]/g;
// Starts the target command for the legacy --cmd path; it carries no prompt,
// fixture or scoring content, so the walk below does not follow it.
const PROCESS_ONLY = new Set(["plugins/adr-writer/evals/lib/agent-process.mjs"]);
const usage = new Map();

/**
 * Repository files one scenario's source loads: every file in its local import
 * closure (fixture builders, scorers, shipped scripts), the seeded rule documents
 * it embeds through `ruleText("<doc>")`, and the shipped skill, agent and
 * reference text it embeds through the harness text helpers. A rule document the
 * fixture only copies is a behaviour input when a run reads or checks it, which
 * the result cache records per run; it is not selected here.
 */
export function scenarioUsage(file) {
  return sourceUsage(`scenarios/${file}`);
}

/**
 * Repository files an eval source (a path under evals/, such as a scenario or a
 * case module) loads, derived as {@link scenarioUsage} describes.
 */
export function sourceUsage(file) {
  if (usage.has(file)) return usage.get(file);
  const loads = new Set();
  const plugins = new Set();
  const references = new Set();
  const walk = (absolute) => {
    const relative = path.relative(REPO, absolute).split(path.sep).join("/");
    if (loads.has(relative) || PROCESS_ONLY.has(relative) || !existsSync(absolute)) return;
    loads.add(relative);
    const source = readFileSync(absolute, "utf8");
    for (const [, doc] of source.matchAll(RULE_TEXT))
      loads.add(`plugins/adr-writer/templates/adr/${doc}`);
    for (const [, helper, name] of source.matchAll(TEXT_CALL)) {
      const [plugin, entry] = TEXT_HELPERS[helper];
      plugins.add(plugin);
      if (name) loads.add(`plugins/${plugin}/${entry(name)}`);
    }
    for (const [, reference] of source.matchAll(REFERENCE)) references.add(reference);
    for (const [, spec] of source.matchAll(LOCAL_IMPORT))
      walk(path.resolve(path.dirname(absolute), spec));
  };
  walk(path.join(EVALS, file));
  // A listed reference belongs to whichever plugin's text the source embeds.
  for (const plugin of plugins)
    for (const reference of references) loads.add(`plugins/${plugin}/${reference}`);
  usage.set(file, loads);
  return loads;
}

/**
 * Whether a changed path is a file the scenario's source loads, or a shared
 * checker its own scoring code runs (a scoring-only change is rejudged).
 */
function loadedBy(scenario, changed) {
  // A case defined in a shared module (report cases) loads that module.
  const source = scenario.module ?? `scenarios/${scenario.file ?? `${scenario.name}.mjs`}`;
  const loads = sourceUsage(source);
  const scored = Boolean(scenario.mechanicalScore ?? scenario.score);
  return changed.some(
    (changedPath) =>
      changedPath === `plugins/adr-writer/evals/${source}` ||
      loads.has(changedPath) ||
      (scored &&
        OWN_SCORER_PROGRAMS.some((program) => changedPath === `plugins/adr-writer/${program}`)),
  );
}

export function scenarioNamesForChangedPaths(changedPaths, scenarios, { wide = true } = {}) {
  const names = new Set();
  const normalized = evaluationImpactPaths(changedPaths);

  for (const scenario of scenarios) {
    // The scenario file itself or a file its source loads.
    if (loadedBy(scenario, normalized)) names.add(scenario.name);
  }

  for (const rule of IMPACT_RULES) {
    const matched = normalized.some((changedPath) =>
      rule.pathPrefixes.some((prefix) => changedPath.startsWith(prefix)),
    );
    if (!matched) continue;

    if (rule.allScenarios) {
      // A wide rule names no case it actually reaches; the narrow view skips it.
      if (wide) for (const scenario of scenarios) names.add(scenario.name);
      continue;
    }

    for (const scenario of scenarios) {
      if (rule.scenarioPrefixes.some((prefix) => scenario.name.startsWith(prefix))) {
        names.add(scenario.name);
      }
    }
  }

  return names;
}
