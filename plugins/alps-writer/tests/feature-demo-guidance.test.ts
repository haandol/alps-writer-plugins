import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTION_REFERENCES } from "../src/constants.js";
import { TemplateService } from "../src/tools/templates/service.js";

const LEGACY_NAMES = /Acceptance Criteria|Demo checkpoint/;

test("Section 7 connects each Feature to Section 3 without a duplicate demo subsection", () => {
  assert.deepEqual(SECTION_REFERENCES[7], [3, 5]);

  const service = new TemplateService();
  const template = service.getSection(7, true);
  assert.match(template, /Demo outcome/);
  assert.doesNotMatch(template, /7\.x\.7/, "no seventh Feature subsection");
  for (const heading of template.split("\n").filter((line) => line.startsWith("#")))
    assert.doesNotMatch(heading, LEGACY_NAMES, `authored with a legacy name: ${heading}`);
  assert.ok(template.includes("7.x.6 Evaluation Rubric"));

  assert.match(service.getSectionGuide(7), /Demo outcome/);
});

// The alps-metrics-section8-tension eval judges the proposal; here the opt-in examples
// pair every KPI with a tension and the guides keep the monitoring-only rule.
test("Full Section 2 and 8 examples pair every KPI with a monitoring-only tension", () => {
  const service = new TemplateService();
  for (const section of [2, 8]) assert.match(service.getSectionGuide(section), /monitoring-only/);

  const goals = service.getSection(2, true);
  assert.match(goals, /^Tension \(monitoring only\): .+ — .+/m);

  const rows = service
    .getSection(8, true)
    .split("\n")
    .filter((line) => line.startsWith("|"));
  assert.ok(
    rows.some((row) => /Tension for the revisit KPI/.test(row)),
    "8.1 links the tension",
  );
  assert.ok(
    rows.some((row) => /tension, monitoring only.*No target/.test(row)),
    "8.2 gives the tension no target",
  );
});
