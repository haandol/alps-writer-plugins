import assert from "node:assert/strict";
import test from "node:test";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  mkdtempSync,
  rmSync,
  existsSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import {
  validateReport,
  renderHtml,
  renderMarkdown,
} from "../skills/report-writer/scripts/render-report.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (relative) => readFileSync(path.join(ROOT, relative), "utf8");
const sample = () => ({
  title: "A retry keeps one settlement",
  language: "en",
  comprehensionCheck: { excluded: "The user excluded the quiz for this fixture." },
  summary: ["The duplicate path preserves one charge.", "Provider recovery remains unverified."],
  requiredEvidenceIds: ["R1", "T1"],
  review: {
    status: "reviewed",
    basis: "The source contract, executed test, and final explanation were reviewed.",
    limitations: "Provider recovery was not executed.",
  },
  sections: [
    {
      id: "payments",
      title: "Payments",
      domain: "Payments",
      scope: "Repeated settlement requests",
      paragraphs: ["A repeated key returns the stored result."],
      children: [
        {
          id: "settlement",
          title: "Settlement boundary",
          domain: "Payments",
          scope: "One stored completion",
          diagram: {
            source:
              "sequenceDiagram\nparticipant U as Caller\nparticipant P as Settlement\nparticipant S as Stored result\nU->>P: Retry\nP->>S: Read key\nS-->>P: Existing completion\nP-->>U: Same result",
            explanation: "The repeated request returns through the stored-result path.",
          },
          evidence: [
            {
              id: "R1",
              label: "Contract",
              source: "contract.md",
              excerpt: "A completed key is not charged again.",
            },
            {
              id: "T1",
              label: "Executed test",
              source: "test.txt",
              excerpt: "observed charge count: 1",
            },
          ],
        },
      ],
    },
  ],
});

