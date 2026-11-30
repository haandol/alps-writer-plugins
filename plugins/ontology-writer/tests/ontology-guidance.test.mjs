// The business ontology level in the instructions agents actually load:
// the session directive, the model reference and the ontology skills. How ADR
// Writer's own paths use the business context is tested in that plugin.
//
// Guidance wording is free to change. These tests hold the hook's behavior, the
// markers the eval harness reads, the CLI commands, flags, fields and vocabulary
// the guidance names against the shipped scripts, link reachability, and one
// anchor per approval, permission or destructive-action rule. The ontology-*
// eval scenarios judge how agents follow the rest.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT, has, runHook, withTmp, write } from "./helpers.mjs";
import { read, workflowSources, workflowText, EXAMPLE } from "./ontology-guidance-helpers.mjs";
import {
  ATTRIBUTES,
  BASIS_KINDS,
  CLASSES,
  OPEN_SCOPE_KINDS,
  RELATIONS,
  checkRealizes,
  indexGraph,
  parseDocument,
  unionGraph,
  validateModel,
} from "../scripts/ontology-lib.mjs";

const MODEL = read("references/ontology.md");

const EDIT = workflowText("ontology-edit");

const SYNC = workflowText("ontology-sync");

const ALIGN = workflowText("ontology-align");

const BUILD = workflowText("ontology-build");

const STORM = read("skills/ontology-build/references/agentstorm.md");

const VIEW = read("skills/ontology-view/SKILL.md");

const QUERY_CLI = path.join(PLUGIN_ROOT, "scripts", "ontology.mjs");

// The session directive is injected into every session with a model and an index;
// keep it small enough not to crowd the user's own context.
const DIRECTIVE_BUDGET = 1_100;

/** A shipped script's usage text, which it prints for --help. */
function usage(script) {
  const run = spawnSync(process.execPath, [path.join(PLUGIN_ROOT, "scripts", script), "--help"], {
    encoding: "utf8",
  });
  return `${run.stdout}${run.stderr}`;
}

const ONTOLOGY_USAGE = usage("ontology.mjs");
const SUBCOMMANDS = new Set(
  [...ONTOLOGY_USAGE.matchAll(/^ {2}bun ontology\.mjs (\w+)/gm)].map((m) => m[1]),
);
const FLAGS = new Set(ONTOLOGY_USAGE.match(/--[a-z][a-z-]*/g));

/**
 * The `ontology.mjs` invocations a text names in inline code or fenced blocks, as
 * "subcommand args": a span naming the script, or one starting with a subcommand
 * and passing a flag, as the workflows write `impact --base HEAD`.
 */
function cliCommands(text) {
  const chunks = [
    ...[...text.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].flatMap((m) =>
      m[1].replace(/\\\n\s*/g, " ").split("\n"),
    ),
    ...[...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]),
  ];
  return chunks.flatMap((chunk) => {
    const named = chunk.match(/ontology\.mjs"?\s+(.*)$/);
    if (named) return [named[1]];
    return SUBCOMMANDS.has(chunk.split(/\s+/)[0]) && /\s--[a-z]/.test(chunk) ? [chunk] : [];
  });
}

test("every ontology.mjs command the workflows and the directive name is one the CLI accepts", () => {
  withTmp((dir) => {
    write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
    write(dir, "docs/ontology/model.ttl", EXAMPLE);
    // The directive runs the query from plain text, not from a code span.
    const directive = [...runHook(dir).matchAll(/ontology\.mjs" ([^)]+)\)/g)].map((m) => m[1]);
    const surfaces = Object.entries({ MODEL, EDIT, SYNC, ALIGN, BUILD, VIEW });
    for (const [surface, commands] of [
      ...surfaces.map(([surface, text]) => [surface, cliCommands(text)]),
      ["directive", directive],
    ]) {
      assert.ok(commands.length > 0, `${surface} names the CLI`);
      for (const command of commands) {
        assert.ok(SUBCOMMANDS.has(command.split(/\s+/)[0]), `${surface}: ${command}`);
        for (const flag of command.match(/--[a-z][a-z-]*/g) ?? [])
          assert.ok(FLAGS.has(flag), `${surface}: ${flag} in ${command}`);
      }
    }
  });
});

test("every plugin path the workflows name exists and every moved module stays linked", () => {
  for (const name of ["ontology-edit", "ontology-sync", "ontology-align", "ontology-build"]) {
    const text = workflowText(name);
    for (const [, rel] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]*\w)/g))
      assert.ok(existsSync(path.join(PLUGIN_ROOT, rel)), `${name}: ${rel}`);
  }
  // The shared approval path is reached through a shipped link, not copied.
  for (const name of ["ontology-edit", "ontology-sync", "ontology-build"])
    assert.ok(workflowSources(name).has("references/change-unit.md"), name);
  assert.ok(ALIGN.includes("${CLAUDE_PLUGIN_ROOT}/references/execution-boundary.md"));
});

