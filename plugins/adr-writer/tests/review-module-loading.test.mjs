import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { skillText, agentText } from "../evals/lib/harness.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const prefix = "skills/adr-impl-review/references/";
const read = (file) => readFileSync(path.join(root, file), "utf8");
const modulePath = (name) => `${prefix}${name}.md`;
const body = (name) => read(modulePath(name));
test("a standard sufficiency handoff loads contract evidence without the full reporting template", () => {
  const name = "sufficiency-detail";
  const core = agentText("adr-impl-sufficiency-reviewer");
  const detailed = agentText("adr-impl-sufficiency-reviewer", { references: [modulePath(name)] });
  assert.ok(!core.includes(body(name)));
  assert.ok(detailed.includes(body(name)));
  assert.match(core, /--contract-rows/);
  assert.match(core, /unverified premise/i);
});
const optional = [
  "artifact-example",
  "artifact-diagrams",
  "quiz-artifact",
  "interactive-check",
  "repair-guide",
  "requested-browser-qa",
];

for (const [name, selected, absent] of [
  ["PASS with the user's quiz exclusion", ["artifact-contract", "artifact-schema"], optional],
  [
    "quiz included",
    ["artifact-contract", "artifact-schema", "quiz-artifact"],
    optional.filter((n) => n !== "quiz-artifact"),
  ],
  [
    "explicit interactive request",
    ["artifact-contract", "interactive-check", "quiz-artifact"],
    ["artifact-schema", "artifact-example", "repair-guide", "requested-browser-qa"],
  ],
  [
    "FIX_REQUIRED or BLOCK repair",
    ["artifact-contract", "artifact-schema", "repair-guide"],
    optional.filter((n) => n !== "repair-guide"),
  ],
  [
    "requested browser QA",
    ["artifact-contract", "visualization", "requested-browser-qa"],
    ["artifact-schema", "artifact-example", "quiz-artifact", "interactive-check", "repair-guide"],
  ],
  [
    "worked serialization example",
    ["artifact-contract", "artifact-schema", "artifact-example"],
    optional.filter((n) => n !== "artifact-example"),
  ],
]) {
  test(`review module selection: ${name}`, () => {
    const prompt = skillText("adr-impl-review", {
      references: ["deep-review", ...selected].map(modulePath),
    });
    for (const item of selected) assert.ok(prompt.includes(body(item)), `missing ${item}`);
    for (const item of absent) assert.ok(!prompt.includes(body(item)), `eagerly loaded ${item}`);
    assert.ok(
      !prompt.includes(body("full-review")),
      "delivery must not implicitly rerun full mode",
    );
    assert.ok(
      !prompt.includes(body("remediation-routing")),
      "repair content does not grant caller mutations",
    );
  });
}

test("review entry and delivery spine state conditional loads without embedding their branches", () => {
  const core = skillText("adr-impl-review");
  for (const name of ["deep-review", "artifact-contract", "artifact-schema", ...optional])
    assert.ok(!core.includes(body(name)), `${name} belongs after scope discovery`);
  assert.ok(
    body("artifact-contract").split("\n").length < 160,
    "delivery spine must stay smaller than its serialization branches",
  );
});

test("children require a reachable parent and direct writer use selects the same owners", () => {
  assert.throws(
    () => skillText("adr-impl-review", { references: [modulePath("artifact-example")] }),
    /not directly referenced/,
  );
  const selected = ["artifact-contract", "artifact-schema", "review-hiking", "evidence-synthesis"];
  const writer = agentText("adr-impl-review-report-writer", {
    references: selected.map(modulePath),
  });
  for (const name of selected) assert.ok(writer.includes(body(name)));
  for (const name of optional) assert.ok(!writer.includes(body(name)));
});

test("review and direct writer loads preserve exact contract comparison through synthesis", () => {
  const synthesis = body("evidence-synthesis");
  for (const prompt of [
    skillText("adr-impl-review", {
      references: ["deep-review", "evidence-synthesis"].map(modulePath),
    }),
    agentText("adr-impl-review-report-writer", {
      references: [modulePath("evidence-synthesis")],
    }),
  ]) {
    assert.ok(prompt.includes(synthesis));
    // verbatim requirement values: compared exactly, never summarized away
    assert.match(prompt, /Contract compliance/);
    assert.match(prompt, /the report must not summarize away a mismatch/);
  }
});

// Whether each reference resolves is checked by guidance-references.test.mjs.
test("every review-owned module is reachable through links and inline plugin paths", () => {
  const seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = read(file).replace(/```[\s\S]*?```/g, "");
    const references = [
      ...source.matchAll(/\[[^\]]+\]\(([^()\s]+\.md)(?:#[^()\s]*)?\)/g),
      ...source.matchAll(/`(\$\{CLAUDE_PLUGIN_ROOT\}\/[^`\n]+\.md)`/g),
    ];
    for (const [, target] of references) {
      if (/^[a-z]+:/i.test(target)) continue;
      const resolved = target.startsWith("${CLAUDE_PLUGIN_ROOT}/")
        ? path.join(root, target.slice("${CLAUDE_PLUGIN_ROOT}/".length))
        : path.resolve(root, path.dirname(file), target);
      const relative = path.relative(root, resolved);
      if (relative.startsWith(prefix) && existsSync(resolved)) visit(relative);
    }
  }
  visit("skills/adr-impl-review/SKILL.md");
  visit("agents/adr-impl-review-report-writer.md");
  for (const name of ["artifact-contract", "artifact-schema", ...optional])
    assert.ok(seen.has(modulePath(name)), `${name} is unreachable`);
});
