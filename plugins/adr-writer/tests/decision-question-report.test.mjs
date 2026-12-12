import { test } from "node:test";
import assert from "node:assert/strict";
import { renderHtml, validateReport } from "../skills/report-writer/scripts/render-report.mjs";

// A grouped section of decision questions as references/decision-questions.md
// describes it: each question's report-local ID sits in its visible title.
const node = {
  id: "identity",
  title: "Workspace membership",
  domain: "Identity",
  scope: "Two decisions requiring user input",
  children: [
    {
      id: "decision-1",
      title: "decision-1 — Purpose of invited access",
      domain: "Identity",
      scope: "Who may enter a workspace",
      expanded: true,
      paragraphs: [
        "Explain the purpose and confirm the displayed access contract. Reply using decision-1.",
      ],
    },
    {
      id: "decision-2",
      title: "decision-2 — Resolve membership removal",
      domain: "Identity",
      scope: "The disputed removal rule",
      expanded: true,
      paragraphs: ["Choose between the evidenced removal rules. Reply using decision-2."],
    },
  ],
};

test("a nested question section exposes each requested answer key in rendered body text", () => {
  const report = {
    title: "Decision questions",
    language: "en",
    summary: ["Answer the scoped questions together."],
    sections: [node],
    requiredEvidenceIds: [],
    review: {
      status: "reviewed",
      basis: "Visible-key regression fixture.",
      limitations: "No browser automation.",
    },
  };
  assert.deepEqual(validateReport(report).warnings, []);
  const html = renderHtml(report);
  const visible = html
    .replace(/<script\b[\s\S]*?<\/script>/g, "")
    .replace(/<style\b[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]*>/g, "");
  for (const question of node.children) {
    assert.ok(html.includes(`id="${question.id}" open`));
    assert.ok(visible.includes(question.title), "the ID must appear in its visible question title");
    assert.ok(question.title.includes(question.id));
    assert.ok(visible.includes(`Reply using ${question.id}`));
  }
  assert.equal(new Set(node.children.map((q) => q.id)).size, 2);
});