test("the shipped report example passes the CLI with its quiz intact", () => {
  // report-document.md points to this example instead of repeating it inline.
  assert.match(
    read("shared/report-writer/references/report-document.md"),
    /\]\(examples\/report-with-quiz\.json\)/,
  );
  const example = read("shared/report-writer/references/examples/report-with-quiz.json");
  const doc = JSON.parse(example);
  assert.ok(doc.comprehensionCheck.questions.length > 0);
  validateReport(doc, { requireQuiz: true });
  const dir = mkdtempSync(path.join(os.tmpdir(), "report-example-"));
  try {
    const input = path.join(dir, "example.json");
    const output = path.join(dir, "example.html");
    writeFileSync(input, example);
    const result = spawnSync(
      process.execPath,
      [
        path.join(ROOT, "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs"),
        input,
        "--out",
        output,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(output, "utf8"), /Return the recorded result\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("report hierarchy preserves complete evidence and renders HTML/Markdown without dependencies", () => {
  const doc = sample();
  assert.deepEqual(validateReport(doc), {
    nodes: 2,
    evidence: 2,
    warnings: [],
    semanticReview: "reviewed",
  });
  const html = renderHtml(doc),
    markdown = renderMarkdown(doc);
  assert.match(html, /data-report|report-writer-policy/);
  assert.match(html, /data-render-state="pending"/);
  assert.match(html, /window.reportDiagramsReady/);
  assert.match(html, /observed charge count: 1/);
  assert.match(markdown, /## Payments/);
  assert.match(markdown, /### Settlement boundary/);
  assert.match(markdown, /```mermaid/);
  assert.match(markdown, /\[Contract\]\(<contract\.md>\)/);
  assert.match(markdown, /observed charge count: 1/);
  doc.sections[0].children[0].children = [];
  doc.sections[0].children[0].expanded = true;
  assert.equal(validateReport(doc).nodes, 2);
  assert.match(renderHtml(doc), /id="settlement" open/);
});

test("the installed CLI runs through a symlinked project path", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-cli-"));
  try {
    const alias = path.join(temp, "installed-skill");
    symlinkSync(path.join(ROOT, "plugins/adr-writer/skills/report-writer"), alias, "dir");
    const input = path.join(temp, "report.json"),
      output = path.join(temp, "report.html");
    writeFileSync(input, JSON.stringify(sample()));
    const result = spawnSync(
      process.execPath,
      [path.join(alias, "scripts/render-report.mjs"), input, "--out", output],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(output), true, "CLI must create the requested report");
    assert.match(readFileSync(output, "utf8"), /observed charge count: 1/);
    assert.equal(JSON.parse(result.stdout).evidence, 2);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("five peer units, missing evidence and hidden headings fail instead of truncating", () => {
  const tooMany = sample();
  tooMany.sections = Array.from({ length: 5 }, (_, i) => ({
    ...tooMany.sections[0],
    id: `domain-${i}`,
  }));
  assert.throws(() => renderHtml(tooMany), /one to four/);
  const missing = sample();
  missing.requiredEvidenceIds.push("R2");
  assert.throws(() => renderMarkdown(missing), /missing=R2/);
  const duplicate = sample();
  duplicate.sections[0].children[0].evidence[1].id = "R1";
  assert.throws(() => validateReport(duplicate), /unique/);
  const hidden = sample();
  hidden.sections[0].paragraphs = ["## Hidden fifth section"];
  assert.throws(() => validateReport(hidden), /child nodes for headings/);
  const ignored = sample();
  ignored.unlistedFinding = "must not disappear";
  assert.throws(() => validateReport(ignored), /would be lost/);
});

test("semantic paragraphs remain separate without a numeric cap at any reading level", () => {
  const prose = [
    "The caller supplies a request key.",
    "An empty key is rejected before storage access.",
    "A stored result is returned for a completed request.",
    "An unknown outcome requires a provider lookup.",
    "A confirmed failure follows the recovery rule.",
    "The caller receives the final recorded outcome.",
  ];
  for (const paragraphs of [prose, [prose.join("\n\n")]]) {
    const doc = sample();
    doc.purpose = paragraphs;
    doc.background = paragraphs;
    doc.summary = paragraphs;
    doc.sections[0].paragraphs = paragraphs;
    doc.sections[0].children[0].paragraphs = paragraphs;
    assert.equal(validateReport(doc).nodes, 2);
    const html = renderHtml(doc);
    const markdown = renderMarkdown(doc);
    for (const paragraph of prose) {
      assert.equal(html.split(`<p>${paragraph}</p>`).length - 1, 5);
      assert.equal(markdown.split(paragraph).length - 1, 5);
    }
    const tooMany = structuredClone(doc);
    tooMany.sections[0].children = Array.from({ length: 5 }, (_, i) => ({
      id: `child-${i}`,
      title: "Independent scope",
      domain: "Payments",
      scope: "A separate explanation",
      paragraphs: [prose[i]],
    }));
    assert.throws(() => validateReport(tooMany), /one to four/);
  }
  for (const paragraphs of [[""], ["   "], [null], "not an array"]) {
    const doc = sample();
    doc.sections[0].paragraphs = paragraphs;
    assert.throws(() => validateReport(doc), /nonempty strings/);
  }
});

test("supporting evidence does not consume the four explanation branches", () => {
  const doc = sample();
  const parent = doc.sections[0];
  parent.children = Array.from({ length: 4 }, (_, index) => ({
    id: `responsibility-${index}`,
    title: `Responsibility ${index}`,
    domain: "Payments",
    scope: "A distinct responsibility",
    paragraphs: ["Its supported behavior."],
  }));
  parent.evidence = sample().sections[0].children[0].evidence;
  assert.equal(validateReport(doc).nodes, 5);
  assert.ok(renderHtml(doc).includes("observed charge count: 1"));
  parent.children = parent.children.slice(0, 2);
  assert.equal(validateReport(doc).evidence, 2);
});

test("Markdown preserves parent evidence ownership, node anchors and known render failures", () => {
  const doc = sample();
  const parent = doc.sections[0],
    child = parent.children[0];
  parent.evidence = [child.evidence.shift()];
  parent.evidence[0].source = "#settlement";
  child.title = "Request replay";
  child.diagram.source = "unknownDiagram\n```";
  child.diagram.required = false;
  const markdown = renderMarkdown(doc);
  assert.ok(markdown.indexOf("[Contract]") > markdown.indexOf("### Request replay"));
  assert.ok(markdown.includes("**Payments · Evidence**"));
  assert.match(markdown, /<a id="settlement"><\/a>/);
  assert.match(markdown, /\[Contract\]\(<#settlement>\)/);
  assert.match(markdown, /Diagram not rendered/);
  assert.match(markdown, /````mermaid\nunknownDiagram\n```\n````/);
  parent.evidence[0].source = "#missing";
  assert.throws(() => renderHtml(doc), /Unknown report fragment/);
  assert.throws(() => renderMarkdown(doc), /Unknown report fragment/);
});

test("source text cannot execute markup and unsupported diagrams are never labeled rendered", () => {
  const doc = sample();
  doc.title = "<script>alert(1)</script>";
  doc.sections[0].paragraphs = ["<img src=x onerror=alert(1)>"];
  const html = renderHtml(doc);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  const evidence = doc.sections[0].children[0].evidence[0];
  evidence.source = "javascript:alert(1)";
  assert.throws(() => renderHtml(doc), /safe nonempty/);
  evidence.source = "contract.md";
  const diagram = doc.sections[0].children[0].diagram;
  diagram.source = "unknownDiagram\nx";
  assert.throws(() => renderHtml(doc), /required diagram/);
  diagram.required = false;
  assert.match(renderHtml(doc), /data-rendered="false"/);
  doc.review.status = "draft";
  assert.match(renderHtml(doc), /editorial review is not complete/);
});

test("installing both plugins exposes one report skill and one report directive per session event", () => {
  const check = spawnSync(process.execPath, ["scripts/sync-report-skill.mjs", "--check"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-hook-"));
  try {
    let reportSkills = 0;
    const directives = { startup: 0, resume: 0, clear: 0, compact: 0 };
    for (const plugin of ["adr-writer", "alps-writer"]) {
      const base = `plugins/${plugin}`;
      const installedSkill = existsSync(path.join(ROOT, base, "skills/report-writer"));
      assert.equal(installedSkill, plugin === "adr-writer");
      if (installedSkill) reportSkills++;
      const manifest = JSON.parse(read(`${base}/.codex-plugin/plugin.json`));
      const configPath = path.join(ROOT, base, "hooks/hooks.json");
      if (plugin === "alps-writer") {
        assert.equal(manifest.hooks, undefined);
        assert.equal(existsSync(configPath), false, "Claude must not auto-discover a report hook");
        assert.doesNotMatch(JSON.stringify(manifest), /report/i);
        continue;
      }
      assert.equal(manifest.hooks, "./hooks/hooks.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      for (const source of Object.keys(directives)) {
        for (const entry of config.hooks.SessionStart) {
          if (!new RegExp(`^(?:${entry.matcher})$`).test(source)) continue;
          for (const hook of entry.hooks) {
            if (!hook.command.includes("surface-report-context")) continue;
            const out = spawnSync(hook.command, {
              shell: true,
              cwd: temp,
              env: { ...process.env, PLUGIN_ROOT: path.join(ROOT, base) },
              input: JSON.stringify({ hook_event_name: "SessionStart", source }),
              encoding: "utf8",
            });
            assert.equal(out.status, 0, out.stderr);
            const text = JSON.parse(out.stdout).hookSpecificOutput.additionalContext;
            assert.match(text, /Report-writing directive/);
            assert.match(text, /report-writer[/\\]SKILL\.md/);
            assert.doesNotMatch(text, /ADR-first directive/);
            directives[source]++;
          }
        }
      }
    }
    assert.equal(reportSkills, 1);
    assert.deepEqual(directives, { startup: 1, resume: 1, clear: 1, compact: 1 });
    assert.equal(existsSync(path.join(temp, "docs/adr")), false);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("report entrypoints route to the shared English skill without changing native schemas", () => {
  const skill = read("shared/report-writer/SKILL.md");
  assert.match(skill, /editorial-review\.md/);
  assert.match(skill, /format-and-layout\.md/);
  assert.doesNotMatch(skill, /\p{Script=Hangul}/u);
  const editorial = read("shared/report-writer/references/editorial-review.md");
  assert.match(editorial, /latest whole/);
  assert.match(editorial, /High and Medium/);
  assert.match(editorial, /hypothetical/);
  const quantitative = read("shared/report-writer/references/quantitative-claims.md");
  assert.match(quantitative, /6 \/ 8 = 75%/);
  assert.match(editorial, /system being reported/);
  for (const name of [
    "adr-new",
    "adr-review",
    "adr-sync",
    "adr-rollup",
    "adr-impl",
    "adr-impl-review",
    "adr-impl-refactor",
  ])
    assert.match(read(`plugins/adr-writer/skills/${name}/SKILL.md`), /\[report-writer\]/);
  for (const name of ["alps-init", "lite-alps-init", "feature-to-adr"])
    assert.doesNotMatch(read(`plugins/alps-writer/skills/${name}/SKILL.md`), /report-writer/);
});

test("standalone report guidance links and examples resolve within the shipped skill", () => {
  const skillRoot = path.join(ROOT, "plugins/adr-writer/skills/report-writer");
  const visited = new Set();
  const visit = (file) => {
    if (visited.has(file)) return;
    visited.add(file);
    const prose = readFileSync(file, "utf8").replace(/```[^]*?```/g, "");
    for (const [, target] of prose.matchAll(/\[[^\]]+\]\(([^\s)]+)\)/g)) {
      if (/^[a-z]+:/i.test(target)) continue;
      const [relative, fragment] = target.split("#");
      const destination = relative ? path.resolve(path.dirname(file), relative) : file;
      assert.ok(destination.startsWith(skillRoot + path.sep), target);
      assert.ok(existsSync(destination), `${file}: ${target}`);
      if (destination.endsWith(".md")) {
        if (fragment) {
          const headings = [...readFileSync(destination, "utf8").matchAll(/^#+ (.+)$/gm)].map(
            ([, heading]) =>
              heading
                .toLowerCase()
                .replace(/[^\w\s-]/g, "")
                .replace(/\s/g, "-"),
          );
          assert.ok(headings.includes(fragment), `${file}: missing anchor ${target}`);
        }
        visit(destination);
      } else if (destination.endsWith(".json")) {
        const doc = JSON.parse(readFileSync(destination, "utf8"));
        if (destination.includes(`${path.sep}templates${path.sep}`))
          assert.throws(() => validateReport(doc), /Unfilled template placeholders/);
        else assert.equal(validateReport(doc).semanticReview, doc.review.status);
      }
    }
  };
  visit(path.join(skillRoot, "SKILL.md"));
});

test("reports with no diagrams retain their explanation and evidence in both formats", () => {
  for (const diagram of [undefined, null]) {
    const doc = sample();
    doc.sections[0].diagram = diagram;
    doc.sections[0].children[0].diagram = diagram;
    assert.deepEqual(validateReport(doc), {
      nodes: 2,
      evidence: 2,
      warnings: [],
      semanticReview: "reviewed",
    });
    const html = renderHtml(doc),
      markdown = renderMarkdown(doc);
    assert.match(html, /A repeated key returns the stored result/);
    assert.match(html, /observed charge count: 1/);
    assert.doesNotMatch(html, /<figure/);
    assert.match(markdown, /Settlement boundary/);
    assert.match(markdown, /observed charge count: 1/);
    assert.doesNotMatch(markdown, /```mermaid/);
    doc.requiredEvidenceIds.push("missing");
    for (const render of [validateReport, renderHtml, renderMarkdown])
      assert.throws(() => render(doc), /Evidence coverage mismatch/);
  }
});

test("the CLI delivers diagram-free reports and preserves files on invalid evidence", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-optional-figures-"));
  try {
    const input = path.join(temp, "report.json"),
      output = path.join(temp, "report.out"),
      cli = path.join(ROOT, "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs");
    const doc = sample();
    delete doc.sections[0].children[0].diagram;
    const run = (format) =>
      spawnSync(process.execPath, [cli, input, "--out", output, "--format", format], {
        encoding: "utf8",
      });
    for (const [format, render] of [
      ["html", renderHtml],
      ["markdown", renderMarkdown],
    ]) {
      writeFileSync(input, JSON.stringify(doc));
      const result = run(format);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(readFileSync(output, "utf8"), render(doc));
      doc.requiredEvidenceIds.push("missing");
      writeFileSync(input, JSON.stringify(doc));
      const rejected = run(format);
      assert.equal(rejected.status, 2);
      assert.match(rejected.stderr, /Evidence coverage mismatch/);
      assert.equal(
        readFileSync(output, "utf8"),
        render({ ...doc, requiredEvidenceIds: ["R1", "T1"] }),
      );
      rmSync(output);
      assert.equal(run(format).status, 2);
      assert.equal(existsSync(output), false);
      doc.requiredEvidenceIds.pop();
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("CLI and API preserve output and diagnostics for optional figures at any depth", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-figure-parity-"));
  try {
    const input = path.join(temp, "report.json"),
      output = path.join(temp, "report.out"),
      cli = path.join(ROOT, "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs");
    const diagrams = [
      undefined,
      null,
      { source: "flowchart TD\nU[Caller] --> P[Payments]" },
      { source: "sequenceDiagram\nCaller->>Payments: Request" },
      { source: "unknownDiagram\nx", required: false },
      { source: "unknownDiagram\nx", required: true },
      { source: "unknownDiagram\nx" },
    ];
    for (const diagram of diagrams) {
      for (const depth of [0, 1]) {
        const doc = sample();
        delete doc.sections[0].children[0].diagram;
        const node = depth === 0 ? doc.sections[0] : doc.sections[0].children[0];
        node.diagram = diagram && { ...diagram, explanation: "The caller reaches payments." };
        writeFileSync(input, JSON.stringify(doc));
        const invalid = diagram?.source.startsWith("unknownDiagram") && diagram.required !== false;
        const warnings = diagram?.required === false ? 1 : 0;
        for (const [format, render] of [
          ["html", renderHtml],
          ["markdown", renderMarkdown],
        ]) {
          writeFileSync(output, "Previous report");
          const result = spawnSync(
            process.execPath,
            [cli, input, "--out", output, "--format", format],
            { encoding: "utf8" },
          );
          if (invalid) {
            for (const check of [validateReport, render])
              assert.throws(() => check(doc), /required diagram: No diagram type detected/);
            assert.equal(result.status, 2);
            assert.match(result.stderr, /required diagram: No diagram type detected/);
            assert.equal(readFileSync(output, "utf8"), "Previous report");
          } else {
            const validation = validateReport(doc);
            assert.equal(validation.warnings.length, warnings);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(readFileSync(output, "utf8"), render(doc));
            // The CLI also resolves local evidence from the delivered file's directory.
            assert.deepEqual(JSON.parse(result.stdout), {
              output,
              ...validateReport(doc, { baseDir: path.dirname(output) }),
            });
            if (warnings) assert.match(render(doc), /Diagram not rendered/);
          }
        }
      }
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

const TEMPLATE = "shared/report-writer/templates/report.json";
/** Fill every placeholder the way an author would, keeping the template's shape. */
function filledTemplate() {
  const doc = JSON.parse(read(TEMPLATE).replace(/\{\{[^{}]*\}\}/g, "Filled text"));
  doc.language = "ko";
  doc.overview.diagram.source = "flowchart LR\n  A[Part one] --> B[Answer]";
  doc.sections[0].diagram.source = "flowchart LR\n  A[Input] --> B[Rule]";
  doc.sections[0].evidence[0].source = "notes.md";
  const quiz = doc.comprehensionCheck.questions[0];
  quiz.correctOptionId = "B";
  quiz.options.forEach((option, i) => (option.text = `Distinct option ${i}`));
  return doc;
}

test("the shipped template is refused until every placeholder is filled", () => {
  const raw = JSON.parse(read(TEMPLATE));
  assert.throws(() => validateReport(raw), /Unfilled template placeholders/);
  const partly = filledTemplate();
  partly.sections[0].children[0].paragraphs[0] = "Input {{example}} stays";
  assert.throws(() => validateReport(partly), /part-one-detail\.paragraphs\[0\]/);
  const doc = filledTemplate();
  assert.equal(validateReport(doc).nodes, 3);
  const quizless = filledTemplate();
  quizless.comprehensionCheck.questions[0].question = "Which {{case}} applies?";
  assert.throws(() => validateReport(quizless), /comprehensionCheck\.questions\[0\]\.question/);
  delete quizless.comprehensionCheck;
  assert.doesNotThrow(() => validateReport(quizless), "deleting the optional quiz slot is valid");
  const evidence = filledTemplate();
  evidence.sections[0].evidence[0].excerpt = "template: {{ name }}";
  assert.doesNotThrow(() => validateReport(evidence), "literal evidence may contain braces");
});

test("the fixed Overview follows the answer and maps every top-level section", () => {
  const doc = filledTemplate();
  doc.sections[0].title = "First part";
  doc.sections[0].preview = "Why the first part decides the answer.";
  doc.sections.push({
    id: "part-two",
    title: "Second part",
    domain: "Filled text",
    scope: "The second part",
    paragraphs: ["The second part explains its own rule."],
  });
  const html = renderHtml(doc);
  const at = (needle) => html.indexOf(needle);
  assert.ok(at('class="report-answer"') < at('id="overview"'));
  assert.ok(at('id="overview"') < at('id="part-one"'));
  assert.match(html, /<section class="report-overview" id="overview"><h2>전체 그림<\/h2>/);
  assert.match(
    html,
    /<ol class="reading-map"><li><a href="#part-one">First part<\/a><span class="branch-preview">Why the first part decides the answer\.<\/span><\/li><li><a href="#part-two">Second part<\/a><span class="branch-preview">The second part<\/span>/,
  );
  assert.doesNotMatch(html, /<nav aria-label="Domains">/, "the reading map replaces the link bar");
  assert.match(html, /mermaid/, "an Overview figure loads the diagram runtime");
  const markdown = renderMarkdown(doc);
  assert.ok(markdown.indexOf("## 전체 그림") > markdown.indexOf("Filled text"));
  assert.match(
    markdown,
    /^1\. \[First part\]\(#part-one\) — Why the first part decides the answer\.$/m,
  );
  assert.match(markdown, /^2\. \[Second part\]\(#part-two\)/m);
  doc.language = "en";
  assert.match(renderHtml(doc), /<h2>Overview<\/h2>/);
});

test("the authoring CLI requires a complete opening in HTML and Markdown and preserves earlier output on failure", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "new-report-"));
  try {
    const cli = path.join(
      ROOT,
      "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs",
    );
    const input = path.join(temp, "source.json");
    const output = path.join(temp, "report");
    for (const format of ["html", "markdown"]) {
      const run = () =>
        spawnSync(
          process.execPath,
          [cli, input, "--new-report", "--format", format, "--out", output],
          { encoding: "utf8" },
        );
      const doc = JSON.parse(
        read("shared/report-writer/references/examples/report-with-quiz.json"),
      );
      writeFileSync(input, JSON.stringify(doc));
      const result = run();
      assert.equal(result.status, 0, result.stderr);
      const rendered = readFileSync(output, "utf8");
      const parts = [
        doc.purpose[0],
        doc.background[0],
        doc.summary[0],
        doc.overview.paragraphs[0],
        doc.sections[0].title,
      ];
      let pos = -1;
      for (const part of parts) {
        const next = rendered.indexOf(part, pos + 1);
        assert.ok(next > pos, `missing or out of order: ${part}`);
        pos = next;
      }

      delete doc.overview;
      writeFileSync(input, JSON.stringify(doc));
      const rejected = run();
      assert.equal(rejected.status, 2);
      assert.match(rejected.stderr, /missing: overview/);
      assert.equal(readFileSync(output, "utf8"), rendered);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("legacy reports without an Overview keep their link bar, and the anchor is reserved", () => {
  const legacy = sample();
  assert.match(renderHtml(legacy), /<nav aria-label="Domains">/);
  assert.doesNotMatch(renderHtml(legacy), /<section class="report-overview"/);
  const clash = filledTemplate();
  clash.sections[0].id = "overview";
  assert.throws(() => validateReport(clash), /unique safe node identifiers/);
  const quiz = filledTemplate();
  assert.throws(() => {
    quiz.overview.paragraphs = ["- a list item"];
    validateReport(quiz);
  }, /overview\.paragraphs\[0\]: use a list block/);
});

test("report guidance makes the template, plan and style the common authoring path", () => {
  const skill = read("shared/report-writer/SKILL.md");
  for (const phrase of [
    /Plan the reading path/,
    /templates\/report\.json/,
    /Never hand-write the\s+page shell/,
    /writing-style\.md/,
    /reading-path\.md/,
  ])
    assert.match(skill, phrase);
  const style = read("shared/report-writer/references/writing-style.md");
  assert.match(style, /`~다` form/);
  const plan = read("shared/report-writer/references/reading-path.md");
  assert.match(plan, /never as a report section,\s+companion file or approval record/);
  assert.match(plan, /\| Core answer \(summary\)/);
});

test("authors choose tables, lists and code inside a section without consuming branch slots", () => {
  const doc = filledTemplate();
  const rows = Array.from({ length: 7 }, (_, i) => [
    `Input ${i}`,
    i % 2 ? "measured" : "unmeasured",
  ]);
  doc.sections[0].paragraphs = [
    "The rule opens with prose.",
    { table: { caption: "Before and after <fix>", headers: ["Input", "Result | state"], rows } },
    { list: { ordered: true, items: ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"] } },
    { code: { language: "python", text: "if total is None:\n    return '{{ kept }}'" } },
  ];
  const summary = validateReport(doc);
  assert.equal(summary.nodes, 3, "blocks never become explanation branches");
  const html = renderHtml(doc);
  assert.match(
    html,
    /<div class="table-wrap" role="region" tabindex="0" aria-label="Before and after &lt;fix&gt;"><table><caption>/,
  );
  assert.equal((html.match(/<tbody>[\s\S]*?<\/tbody>/)[0].match(/<tr>/g) ?? []).length, 7);
  assert.match(html, /<ol class="body-list"><li>First<\/li>/);
  assert.match(html, /<pre class="body-code"><code data-language="python">if total is None:/);
  const markdown = renderMarkdown(doc);
  assert.match(markdown, /^\| Input \| Result \\\| state \|$/m);
  assert.match(markdown, /^\| --- \| --- \|$/m);
  assert.match(markdown, /^6\. Sixth$/m);
  assert.match(markdown, /```python\nif total is None:/);

  for (const [block, message] of [
    [{ table: { headers: ["A", "B"], rows: [["only one"]] } }, /one text cell per header/],
    [{ list: { items: [] } }, /list\.items requires at least 1/],
    [
      { table: { headers: ["A"], rows: [["x"]] }, list: { items: ["y"] } },
      /exactly one of table, list or code/,
    ],
    [{ chart: {} }, /exactly one of table, list or code/],
    [{ table: { headers: ["{{column}}"], rows: [["x"]] } }, /Unfilled template placeholders/],
  ]) {
    const bad = filledTemplate();
    bad.sections[0].paragraphs = [block];
    assert.throws(() => validateReport(bad), message);
  }
});

test("a Markdown-only report needs no quiz and Markdown never shows quiz questions or answers", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-markdown-no-quiz-"));
  try {
    const cli = path.join(
      ROOT,
      "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs",
    );
    const input = path.join(temp, "report.json"),
      output = path.join(temp, "report.md");
    const quizless = sample();
    delete quizless.comprehensionCheck;
    writeFileSync(input, JSON.stringify(quizless));
    const markdownOnly = spawnSync(
      process.execPath,
      [cli, input, "--out", output, "--format", "markdown"],
      { encoding: "utf8" },
    );
    assert.equal(markdownOnly.status, 0, markdownOnly.stderr);
    assert.match(readFileSync(output, "utf8"), /^# /);
    const html = spawnSync(process.execPath, [cli, input, "--out", path.join(temp, "r.html")], {
      encoding: "utf8",
    });
    assert.equal(html.status, 2, "HTML still requires the quiz or an exclusion record");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  const withQuiz = JSON.parse(
    read("shared/report-writer/references/examples/report-with-quiz.json"),
  );
  const question = withQuiz.comprehensionCheck.questions[0];
  const markdown = renderMarkdown(withQuiz);
  assert.ok(!markdown.includes(question.question), "the question text stays out of Markdown");
  assert.ok(
    !markdown.includes(question.explanation),
    "the answer explanation stays out of Markdown",
  );
  for (const option of question.options) {
    assert.ok(!markdown.includes(option.feedback));
    assert.ok(!markdown.includes(option.text), "the choices stay out of Markdown");
  }
  assert.match(renderHtml(withQuiz), /<article class="quiz"/);
});

test("report guidance limits the required quiz and its exclusion record to HTML reports", () => {
  const guide = (file) => read(`shared/report-writer/${file}`);
  const files = [
    "SKILL.md",
    "templates/report.json",
    ...readdirSync(path.join(ROOT, "shared/report-writer/references"))
      .filter((name) => name.endsWith(".md"))
      .map((name) => `references/${name}`),
  ];
  const stale =
    /quiz-free report requires|is required: the CLI renderer refuses a report without it|Required quiz within the reader level limit|contract: at least one question|The quiz is required\.|Every report includes a quiz|Include a core-content quiz in every report/;
  for (const file of files) {
    assert.doesNotMatch(guide(file), stale, `${file} still requires a quiz outside HTML`);
  }
  // The two sentences that set the rule stay scoped to HTML.
  assert.match(guide("SKILL.md"), /An HTML report requires the quiz\./);
  assert.match(
    guide("references/comprehension.md"),
    /^Every HTML report includes a quiz of at least one question on its core content\./m,
  );
  assert.match(
    guide("references/review-results.md"),
    /an HTML report carries at least one question within the reader level’s limit\s+unless the user explicitly excluded them, and a report delivered only as Markdown or plain text\s+carries none\./,
  );
  assert.match(
    guide("references/comprehension.md"),
    /`comprehensionCheck` is required for HTML: the CLI renderer refuses an HTML report\s+without it/,
  );
  assert.match(
    guide("references/comprehension.md"),
    /A report delivered\s+only as Markdown or plain text has no prepared questions: prepare them in the\s+conversation under the same question rules, present them one at a time, and never\s+add them to the delivered file\. Accept one of the question's\s+four choices\./,
  );
  assert.match(
    guide("references/report-document.md"),
    /a report delivered only as Markdown or plain text omits `comprehensionCheck`/,
  );
  assert.match(
    guide("SKILL.md"),
    /For a Markdown file, omit\s+`comprehensionCheck` and render with `--format markdown`; for plain text shown only in the\s+conversation or terminal, write it there without the renderer or a file, keeping the fixed\s+headings and reading order\./,
  );
  assert.match(
    guide("SKILL.md"),
    /plain text written without it uses the same fixed headings in that order,\s+localized as \[format and layout\]\(references\/format-and-layout\.md#plain-text-delivery\) lists\./,
  );
  assert.match(
    guide("references/format-and-layout.md"),
    /## Plain-text delivery[\s\S]*`Purpose`, `Context`, the core answer, `Overview`[\s\S]*In a Korean report the fixed headings are `목표`, `배경` and `전체 그림`\./,
  );
});

test("the CLI requires a quiz unless the user excluded it, and renders the exclusion without one", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-quiz-required-"));
  try {
    const cli = path.join(
      ROOT,
      "plugins/adr-writer/skills/report-writer/scripts/render-report.mjs",
    );
    const input = path.join(temp, "report.json"),
      output = path.join(temp, "report.html");
    const run = (doc) => {
      writeFileSync(input, JSON.stringify(doc));
      return spawnSync(process.execPath, [cli, input, "--out", output], { encoding: "utf8" });
    };
    const missing = sample();
    delete missing.comprehensionCheck;
    const refused = run(missing);
    assert.equal(refused.status, 2);
    assert.match(
      refused.stderr,
      /needs comprehensionCheck with questions within the reader level limit/,
    );
    assert.doesNotThrow(() => validateReport(missing), "the API leaves enforcement to callers");
    const blank = sample();
    blank.comprehensionCheck = { excluded: "  " };
    assert.match(run(blank).stderr, /excluded must state the user's exclusion request/);
    const excluded = run(sample());
    assert.equal(excluded.status, 0, excluded.stderr);
    assert.doesNotMatch(readFileSync(output, "utf8"), /<article class="quiz">/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

// Reports keep no reader profile: they start at the beginner level unless the
// current request names another one, and no shipped copy reads past sessions or
// stores reader information. These guards fail if a retired profile file, path
// or default comes back through a merge or a stale copy.
const REPORT_TREES = [
  "shared/report-writer",
  "plugins/adr-writer/skills/report-writer",
  "plugins/ontology-writer/skills/report-writer",
];
const treeFiles = (relative) =>
  readdirSync(path.join(ROOT, relative), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)));

test("no report-writer copy reads past sessions or stores a reader profile", () => {
  for (const tree of REPORT_TREES) {
    for (const file of treeFiles(tree)) {
      assert.doesNotMatch(file, /reader-profile/, `${file}: retired reader-profile file`);
      assert.doesNotMatch(
        read(file),
        /reader-profile|\.agents\/report-writer|CLAUDE_CONFIG_DIR|CODEX_HOME/,
        `${file}: session reading or reader-profile storage`,
      );
    }
  }
});

test("no plugin guidance still points at the retired reader profile", () => {
  for (const tree of [
    "plugins/adr-writer/references",
    "plugins/adr-writer/agents",
    "plugins/adr-writer/skills",
    "plugins/ontology-writer/references",
    "plugins/ontology-writer/skills",
  ])
    for (const file of treeFiles(tree).filter((name) => name.endsWith(".md")))
      assert.doesNotMatch(read(file), /reader[- ]profile/i, `${file}: retired reader profile`);
});

test("reports default to the beginner level within the three quiz levels", async () => {
  const { questionLimit } = await import("../skills/report-writer/scripts/comprehension.mjs");
  for (const tree of REPORT_TREES) {
    const skill = read(`${tree}/SKILL.md`);
    const calibrate = skill.slice(
      skill.indexOf("0. **Calibrate to the reader.**"),
      skill.indexOf("1. **Plan the reading path.**"),
    );
    assert.match(calibrate, /`beginner` level unless the current\s+request names another/);
    assert.doesNotMatch(calibrate, /scripts\//, `${tree}: calibration runs no script`);

    const levels = [...read(`${tree}/references/explanation-design.md`).matchAll(/^\| `(\w+)` /gm)];
    assert.deepEqual(
      levels.map((match) => match[1]),
      ["beginner", "intermediate", "expert"],
    );
    assert.deepEqual(
      levels.map((match) => questionLimit(match[1])),
      [10, 6, 5],
    );

    const template = JSON.parse(read(`${tree}/templates/report.json`));
    assert.equal(template.comprehensionCheck.readerLevel, "beginner");
    const example = JSON.parse(read(`${tree}/references/examples/report-with-quiz.json`));
    assert.equal(example.comprehensionCheck.readerLevel, "beginner");
  }
  assert.match(
    read("plugins/adr-writer/skills/adr-impl-review/references/artifact-example.md"),
    /"comprehensionCheck": \{\s*"readerLevel": "beginner"/,
  );
});

test("report skill sync treats files the shared source lacks as drift and removes them from plugin copies", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "report-sync-"));
  try {
    for (const tree of ["scripts/sync-report-skill.mjs", ...REPORT_TREES])
      cpSync(path.join(ROOT, tree), path.join(temp, tree), { recursive: true });
    const sync = (...args) =>
      spawnSync(process.execPath, [path.join(temp, "scripts/sync-report-skill.mjs"), ...args], {
        cwd: temp,
        encoding: "utf8",
      });
    assert.equal(sync("--check").status, 0);

    const stale = path.join(
      temp,
      "plugins/ontology-writer/skills/report-writer/scripts/old/stale.mjs",
    );
    mkdirSync(path.dirname(stale), { recursive: true });
    writeFileSync(stale, "export {};\n");
    writeFileSync(path.join(temp, "plugins/adr-writer/skills/report-writer/.DS_Store"), "");
    const drift = sync("--check");
    assert.equal(drift.status, 1);
    assert.match(drift.stderr, /scripts\/old\/stale\.mjs is not in shared\/report-writer/);
    assert.doesNotMatch(drift.stderr, /\.DS_Store/);

    assert.equal(sync().status, 0);
    assert.equal(existsSync(stale), false);
    assert.equal(existsSync(path.dirname(stale)), false, "the emptied directory is pruned");
    assert.equal(sync("--check").status, 0);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
