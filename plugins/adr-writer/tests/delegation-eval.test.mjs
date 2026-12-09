import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import scenario from "../evals/scenarios/author-delegation-is-not-approval.mjs";
import { alpsSkillText } from "../evals/lib/harness.mjs";

// One behaviour probe judges the delegation decision. Feature handoff loads the same
// shared policy, which this test checks deterministically instead of a second live run.
test("delegation guidance keeps ALPS and ADR protected decisions in their owning contracts", () => {
  const handoff = alpsSkillText("feature-to-adr", {
    references: ["references/requirement-delegation.md"],
  });
  const sources = [
    scenario.build(),
    handoff,
    readFileSync(new URL("../../alps-writer/src/guides/07.md", import.meta.url), "utf8"),
  ];
  const shared = readFileSync(
    new URL("../references/requirement-delegation.md", import.meta.url),
    "utf8",
  );
  assert.ok(scenario.build().includes(shared), "direct authoring loads the actual common policy");
  assert.ok(handoff.includes(shared), "handoff loads the same policy through its own package");
  for (const source of sources) {
    assert.match(source, /delegates a proposal/);
    assert.match(source, /retention/);
    assert.match(source, /permission/);
    assert.match(source, /approval/i);
  }
});

test("the delegation probe judges the protected decisions outside its prompt", () => {
  assert.equal(scenario.score, undefined);
  for (const obligation of scenario.obligations)
    assert.ok(!scenario.build().includes(obligation.text), obligation.id);
});