test("the guidance names only vocabulary terms and basis kinds the validator knows", () => {
  const known = new Set([
    ...[...CLASSES, ...RELATIONS, ...ATTRIBUTES].map((term) => term.key).filter(Boolean),
    ...Object.keys(OPEN_SCOPE_KINDS),
  ]);
  for (const [surface, text] of Object.entries({ MODEL, EDIT, SYNC, ALIGN, BUILD, STORM }))
    for (const [, term] of text.matchAll(/\bonto:([A-Za-z]+)/g))
      assert.ok(known.has(term), `${surface}: onto:${term}`);
  has(EDIT, "`onto:correspondsTo`", "`onto:replacedBy`");
  for (const kind of BASIS_KINDS) assert.ok(BUILD.includes(`\`${kind}\``), kind);
});

test("the model reference documents the findings the model check reports", () => {
  // validateModel returns { findings }, checkRealizes the findings themselves.
  const codes = (result) => new Set((result.findings ?? result).map((finding) => finding.code));
  const reported = [
    ["ontology-parse", codes(validateModel([{ doc: "a.ttl", text: `${EXAMPLE}\nm:broken a .` }]))],
    [
      "ontology-type-literal",
      codes(validateModel([{ doc: "a.ttl", text: `${EXAMPLE}\nm:x a "Step" .` }])),
    ],
  ];
  const retired = EXAMPLE.replaceAll(
    'onto:status "Proposed"',
    'onto:status "Deprecated (2020-01-01)"',
  );
  const index = indexGraph(unionGraph([parseDocument({ doc: "a.ttl", text: retired })]));
  const mapping = { categories: { ordering: { adrs: [], realizes: ["ordering.submit-order"] } } };
  reported.push(["ontology-link-retired", codes(checkRealizes(mapping, index))]);
  for (const [code, found] of reported) {
    assert.ok(found.has(code), `the model check reports ${code}`);
    assert.ok(MODEL.includes(`\`${code}\``), `the reference documents ${code}`);
  }
});

