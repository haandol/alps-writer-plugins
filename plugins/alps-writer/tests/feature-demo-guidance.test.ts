import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { CHAPTERS_DIR, SECTION_REFERENCES } from "../src/constants.js";
import { TemplateService } from "../src/tools/templates/service.js";
import { serverInstructions } from "./server-instructions.js";

const PLUGIN_ROOT = path.resolve(CHAPTERS_DIR, "..", "..", "..");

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
  const skill = fs.readFileSync(path.join(PLUGIN_ROOT, "skills", "alps-init", "SKILL.md"), "utf8");
  assert.match(skill, /Demo outcome/);
});

test("the Section 7 guide reads both dependencies before authoring", () => {
  const guide = new TemplateService().getSectionGuide(7);
  assert.match(guide, /Section 3 \(Demo Scenario\), Section 5 \(Requirements Summary\)/);
  assert.match(
    guide,
    /alps_section\(action: 'read', doc_path, section: 3\), alps_section\(action: 'read', doc_path, section: 5\)/,
  );
});

// The alps-feature-rubric-mcp-only eval judges a skill-less session's Feature.
test("the server instructions and the overview name 7.x.6 Evaluation Rubric and Demo outcome", async () => {
  const instructions = await serverInstructions();
  assert.ok(instructions.includes("7.x.6 Evaluation Rubric"));
  assert.match(instructions, /Demo outcome/);
  assert.match(new TemplateService().getOverview(), /Demo outcome/);
});

// The alps-evaluates-outcomes-kpi-tension and alps-metrics-section8-tension evals judge
// the proposal; here the shipped examples pair every KPI with a tension.
test("Full Section 2 and 8 guides pair every example KPI with a tension outside the Lite block", () => {
  const service = new TemplateService();
  const fullPart = (section: number) => {
    const text = service.getSectionGuide(section);
    return text.slice(0, text.indexOf("<lite_source>"));
  };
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
