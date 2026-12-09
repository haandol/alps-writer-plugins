import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVALS = path.resolve(HERE, "..", "evals");

test("shared comprehension guidance selects scoring and split-decision scenarios", async () => {
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const names = [
    "comprehension-load-calibration-bands",
    "impl-high-load-keeps-progress",
    "author-keeps-values-and-lints",
    "feature-handoff-ownership-transfer",
  ];
  const scenarios = [...names, "hook-admission-routing"].map((name) => ({ name }));
  for (const plugin of ["adr-writer", "alps-writer"]) {
    const selected = scenarioNamesForChangedPaths(
      [`plugins/${plugin}/references/comprehension-load.md`],
      scenarios,
    );
    for (const name of names) assert.ok(selected.has(name), `${plugin}: missing ${name}`);
    assert.ok(!selected.has("hook-admission-routing"), "unrelated admission stays excluded");
  }
});

test("the impact map selects related scenarios without becoming a second contract", async () => {
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = [
    { name: "alps-reference-routes-only-durable-context" },
    { name: "lite-alps-resume-preserves-proposal-first" },
    { name: "feature-handoff-ownership-transfer" },
    { name: "author-keeps-values-and-lints" },
    { name: "impl-review-evidence-package-pass" },
  ];

  assert.deepEqual(
    [...scenarioNamesForChangedPaths(["plugins/alps-writer/src/guides/04.md"], scenarios)].sort(),
    [
      "alps-reference-routes-only-durable-context",
      "feature-handoff-ownership-transfer",
      "lite-alps-resume-preserves-proposal-first",
    ],
  );
  assert.deepEqual(
    [
      ...scenarioNamesForChangedPaths(["plugins/adr-writer/templates/adr/concepts.md"], scenarios),
    ].sort(),
    scenarios.map((scenario) => scenario.name).sort(),
  );
  assert.deepEqual(
    [...scenarioNamesForChangedPaths(["README.md"], scenarios)],
    [],
    "repository prose alone must not trigger live-model evals",
  );
  assert.deepEqual(
    [
      ...scenarioNamesForChangedPaths(
        ["plugins/alps-writer/src/tools/documents/service.ts"],
        scenarios,
      ),
    ].sort(),
    ["alps-reference-routes-only-durable-context", "lite-alps-resume-preserves-proposal-first"],
  );
});

// The template service decides which guidance a derived Full receives, so a change there
// selects the scenarios that judge Lite derivation as well as the served-guidance ones.
test("template service changes select the Lite derivation and served-guidance scenarios", async () => {
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const selected = scenarioNamesForChangedPaths(
    ["plugins/alps-writer/src/tools/templates/service.ts"],
    await loadScenarios(),
  );
  assert.deepEqual([...selected].sort(), [
    "alps-full-derives-from-lite-without-reasking",
    "alps-full-relays-unusable-source-next-steps",
    "alps-full-routes-business-gap-to-lite",
    "alps-research-inflight-mcp-full",
    "alps-research-offers-after-inflight-accept",
    "alps-research-offers-not-again-after-decline",
    "lite-alps-flags-ai-proposed-basis",
    "lite-alps-flags-saves-approved-basis",
    "lite-alps-flags-unverified-external-basis",
  ]);
});

test("changed scenarios select themselves and shared runners select every scenario", async () => {
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = [
    {
      name: "alps-approval-digest-preserves-contract",
      file: "alps-approval-digest-preserves-contract.mjs",
    },
    { name: "lite-alps-resume-preserves-proposal-first" },
    { name: "feature-handoff-ownership-transfer" },
    { name: "impl-plans-without-routine-approval" },
  ];
  assert.deepEqual(
    [
      ...scenarioNamesForChangedPaths(
        ["plugins/adr-writer/evals/scenarios/alps-approval-digest-preserves-contract.mjs"],
        scenarios,
      ),
    ],
    [scenarios[0].name],
  );
  assert.deepEqual(
    [
      ...scenarioNamesForChangedPaths(
        ["plugins\\adr-writer\\evals\\scenarios\\impl-plans-without-routine-approval.mjs"],
        scenarios,
      ),
    ],
    [scenarios[3].name],
  );
  for (const file of ["run.mjs", "impact-map.mjs"]) {
    assert.deepEqual(
      [...scenarioNamesForChangedPaths([`plugins/adr-writer/evals/${file}`], scenarios)],
      scenarios.map((s) => s.name),
    );
  }
  for (const file of ["index.ts", "profiles.ts"]) {
    assert.deepEqual(
      [...scenarioNamesForChangedPaths([`plugins/alps-writer/src/${file}`], scenarios)],
      scenarios.slice(0, 3).map((s) => s.name),
    );
  }
  assert.deepEqual(
    [...scenarioNamesForChangedPaths(["plugins/adr-writer/evals/deepeval/report.mjs"], scenarios)],
    [],
    "the separate regression suite does not select unrelated behavior scenarios",
  );
});