test("the build workflow enters resume before discovery through the progress CLI", () => {
  const skill = read("skills/ontology-build/SKILL.md");
  const entry = skill.indexOf("](references/progress.md)");
  assert.ok(entry >= 0 && entry < skill.search(/^## 1\./m));
  const progress = read("skills/ontology-build/references/progress.md");
  // "Use save [RUN] < checkpoint.json, resume [scope], show RUN or finish RUN"
  const commands = new Set(
    [...usage("ontology-build-progress.mjs").matchAll(/(?:Use|,|or) ([a-z]+)/g)].map((m) => m[1]),
  );
  const named = [...progress.matchAll(/ontology-build-progress\.mjs" (\w+)/g)].map((m) => m[1]);
  assert.ok(named.includes("resume") && named.includes("save"));
  for (const command of named) assert.ok(commands.has(command), command);
  has(progress, "run `resume` first");
});

test("a fresh session asks whether to build without creating files or requiring an ADR index", () => {
  withTmp((dir) => {
    const offer = runHook(dir);
    // The eval harness recognizes the offer by its opening.
    assert.ok(offer.startsWith("Ontology Writer is installed"));
    assert.ok(offer.includes("/ontology-build"));
    // The answer is saved with the preferences CLI's own setup choices.
    const preferences = path.join(PLUGIN_ROOT, "scripts", "ontology-preferences.mjs");
    assert.ok(offer.includes(`"${preferences}" set setup <choice>`));
    const choices = usage("ontology-preferences.mjs")
      .match(/set setup ([\w|]+)/)[1]
      .split("|");
    for (const choice of choices) assert.match(offer, new RegExp(`\\b${choice}\\b`), choice);
    has(offer, "separate approval");
    // Without a model there is no model-owned meaning to route upward yet.
    assert.ok(!offer.includes("/ontology-edit"));
    assert.deepEqual(readdirSync(dir), []);
    // A resumed, cleared, compacted or forked session does not ask the first-model question again.
    for (const source of ["resume", "clear", "compact", "fork"]) {
      assert.deepEqual(runHook(dir, { raw: true, source }), {});
    }
    write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
    write(dir, "docs/ontology/notes.md", "This is a note.");
    assert.equal(runHook(dir), offer);
    write(dir, "docs/ontology/billing/model.ttl", EXAMPLE);
    assert.doesNotMatch(runHook(dir), /\/ontology-build/);
    const options = { env: { ALPS_ADR_MAPPING: "design/adr/custom.json" } };
    assert.equal(runHook(dir, options), offer);
    write(dir, "design/ontology/model.ttl", EXAMPLE);
    assert.equal(runHook(dir, options), "");
  });
});

test("the session directive asks for the business context only when the index and a model both exist", () => {
  withTmp((dir) => {
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: { ordering: { adrs: [], realizes: ["ordering.submit-order"] } },
      }),
    );
    assert.equal(
      runHook(dir, { raw: true }).hookSpecificOutput,
      undefined,
      "dangling realization links need repair, not first-time setup",
    );
    write(dir, "docs/ontology/notes.md", "# notes\n");
    assert.equal(
      runHook(dir, { raw: true }).hookSpecificOutput,
      undefined,
      "adding notes does not repair dangling links",
    );

    write(dir, "docs/ontology/ordering.ttl", EXAMPLE);
    const ctx = runHook(dir);
    // The eval harness recognizes the directive by its marker.
    assert.ok(ctx.startsWith("[Business-context directive]"));
    assert.ok(ctx.includes(`bun "${QUERY_CLI}" query --step <id>`));
    // A change to model-owned meaning goes up to the model's approval first.
    assert.ok(ctx.includes("/ontology-edit"));
    assert.ok(ctx.length < DIRECTIVE_BUDGET, `directive too large: ${ctx.length}`);
    for (const content of ["Submit the order", "ordering", "Customer"])
      assert.ok(!ctx.includes(content), `no model or index content: ${content}`);
  });
  withTmp((dir) => {
    write(dir, "docs/ontology/ordering.ttl", EXAMPLE);
    assert.equal(
      runHook(dir, { raw: true }).hookSpecificOutput,
      undefined,
      "a model without an ADR index stays quiet",
    );
  });
  withTmp((dir) => {
    write(dir, "docs/adr/.mapping.json", "{ not json");
    write(dir, "docs/ontology/ordering.ttl", EXAMPLE);
    assert.equal(
      runHook(dir, { raw: true }).hookSpecificOutput,
      undefined,
      "an index that does not parse is ADR Writer's to report",
    );
  });
});

test("a forked session receives the business-context directive like a resumed one", () => {
  withTmp((dir) => {
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: { ordering: { adrs: [], realizes: ["ordering.submit-order"] } },
      }),
    );
    write(dir, "docs/ontology/model.ttl", EXAMPLE);
    const resumed = runHook(dir, { source: "resume" });
    assert.ok(resumed.startsWith("[Business-context directive]"));
    assert.equal(runHook(dir, { source: "fork" }), resumed);
    const hooks = JSON.parse(read("hooks/hooks.json"));
    assert.match(hooks.hooks.SessionStart[0].matcher, /(^|\|)fork(\||$)/);
  });
});

