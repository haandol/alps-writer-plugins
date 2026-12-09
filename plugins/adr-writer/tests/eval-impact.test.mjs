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
    [...scenarioNamesForChangedPaths(["plugins/adr-writer/templates/adr/concepts.md"], scenarios)],
    [],
    "a seeded template selects only the scenarios that embed it",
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
  ]);
});

test("changed scenarios select themselves and harness files select none", async () => {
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
      [],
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
      /\balpsMcpGuidance\(|\balpsLiteResumeText\(|\balpsMcpSession\(|\balpsSessionText\(/,
    ],
    ...["alps-init", "lite-alps-init", "alps-research"].map((name) => [
      [`plugins/alps-writer/skills/${name}/SKILL.md`],
      new RegExp(`\\balps(?:Skill|Session)Text\\("${name}"[,)]`),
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

// The eval harness is execution environment: `bun run test` covers it with stub agents,
// and no scenario's prompt, fixture or scoring passes through these files.
test("harness-only files select no behaviour scenario", async () => {
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = await loadScenarios();
  for (const file of [
    "run.mjs",
    "impact-map.mjs",
    "lib/evaluation-cache.mjs",
    "lib/run-pool.mjs",
    "lib/agent-process.mjs",
    "lib/limits.mjs",
    "lib/judge-defaults.mjs",
    "regression/tool-config.mjs",
    "regression/tool-server.mjs",
    "regression/claude.mjs",
  ]) {
    const changed = `plugins/adr-writer/evals/${file}`;
    assert.deepEqual([...scenarioNamesForChangedPaths([changed], scenarios)], [], changed);
  }
});

// Selection follows what a scenario's source loads: a module it imports (directly or
// through another eval module), a seeded rule document it embeds with ruleText, and the
// shipped skill or agent text it embeds. Derived here from the sources themselves.
test("a file a scenario's source imports or embeds selects that scenario", async () => {
  const { readFileSync } = await import("node:fs");
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const scenarios = await loadScenarios();
  const repo = path.resolve(EVALS, "../../..");
  const source = ({ file }) => readFileSync(path.join(EVALS, "scenarios", file), "utf8");
  const uses = new Map();
  const add = (file, name) => uses.set(file, [...(uses.get(file) ?? []), name]);
  for (const scenario of scenarios) {
    const text = source(scenario);
    for (const [, spec] of text.matchAll(/from\s+"(\.\.\/[^"]+\.mjs)"/g)) {
      const imported = path.relative(repo, path.resolve(EVALS, "scenarios", spec));
      add(imported.split(path.sep).join("/"), scenario.name);
    }
    for (const [, doc] of text.matchAll(/\bruleText\("([^"]+)"\)/g))
      add(`plugins/adr-writer/templates/adr/${doc}`, scenario.name);
    for (const [, helper, name] of text.matchAll(/\b(skill|agent|alpsSkill)Text\("([\w-]+)"/g))
      add(
        helper === "agent"
          ? `plugins/adr-writer/agents/${name}.md`
          : `plugins/${helper === "skill" ? "adr" : "alps"}-writer/skills/${name}/SKILL.md`,
        scenario.name,
      );
  }
  assert.ok(uses.has("plugins/adr-writer/templates/adr/authoring-rules.md"));
  assert.ok(uses.has("plugins/adr-writer/evals/lib/state-checks.mjs"));
  for (const [changed, users] of uses) {
    const selected = scenarioNamesForChangedPaths([changed], scenarios);
    for (const name of users) assert.ok(selected.has(name), `${changed}: missing ${name}`);
  }
  // A template selects its embedders, not every scenario that seeds a copy of it.
  const template = "plugins/adr-writer/templates/adr/concepts.md";
  const embedders = new Set(uses.get(template));
  const selected = scenarioNamesForChangedPaths([template], scenarios);
  assert.deepEqual([...selected].sort(), [...embedders].sort());
  const seeder = scenarios.find(
    (s) => /\bseedRuleDocs\(/.test(source(s)) && !embedders.has(s.name),
  );
  assert.ok(seeder && !selected.has(seeder.name), "a seeded copy alone selects nothing");
});

// A shared checker in a case's scoring fingerprint makes its stored evidence rejudge,
// so the map proposes the scenarios with their own scorer for it.
test("a shared lint program selects the scenarios with their own scorer", async () => {
  const { loadScenarios } = await import(path.join(EVALS, "run.mjs"));
  const { scenarioNamesForChangedPaths } = await import(path.join(EVALS, "impact-map.mjs"));
  const { OWN_SCORER_PROGRAMS } = await import(path.join(EVALS, "lib/evaluation-cache.mjs"));
  const scenarios = await loadScenarios();
  const scored = scenarios.filter((s) => s.mechanicalScore).map((s) => s.name);
  assert.ok(scored.length > 0);
  assert.ok(OWN_SCORER_PROGRAMS.includes("scripts/adr-structure-lint.mjs"));
  const selected = scenarioNamesForChangedPaths(
    ["plugins/adr-writer/scripts/adr-structure-lint.mjs"],
    scenarios,
  );
  for (const name of scored) assert.ok(selected.has(name), name);
  assert.ok(selected.size < scenarios.length, "unscored scenarios that never run it stay out");
});