// Selection follows actual usage: a scenario that embeds a hook's real output, or loads a
// shipped reference, must be selected when that file changes, so an edit cannot skip its own
// evidence. Scenarios come from the runner itself, with the names it selects by.
test("embedded hook output and loaded references select every scenario that uses them", async () => {
  const { readFileSync } = await import("node:fs");
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = await loadScenarios();
  const source = ({ file }) => readFileSync(path.join(EVALS, "scenarios", file), "utf8");
  const dependencies = [
    [
      [
        "plugins/adr-writer/hooks/surface-adr-context.mjs",
        "plugins/adr-writer/scripts/model-documents.mjs",
      ],
      /\bhookContext\(/,
    ],
    [
      [
        "plugins/ontology-writer/hooks/surface-business-context.mjs",
        "plugins/ontology-writer/scripts/model-documents.mjs",
      ],
      /\bontologyDirective\(/,
    ],
    [["plugins/adr-writer/references/business-context.md"], /references\/business-context\.md/],
    [
      ["plugins/alps-writer/dist/index.js"],
      /\balpsMcpGuidance\(|\balpsLiteResumeText\(|\balpsMcpSession\(/,
    ],
    ...["alps-init", "lite-alps-init", "alps-research"].map((name) => [
      [`plugins/alps-writer/skills/${name}/SKILL.md`],
      new RegExp(`\\balpsSkillText\\("${name}"\\)`),
    ]),
  ];
  for (const [paths, use] of dependencies) {
    const users = scenarios.filter((scenario) => use.test(source(scenario))).map((s) => s.name);
    assert.ok(users.length > 0, `${paths[0]}: no scenario uses it`);
    for (const changed of paths) {
      const selected = scenarioNamesForChangedPaths([changed], scenarios);
      for (const name of users) assert.ok(selected.has(name), `${changed}: missing ${name}`);
    }
  }
});

// An ontology scenario lists the plugin-relative references it loads beside the skill;
// editing any of them must select that scenario.
test("every ontology reference a scenario loads selects that scenario", async () => {
  const { readFileSync } = await import("node:fs");
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = await loadScenarios();
  let checked = 0;
  for (const scenario of scenarios) {
    const text = readFileSync(path.join(EVALS, "scenarios", scenario.file), "utf8");
    if (!/\bontologySkillText\(/.test(text)) continue;
    for (const [, reference] of text.matchAll(/"((?:references|skills)\/[\w./-]+\.md)"/g)) {
      const changed = `plugins/ontology-writer/${reference}`;
      const selected = scenarioNamesForChangedPaths([changed], scenarios);
      assert.ok(selected.has(scenario.name), `${changed}: missing ${scenario.name}`);
      checked += 1;
    }
  }
  assert.ok(checked > 0, "some ontology scenario loads a reference");
});

test("each private fixture routes to exactly the scenarios that import it", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { PRIVATE_FIXTURE_SCENARIOS, evaluationImpactPaths } = await import(
    path.join(EVALS, "impact-map.mjs")
  );
  const scenarioDir = path.join(EVALS, "scenarios");
  for (const [fixture, routed] of PRIVATE_FIXTURE_SCENARIOS) {
    const importPath = `../lib/${path.basename(fixture)}`;
    const importers = readdirSync(scenarioDir)
      .filter((file) => file.endsWith(".mjs"))
      .filter((file) => readFileSync(path.join(scenarioDir, file), "utf8").includes(importPath))
      .map((file) => file.replace(/\.mjs$/, ""))
      .sort();
    assert.deepEqual([...routed].sort(), importers, `${fixture} routing matches its importers`);
    assert.deepEqual(
      evaluationImpactPaths([fixture]).sort(),
      importers.map((name) => `plugins/adr-writer/evals/scenarios/${name}.mjs`),
    );
  }
});
