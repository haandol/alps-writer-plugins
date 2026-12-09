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
  assert.match(skill, /Demo outcome/, "alps-init names the Section 7 guide's Demo outcome");
});

test("the Section 7 guide reads both dependencies before authoring", () => {
  const guide = new TemplateService().getSectionGuide(7);
  assert.match(guide, /Section 3 \(Demo Scenario\), Section 5 \(Requirements Summary\)/);
  assert.match(
    guide,
    /alps_section\(action: 'read', doc_path, section: 3\), alps_section\(action: 'read', doc_path, section: 5\)/,
  );
});

// A skill-less session reaches the Section 7 guide through the instructions' guide step.
test("the instructions route every Section through its guide and template, which name 7.x.6", async () => {
  const instructions = await serverInstructions();
  assert.match(instructions, /alps_template\(action: 'guide', profile, section: N, doc_path\)/);
  const service = new TemplateService();
  assert.ok(service.getSection(7).includes("7.x.6 Evaluation Rubric"));
  assert.match(service.getOverview(), /Demo outcome/);
});

// The alps-evaluates-outcomes-kpi-tension and alps-metrics-section8-tension evals judge
// the proposal; here the shipped examples pair every KPI with a tension.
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
