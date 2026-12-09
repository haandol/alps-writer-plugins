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

// The alps-metrics-section8-tension eval judges the proposal; here the shipped examples
// pair every KPI with a tension.
test("Full Section 2 and 8 guides pair every example KPI with a tension outside the Lite block", () => {
  const service = new TemplateService();
  // Served without a Lite source, a guide carries only the Full part.
  const fullPart = (section: number) => service.getSectionGuide(section);
  const goals = fullPart(2);
  assert.match(goals, /monitoring-only/);
  const lines = goals.slice(goals.indexOf("### 2.2"), goals.indexOf("</example>")).split("\n");
  const kpis = lines.flatMap((line, i) => (/^- .+: \*\*/.test(line) ? [i] : []));
  assert.ok(kpis.length >= 2);
  for (const i of kpis)
    assert.match(lines[i + 1] ?? "", /^ {2}- Tension: .+\. .+/, `${lines[i]} has no tension`);

  const metrics = fullPart(8);
  assert.match(metrics, /monitoring-only/);
  const kpiRows = metrics
    .split("\n")
    .filter((line) => line.startsWith("|") && /Section 2 [\w-]+ KPI/.test(line));
  assert.ok(kpiRows.length >= 2);
  for (const row of kpiRows) assert.match(row, /tension for /, `${row.trim()} has no tension pair`);
});
