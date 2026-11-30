import assert from "node:assert/strict";
import { test } from "node:test";
import { ALPS_PROFILE, LITE_ALPS_PROFILE } from "../src/profiles.js";
import { TemplateController } from "../src/tools/templates/controller.js";
import { TemplateService } from "../src/tools/templates/service.js";

function tableRows(text: string): string[][] {
  return text
    .split("\n")
    .filter((line) => line.trim().startsWith("|"))
    .map((line) =>
      line
        .trim()
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

/** Table rows without the header and the separator line. */
const dataRows = (text: string, header: string) =>
  tableRows(text).filter((row) => row[0] !== header && !row[0].startsWith("-"));

const complete = (row: string[]) => row.length === 4 && row.every((cell) => cell.length > 0);

function between(text: string, start: string, end?: string): string {
  const from = text.indexOf(start);
  assert.ok(from >= 0, `missing ${start}`);
  const to = end ? text.indexOf(end, from + start.length) : text.length;
  assert.ok(to > from, `missing ${end}`);
  return text.slice(from, to);
}

const WORKED_FEATURE = "### 7.1 Feature A (F1: Template-based AI Document Writing)";

test("the sign-up example keeps password and lockout rules identical in acceptance criteria", () => {
  const template = new TemplateService().getSection(7, true);
  const technical = between(template, "7.x.3 Technical Description", "7.x.4 Edge Cases");
  const acceptance = between(template, "7.x.6 Evaluation Rubric");
  const password = technical.match(/A password is at least (\d+) characters/);
  const lockout = technical.match(
    /(\d+) consecutive failed sign-in attempts lock the account for (\d+) minutes/,
  );
  assert.ok(password && lockout);
  assert.equal(acceptance.match(/Password must be at least (\d+) characters/)?.[1], password[1]);
  assert.equal(
    acceptance.match(
      /A (\d+)(?:st|nd|rd|th) consecutive failed sign-in locks the account for (\d+) minutes/,
    )?.[1],
    lockout[1],
  );
  assert.equal(acceptance.match(/locks the account for (\d+) minutes/)?.[1], lockout[2]);
  assert.equal(/special character/i.test(acceptance), /special character/i.test(technical));
});

test("the rendered authoring example carries declared caps, expiry and approval into evaluable rows", () => {
  const example = between(new TemplateService().getSection(7, true), WORKED_FEATURE);
  const declared = between(
    example,
    "Values the result must honor:",
    "#### 7.1.6 Evaluation Rubric",
  );
  const acceptance = between(example, "#### 7.1.6 Evaluation Rubric");
  const cap = declared.match(/capped at (\d+) sections/)?.[1];
  const days = declared.match(/kept for (\d+) days/)?.[1];
  assert.ok(cap && days);
  const rows = dataRows(acceptance, "Case and use");
  assert.ok(rows.every(complete), "every rubric row is a complete four-column criterion");
  const count = rows.find((row) => row[0] === "Section-count limit");
  const retention = rows.find((row) => row[0] === "Draft retention");
  assert.ok(count && retention);
  assert.ok(count[1].includes(`${cap}-section`));
  assert.ok(
    count[3].includes(`${cap} sections`) && count[3].includes(`${Number(cap) + 1}th section`),
  );
  assert.ok(retention[1].includes(`${days}-day`));
  assert.ok(retention[3].includes(`before ${days} days`));
  assert.ok(rows.some((row) => row[0] === "Approval before persistence"));

  // The paired metric's use keeps the declared values instead of a new target.
  const metrics = dataRows(between(acceptance, "**Automated Evaluation Metrics"), "Eval metric");
  assert.ok(metrics.length > 0 && metrics.every(complete));
  assert.ok(
    metrics.some((row) => row[3].includes(`${cap}-section`) && row[3].includes(`${days}-day`)),
  );

  assert.match(example, /```mermaid\nsequenceDiagram\n/);
  assert.match(example, /Demo outcome:/);
});

test("Section 7 loads worked Features only through opt-in templates and keeps the default guide complete", () => {
  const service = new TemplateService();
  const guide = service.getSectionGuide(7);
  const template = service.getSection(7);
  const examples = service.getSection(7, true);

  for (const response of [guide, template, service.getFullTemplate()])
    assert.ok(!response.includes(WORKED_FEATURE));
  assert.doesNotMatch(guide, /<example>/);
  assert.doesNotMatch(template, /\*\*Example:\*\*/);
  for (const response of [examples, service.getFullTemplate(true)])
    assert.equal(response.split(WORKED_FEATURE).length - 1, 1);
  assert.doesNotMatch(examples, /<\/?(?:example|template|subsection)\b/);
  assert.equal(service.getSection(7, false), template);
  assert.equal(service.getSection(7), template);
  assert.equal(service.getSectionGuide(7), guide);

  assert.ok(
    guide.includes(
      "alps_template(action: 'section', profile: 'full', section: 7, include_examples: true)",
    ),
    "the guide links to the opt-in examples",
  );
  for (const title of [
    "User Story",
    "User Flow",
    "Technical Description",
    "Edge Cases",
    "Error Handling",
    "Evaluation Rubric",
  ]) {
    assert.ok(template.includes(title), title);
  }
});

test("the Feature template exposes a criterion form separately from its opt-in examples", () => {
  const service = new TemplateService();
  const form = between(service.getSection(7), "7.x.6 Evaluation Rubric");
  const withExamples = between(service.getSection(7, true), "7.x.6 Evaluation Rubric");
  const expectedHeader = ["Case and use", "Given / input", "Observe", "Evaluator and rule"];
  const formRows = tableRows(form);
  const exampleRows = tableRows(withExamples);
  assert.ok(formRows.some((row) => JSON.stringify(row) === JSON.stringify(expectedHeader)));
  assert.ok(!formRows.some((row) => row[0] === "Account creation"));
  const creation = exampleRows.find((row) => row[0] === "Account creation");
  const arrival = exampleRows.find((row) => row[0] === "Authenticated arrival");
  assert.ok(creation && arrival);
  assert.ok(complete(creation) && complete(arrival));
});

test("rubric cases remain independently evaluable and paired metrics keep four columns", () => {
  const text = between(new TemplateService().getSection(7, true), "7.x.6 Evaluation Rubric");
  const example = between(text, "**Example:**", WORKED_FEATURE);
  const ideal = dataRows(between(example, "**Ideal Cases", "**Edge Cases"), "Case and use");
  const edges = dataRows(
    between(example, "**Edge Cases", "**Automated Evaluation Metrics"),
    "Case and use",
  );
  const metrics = dataRows(between(example, "**Automated Evaluation Metrics"), "Eval metric");
  assert.ok(ideal.length >= 2 && ideal.every(complete), "ideal cases are separate rows");
  assert.ok(edges.length >= 2 && edges.every(complete), "edge cases are separate rows");
  assert.ok(metrics.length > 0 && metrics.every(complete), "each metric names its tension");
});

test("NFR examples preserve the daily-user unit and the latency condition in their checks", () => {
  const service = new TemplateService();
  const nfr = tableRows(service.getSection(5, true)).find((row) => row[0] === "NF2");
  const thresholds = tableRows(between(service.getSection(8, true), "8.2 Success Thresholds"));
  const workload = thresholds.find((row) => row[0].includes("NF2"));
  assert.ok(nfr && workload);
  const unit = nfr[1].match(/([\d,]+) (daily active|concurrent) users/);
  assert.ok(unit);
  assert.ok(workload[2].includes(`${unit[1]} ${unit[2]} users`));
  assert.match(nfr[1], /NF3/);
  assert.match(workload[2], /NF3/);
  for (const id of ["NF1", "NF3"])
    assert.ok(
      thresholds.some((row) => row[0].includes(id)),
      `${id} has a threshold`,
    );
});

test("the metrics guide checks both NF1 obligations and carries Section 2 KPI units", () => {
  const service = new TemplateService();
  const nfr = tableRows(service.getSectionGuide(5)).find((row) => row[0] === "NF1");
  assert.ok(nfr);
  const concurrency = nfr[1].match(/[\d,]+ concurrent users/)?.[0];
  const seconds = nfr[1].match(/within (\d+) seconds/)?.[1];
  assert.ok(concurrency && seconds);
  const metrics = tableRows(between(service.getSectionGuide(8), "### 8.2 Success Thresholds"));
  assert.ok(metrics.some((row) => row[0].includes("NF1") && row[2].includes(concurrency)));
  assert.ok(metrics.some((row) => row[0].includes("NF1") && row[2] === `≤ ${seconds} seconds`));
  const goals = service.getSectionGuide(2);
  const minutes = goals.match(/under (\d+) minutes/)?.[1];
  const rate = goals.match(/(\d+)% or higher/)?.[1];
  assert.ok(minutes && rate);
  assert.ok(
    metrics.some((row) => /writing time/.test(row[0]) && row[2].includes(`${minutes} minutes`)),
  );
  assert.ok(metrics.some((row) => /context retention/.test(row[0]) && row[2].includes(`${rate}%`)));
});

test("both overview responses distinguish new documents from resume in their own authoring order", () => {
  for (const profile of [ALPS_PROFILE, LITE_ALPS_PROFILE]) {
    const controller = new TemplateController(new TemplateService(profile));
    const response = controller.getAlpsOverview();
    assert.match(response, /alps_document\(action: 'status'/);
    assert.match(response, /New document:/);
    assert.match(response, /Resume:/);
    assert.ok(response.includes(profile.authoringOrder.join(" → ")));
  }
});

test("Section 9 stays a required Full approval unit", () => {
  assert.ok(!ALPS_PROFILE.optionalSections.includes(9));
  assert.ok(ALPS_PROFILE.authoringOrder.includes(9));
  assert.match(new TemplateService().getSectionGuide(9), /required approval unit/);
});