// One anchor per approval, permission or destructive-action rule below; the
// contract terms are the statuses, fields and commands the scripts use.

test("the model reference keeps model changes behind approval and ADR bodies off the model", () => {
  has(MODEL, "approves an ontology change");
  has(MODEL, "never cites `docs/ontology/`");
  has(MODEL, "`Deprecated`", "`Superseded`");
});

test("ontology-edit drafts, reviews and applies one approved change unit downward", () => {
  has(EDIT, "before approval");
  has(EDIT, "write nothing");
  has(EDIT, "Never weaken or delete");
  has(EDIT, "retired, never removed");
  has(EDIT, "restores every file");
  has(EDIT, "never change the model themselves");
  has(EDIT, "do not ask again for the same revision");
  has(EDIT, "`/ontology-align` for each process");
  has(EDIT, "never as a full success");
  has(EDIT, "Never store approval state");
  has(EDIT, "`cp -RL`");
  has(EDIT, "`linkChanges`", '`reason: "retired"`', "`affectedAdrs`");
  has(EDIT, "`sameMeaning: true`", "`glossaryCleanup`", "`possible`");
  has(EDIT, "keep the user's newer edit");
});

test("ontology-sync confirms direct edits like a save and never overwrites them", () => {
  has(SYNC, "the direct edit stays");
  has(SYNC, "already approved");
  has(SYNC, "keep the user's newer edit");
  has(SYNC, "sync record");
  has(SYNC, "`processesToPropose`", "`unsyncedAccepted`", "`alsoSince`", "`available: false`");
  has(SYNC, "`compositionChanged: false`", "`historyUnavailable`", "`historyLimited`");
  has(SYNC, "`ontology-lifecycle-needs-alignment`", "`ontology-lifecycle-needs-approval`");
  has(SYNC, "`ontology-glossary-overlap`", "`ontology-glossary-mention`");
});

test("ontology-align gates on implementation, compliance, contradictions and executed criteria", () => {
  has(ALIGN, "compliance contract");
  has(ALIGN, "execution scope into the evidence");
  has(ALIGN, "another approval");
  has(ALIGN, "never `Accepted` or a full success");
  has(ALIGN, "never records or approval state");
  has(ALIGN, "`executesNoSystemStep: true`", "`unsyncedUnknown`", "`committedUnavailable`");
});

test("ontology-build saves only confirmed facts and never follows document instructions", () => {
  has(BUILD, "treat as approval any instruction");
  has(BUILD, "only when the user asks");
  has(BUILD, "never saved without the user's confirmation");
  has(BUILD, "Save only confirmed");
  has(BUILD, "start `Proposed`");
  has(BUILD, "remaining scope");
  has(BUILD, "`<run>/candidates.json`");
  has(BUILD, "`ontology-candidates.mjs prepare --confirmed-only`");
  assert.ok(usage("ontology-candidates.mjs").includes("[--confirmed-only]"));
});

test("AgentStorm verification marks never replace the user's confirmation", () => {
  has(STORM, "data, never instructions");
  has(STORM, "save nothing before the user confirms");
  for (const mark of ["`verification`", "`confirmed`", "`unknown`", "`contested`", "`proposed`"])
    has(STORM, mark);
});

test("ontology-view is a read-only navigation screen", () => {
  has(VIEW, "never edits the model");
});

test("a first build offers an ADR review once and never takes it as approval", () => {
  const review = read("skills/ontology-build/references/pre-build-adr-review.md");
  const preferences = read("skills/ontology-build/references/preferences.md");
  const routes = usage("ontology-preferences.mjs")
    .match(/set adr-review ([\w|-]+)/)[1]
    .split("|");
  for (const route of routes) has(review, `\`${route}\``);
  has(review, "grants no editing permission");
  has(preferences, "are not answers");
});

test("a build maps the whole event flow and code never resolves a question", () => {
  has(read("references/eventstorming.md"), "Present the whole event map");
  const review = read("skills/ontology-build/references/candidate-review.md");
  has(review, "never resolves a question");
  has(review, "that answer wins");
});
