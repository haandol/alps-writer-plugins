#!/usr/bin/env bun
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COVERAGE_STATUS_LABELS, USER_DECISION_CATEGORIES } from "./adr-impl-review-categories.mjs";
import { renderHtml } from "../skills/report-writer/scripts/render-report.mjs";
import {
  hillNarrativeParagraphs,
  relatedAdrComparisonProse,
  reviewCodeGroups,
} from "./adr-impl-review-prose.mjs";
import { UI, normalizeFindings } from "./adr-impl-review-report.mjs";

/** Fenced code becomes a code block and a run of list lines a list; other text stays prose. */
export function narrativeBlocks(text) {
  const blocks = [];
  const source = String(text ?? "");
  const fence = /^(`{3,}|~{3,})[ \t]*([A-Za-z0-9+#._-]*)[^\n]*\n([\s\S]*?)\n\1[ \t]*$/gm;
  let last = 0;
  const prose = (part) => {
    for (const paragraph of part.split(/\n\s*\n/)) {
      const lines = paragraph.split("\n").filter((line) => line.trim());
      if (!lines.length) continue;
      const items = lines.map((line) => line.match(/^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/));
      if (items.every(Boolean))
        blocks.push({
          list: { ...(items[0][1] ? { ordered: true } : {}), items: items.map((m) => m[2].trim()) },
        });
      else blocks.push(lines.map((line) => line.trim()).join(" "));
    }
  };
  for (const match of source.matchAll(fence)) {
    prose(source.slice(last, match.index));
    blocks.push({ code: { text: match[3], ...(match[2] ? { language: match[2] } : {}) } });
    last = match.index + match[0].length;
  }
  prose(source.slice(last));
  return blocks;
}

const GROUPS = [
  ["fix", "taskFix"],
  ["decide", "taskDecide"],
  ["verify", "taskVerify"],
  ["note", "taskNote"],
];

/**
 * Compose a compact review directly, standard or full: a full review without
 * selected diagrams or human-decision controls needs no audit HTML rewrite.
 * Findings keep their task groups and action fields on the default view, every
 * contract row appears once in its Hill (proven rows folded, the others open),
 * and the coverage summary leads the behavior section. Unsupported rich
 * interactions retain their existing route.
 */
export function standardArticle(data, inputPath) {
  if (!["standard", "full"].includes(data.reviewMode))
    throw new Error("Direct article requires a standard or full review");
  const hills = data.reviewHike.hills;
  const sections = new Set([
    "behavior",
    "findings",
    "limits",
    ...hills.map((_, i) => `flow-${i + 1}`),
  ]);
  const { comprehensionCheck, ...audit } = data;
  const { prGuidance, ...quiz } = comprehensionCheck ?? {};
  if (
    quiz.questions?.some((q) => !sections.has(q.sectionId)) ||
    data.diagramRequirements?.length ||
    data.findings?.some((finding) => USER_DECISION_CATEGORIES.has(finding.category))
  ) {
    throw new Error(
      "Use the rich report composition route for diagrams, unplaced quiz questions or decision controls",
    );
  }
  if (hills.length > 4)
    throw new Error("Use rich report composition to group more than four capabilities by domain");
  const ko = data.language.startsWith("ko");
  const ui = ko ? UI.ko : UI.en;
  const status = ko ? COVERAGE_STATUS_LABELS.ko : {};
  const label = (value) => status[value] || value;
  const input = path.resolve(inputPath);
  const ids = [];
  function evidence(id, title, value, extra = {}) {
    ids.push(id);
    return {
      id,
      label: title,
      source: input,
      excerpt: typeof value === "string" ? value : JSON.stringify(value, null, 2),
      ...extra,
    };
  }
  const lines = (pairs) =>
    pairs
      .filter(([, value]) => typeof value === "string" && value.trim())
      .map(([name, value]) => `${name}: ${value}`)
      .join("\n");
  const context = data.reviewHike.context;
  const capabilities = hills.map((hill) => hill.title).join(ko ? " · " : ", ");
  const hillOf = new Map();
  hills.forEach((hill, index) => hill.contractIds.forEach((id) => hillOf.set(id, index)));
  const counts = (rows) => {
    const order = ["PROVEN", "VIOLATED", "UNVERIFIED", "CONTRADICTED"];
    return order
      .map((name) => [name, rows.filter((row) => row?.status === name).length])
      .filter(([, n]) => n)
      .map(([name, n]) => `${label(name)} ${n}`)
      .join(" · ");
  };
  const coverageSummary = [
    ko
      ? `계약 ${data.contractCoverage.length}개: ${counts(data.contractCoverage)}.`
      : `${data.contractCoverage.length} contracts: ${counts(data.contractCoverage)}.`,
    {
      list: {
        items: hills.map((hill) => {
          const rows = hill.contractIds.map((id) =>
            data.contractCoverage.find((row) => row.contractId === id),
          );
          return `${hill.title} — ${counts(rows)}`;
        }),
      },
    },
  ];
  const behavior = hills.map((hill, index) => {
    const rows = hill.contractIds.map((id) =>
      data.contractCoverage.find((row) => row.contractId === id),
    );
    return {
      id: `flow-${index + 1}`,
      title: hill.title,
      domain: hill.title,
      // The summary line shows plain prose: the claim's first paragraph, never a fence.
      scope: narrativeBlocks(hill.claim).find((block) => typeof block === "string") || hill.title,
      paragraphs: hillNarrativeParagraphs(hill).flatMap(narrativeBlocks),
      evidence: [
        ...rows.map((row) =>
          evidence(
            `contract-${row.contractId}`,
            `${row.contractId} · ${label(row.status)} — ${row.requirement}`,
            lines([
              [ui.implementation, row.implementation],
              [ko ? "근거" : "Evidence", row.evidence],
              [ui.tests, row.tests],
            ]),
            { expanded: row.status !== "PROVEN" },
          ),
        ),
        ...reviewCodeGroups(hill).flatMap((group, groupIndex) =>
          group.codeEvidence.map((code, codeIndex) =>
            evidence(
              `code-${index}-${groupIndex}-${codeIndex}`,
              code.location,
              `${code.content}\n\n${code.explanation}\n${code.tests}`,
            ),
          ),
        ),
      ],
    };
  });
  const findings = normalizeFindings(data, ui);
  const findingGroups = GROUPS.map(([group, title]) => {
    const members = findings.filter((finding) => finding.actionGroup === group);
    if (!members.length) return null;
    return {
      id: `findings-${group}`,
      title: ui[title],
      domain: ko ? "발견 사항" : "Findings",
      scope: ui[title],
      preview:
        group === "note"
          ? ko
            ? "완료를 막지 않는 제안"
            : "Suggestions that do not block completion"
          : group === "fix"
            ? ko
              ? "완료 전에 수정해야 하는 항목"
              : "Must be fixed before completion"
            : ui[title],
      paragraphs: members.flatMap((finding) => [
        finding.summary,
        {
          list: {
            items: [
              [ui.whyItMatters, finding.whyItMatters],
              [ui.expectedBehavior, finding.expectedBehavior],
              [ui.observedBehavior, finding.observedBehavior],
              [ui.requestedChange, finding.requestedChange],
              [ui.editTargets, finding.editTargets],
              [ui.completionCriteria, finding.completionCriteria],
            ]
              .filter(([, value]) => String(value ?? "").trim())
              .map(([name, value]) => `${name}: ${String(value).replace(/\s*\n\s*/g, " ")}`),
          },
        },
      ]),
      evidence: members.flatMap((finding) => [
        evidence(
          `finding-${finding.sourceIndex + 1}`,
          `${finding.summary} — ${ui.technicalEvidence}`,
          lines([
            [ui.category, finding.category],
            [ui.confidence, finding.confidence],
            ["perspective", finding.perspective],
            ["ADR", finding.adrQuote],
            ["code", finding.code],
            [ko ? "근거" : "Evidence", finding.evidence],
            [ui.tests, [finding.test, finding.testResult].filter(Boolean).join(" — ")],
          ]),
        ),
        ...[
          ...new Set(
            finding.contractIds.filter((id) => hillOf.has(id)).map((id) => hillOf.get(id)),
          ),
        ].map((hill) => {
          const contractIds = finding.contractIds.filter((id) => hillOf.get(id) === hill);
          ids.push(`finding-${finding.sourceIndex + 1}-flow-${hill + 1}`);
          return {
            id: `finding-${finding.sourceIndex + 1}-flow-${hill + 1}`,
            label: `${contractIds.join(", ")} — ${hills[hill].title}`,
            source: `#flow-${hill + 1}`,
          };
        }),
      ]),
    };
  }).filter(Boolean);
  const comparison = (data.relatedAdrComparisons || []).map(
    (item) => `${item.title}: ${relatedAdrComparisonProse(item, ko ? "ko" : "en")}`,
  );
  const appendix = [
    data.scope?.length &&
      (ko
        ? `전체 구현 범위: ${data.scope.join(", ")}`
        : `Complete scope: ${data.scope.join(", ")}`),
    ko
      ? `변경 범위: ${data.changeScope?.length ? data.changeScope.join(", ") : "없음"}`
      : `Change scope: ${data.changeScope?.length ? data.changeScope.join(", ") : "none"}`,
    data.metrics &&
      (ko
        ? `리뷰 지표: 실행한 테스트 명령 ${data.metrics.testCommandCount ?? "-"}개, 미검증 위험 ${data.metrics.unverifiedRiskCount ?? "-"}개, 소요 ${data.metrics.elapsedSeconds ?? "-"}초`
        : `Review metrics: ${data.metrics.testCommandCount ?? "-"} test commands, ${data.metrics.unverifiedRiskCount ?? "-"} unverified risks, ${data.metrics.elapsedSeconds ?? "-"} s`),
  ].filter(Boolean);
  const choices = (data.implementationChoices || []).map(
    (choice) => `${choice.choice} — ${choice.whyItMatters}`,
  );
  return {
    title: data.title || (ko ? "구현 검토" : "Implementation review"),
    language: ko ? "ko" : "en",
    purpose: [
      ko
        ? "검토한 구현이 계약을 지키는지, 어떤 증거가 있고 무엇이 남았는지 판단한다."
        : "Assess whether the reviewed implementation honors its contract, using the recorded evidence and remaining gaps.",
    ],
    background: [
      context.intent ||
        (ko ? `검토 대상은 ${capabilities}이다.` : `The review covers ${capabilities}.`),
      ...comparison,
    ],
    summary: [
      `${data.verdict}. ${data.atAGlance.impact}`,
      `${data.atAGlance.action} ${data.atAGlance.risk}`,
    ],
    overview: {
      paragraphs: [
        ...new Set([
          context.summary || context.contracts,
          ...hills.map((hill) => hill.container?.interactions || hill.claim),
        ]),
      ],
    },
    sections: [
      {
        id: "behavior",
        title: ko ? "동작과 검증" : "Behavior and verification",
        domain: "Implementation",
        scope: "Contract-grounded behavior",
        preview: capabilities,
        paragraphs: [
          ...coverageSummary,
          ...[context.preconditions, context.summary && context.contracts]
            .filter(Boolean)
            .flatMap(narrativeBlocks),
        ],
        children: behavior,
      },
      {
        id: "findings",
        title: ko ? "발견 사항" : "Findings",
        domain: "Implementation",
        scope: "Findings and required action",
        preview: data.atAGlance.action,
        paragraphs: findingGroups.length
          ? [data.atAGlance.action]
          : [ko ? "발견 사항 없음." : "No findings."],
        ...(findingGroups.length ? { children: findingGroups } : {}),
      },
      {
        id: "limits",
        title: ko ? "범위와 근거" : "Scope and evidence",
        domain: "Review",
        scope: "Evidence boundaries",
        preview: data.atAGlance.risk,
        paragraphs: [
          ...[data.atAGlance.risk, context.scopeAndRisk, prGuidance]
            .filter(Boolean)
            .flatMap(narrativeBlocks),
          { list: { items: appendix } },
          ...(choices.length ? [{ list: { items: choices } }] : []),
        ],
        // The linked source retains the quiz. Keep its grading key out of visible evidence.
        evidence: [
          evidence("native", ko ? "검토 원본" : "Review source", quiz.questions ? audit : data),
        ],
      },
    ],
    requiredEvidenceIds: ids,
    comprehensionCheck: comprehensionCheck && quiz,
    review: {
      status: "reviewed",
      basis: ko
        ? "검토자가 제공한 판정과 계약별 근거를 검증된 원본에서 구성했다. 최종 문장·화면 확인은 호출자가 수행한다."
        : "Composed from the reviewer's validated verdict and contract evidence. The caller checks final prose and presentation.",
      limitations: data.atAGlance.risk,
    },
  };
}

function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output)
    throw new Error("Usage: adr-impl-review-article.mjs <findings.json> <report.html>");
  const source = path.resolve(input);
  const destination = path.resolve(output);
  if (path.basename(source) !== "findings.json")
    throw new Error("Input must be the validated findings.json");
  if (source === destination) throw new Error("Output must not overwrite findings.json");
  execFileSync(
    process.execPath,
    [
      fileURLToPath(new URL("./adr-impl-review-validate.mjs", import.meta.url)),
      path.dirname(source),
    ],
    { stdio: "pipe" },
  );
  const data = JSON.parse(readFileSync(source, "utf8"));
  writeFileSync(
    destination,
    renderHtml(standardArticle(data, source), { requireOpening: true, requireQuiz: true }),
  );
  process.stdout.write(`wrote ${destination}\n`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
