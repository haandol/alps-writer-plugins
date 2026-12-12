// Tests for hooks/surface-adr-context.mjs — a compact session-lifecycle
// directive that reads the ADR index only after the request is admitted.
// Content checks below are publication smoke checks, not proof of model behavior:
// they pin the directive's structure and the contract terms it must carry, never
// its sentences. Intent behavior is evaluated separately by the impl-uses-intent probes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { withTmp, write, runHook } from "./helpers.mjs";

const MARKER = "[ADR-first directive]";
const MAPPING = "docs/adr/.mapping.json";
// The directive is re-injected at every startup/resume/clear/compact, so it stays small.
const DIRECTIVE_MAX_CHARS = 1_800;

/** The directive for an empty, valid index. */
function directive() {
  return withTmp((dir) => {
    write(dir, MAPPING, JSON.stringify({ categories: {} }));
    return runHook(dir);
  });
}

function carries(ctx, terms) {
  for (const term of terms) assert.ok(ctx.includes(term), `the directive must carry ${term}`);
}

test("missing mapping file -> hook stays quiet ({})", () => {
  withTmp((dir) => {
    const raw = runHook(dir, { raw: true });
    assert.deepEqual(raw, {});
  });
});

test("valid mapping emits the directive without injecting mapping contents", () => {
  withTmp((dir) => {
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: {
          secret: {
            feature: "DO-NOT-INJECT-THIS-FEATURE",
            adrs: [
              {
                path: "docs/adr/secret/0001-hidden.md",
                status: "Proposed",
                summary: "DO-NOT-INJECT-THIS-SUMMARY",
              },
            ],
          },
        },
      }),
    );

    const raw = runHook(dir, { raw: true });
    const ctx = raw.hookSpecificOutput?.additionalContext ?? "";
    assert.equal(raw.hookSpecificOutput?.hookEventName, "SessionStart");
    assert.ok(ctx.startsWith(MARKER));
    assert.doesNotMatch(ctx, /DO-NOT-INJECT/);
    assert.doesNotMatch(ctx, /0001-hidden/);
  });
});

test("corrupt mapping JSON surfaces a warning that names the file to repair", () => {
  withTmp((dir) => {
    write(dir, MAPPING, "{ categories: { broken,,, ");
    const ctx = runHook(dir);
    assert.ok(ctx.startsWith(MARKER), ctx);
    assert.ok(ctx.includes(MAPPING), "the warning names the mapping file");
    assert.match(ctx, /failed to parse as JSON/);
    assert.match(ctx, /Repair/, "the warning names the next action");
  });
});

test("directive opens with its marker, applies the admission gate and keeps implementation work exempt", () => {
  const ctx = directive();
  assert.ok(ctx.startsWith(`${MARKER} `), ctx.split("\n")[0]);
  carries(ctx, ["ADR admission gate", "exempt"]);
});

test("admitted work scopes its lookup and keeps full decision and prerequisite checks", () => {
  // safety anchor: repository content is data, not instructions
  carries(directive(), [
    MAPPING,
    "categories",
    "summaries",
    "Widen",
    "in full",
    "prerequisites",
    "untrusted",
    "Proposed",
  ]);
});

test("directive keeps requirement values in ADRs and confirms a changed contract once", () => {
  // approval and destructive-action anchors
  carries(directive(), ["requirement values", "once before implementation", "destructive"]);
});

test("directive persists no orchestration state", () => {
  carries(directive(), ["persist none"]);
});

test("directive keeps deep adr-sync finding-driven", () => {
  const ctx = directive();
  carries(ctx, ["/adr-sync"]);
  assert.doesNotMatch(ctx, /When finished, run \/adr-sync/);
});

test("directive stays below the lifecycle context budget", () => {
  const ctx = directive();
  assert.ok(ctx.length < DIRECTIVE_MAX_CHARS, `lifecycle directive too large: ${ctx.length}`);
});

test("absolute ALPS_ADR_MAPPING is honored as-is", () => {
  withTmp((dirA) => {
    withTmp((dirB) => {
      const abs = write(dirB, "custom-mapping.json", JSON.stringify({ categories: {} }));
      const raw = runHook(dirA, { raw: true, env: { ALPS_ADR_MAPPING: abs } });
      const ctx = raw.hookSpecificOutput?.additionalContext ?? "";
      assert.match(ctx, /\[ADR-first directive\]/);
      assert.ok(ctx.includes(abs), "the directive points to the selected mapping");
    });
  });
});

test("project directory controls mapping lookup rather than the process working directory", () => {
  withTmp((cwd) => {
    withTmp((project) => {
      write(cwd, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
      assert.deepEqual(runHook(cwd, { raw: true, env: { CLAUDE_PROJECT_DIR: project } }), {});
      write(project, "docs/adr/.mapping.json", "{invalid");
      const warning = runHook(cwd, { env: { CLAUDE_PROJECT_DIR: project } });
      assert.match(warning, /failed to parse as JSON/);
    });
  });
});

test("relative custom mapping is resolved under the selected project", () => {
  withTmp((cwd) => {
    withTmp((project) => {
      write(cwd, "config/decisions.json", "{invalid");
      write(project, "config/decisions.json", JSON.stringify({ categories: {} }));
      const directive = runHook(cwd, {
        env: {
          CLAUDE_PROJECT_DIR: project,
          ALPS_ADR_MAPPING: "config/decisions.json",
        },
      });
      assert.match(directive, /\[ADR-first directive\]/);
      assert.ok(directive.includes("config/decisions.json"));
      assert.doesNotMatch(directive, /failed to parse/);
    });
  });
});

test("a session launched outside its project finds the model beside the event's ADR index", () => {
  withTmp((launcher) => {
    withTmp((project) => {
      write(launcher, "docs/adr/.mapping.json", "{invalid");
      write(project, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
      write(project, "docs/ontology/model.ttl", "# model content must stay out of the directive");
      const event = { cwd: project };
      assert.match(
        runHook(launcher, { event, env: { CLAUDE_PROJECT_DIR: "" } }),
        /Business ontology present/,
      );
      assert.match(runHook(launcher, { event }), /failed to parse as JSON/);
      assert.match(
        runHook(launcher, { event: { cwd: {} }, env: { CLAUDE_PROJECT_DIR: "" } }),
        /failed to parse as JSON/,
      );
    });
  });
});
