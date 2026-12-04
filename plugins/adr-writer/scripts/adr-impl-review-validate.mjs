#!/usr/bin/env bun
import { questionLimit } from "../skills/report-writer/scripts/comprehension.mjs";
import { reviewCodeGroups } from "./adr-impl-review-prose.mjs";

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CATEGORY_NAMES,
  COVERAGE_STATUS_LABELS,
  VERDICT_NAMES,
} from "./adr-impl-review-categories.mjs";
import {
  indexReviewDiagrams,
  mermaidBlocks,
  parseMermaid,
  proseLines,
  normalizeDiagramType,
} from "./adr-impl-review-diagrams.mjs";

const ALLOWED_VERDICTS = VERDICT_NAMES;
const ALLOWED_CATEGORIES = CATEGORY_NAMES;
const ALLOWED_MODES = new Set(["standard", "full"]);
const ALLOWED_PERSPECTIVES = new Set(["necessity", "sufficiency", "both"]);
const ALLOWED_CONFIDENCE = new Set(["high", "medium", "low"]);
const ALLOWED_COVERAGE_STATUSES = new Set(["PROVEN", "VIOLATED", "UNVERIFIED", "CONTRADICTED"]);
const ALLOWED_HILL_SLICE_TYPES = new Set(["user-flow", "logical-capability", "bounded-context"]);
const ALLOWED_CODE_EVIDENCE_KINDS = new Set(["diff", "excerpt"]);
const REVIEW_CONTEXT_FIELDS = ["intent", "preconditions", "contracts", "scopeAndRisk"];
const CONTAINER_FIELDS = ["responsibility", "interactions", "outcome"];
const EDUCATION_FIELDS = ["claim", "workedExample", "counterexample", "assessment"];
const COMPONENT_FIELDS = ["name", "responsibility", "implementation", "verification"];
const CODE_EVIDENCE_FIELDS = ["kind", "location", "content", "explanation", "tests"];
const ALLOWED_DIAGNOSTIC_STATUSES = new Set(["CLEAR", "ISSUE", "UNVERIFIED"]);
const DIAGNOSTIC_FIELDS = ["contractCompleteness", "testSufficiency", "necessity"];
const REQUIRED_REPORT_TEXT = [
  "# ADR implementation review",
  "## At a glance",
  "## Review mode",
  "## Scope",
  "## Context",
  "## Findings",
  "## ADR contract coverage",
  "## Notable implementation choices",
  "## Tests",
  "## Residual risks",
];
const REQUIRED_EXPLANATION_FIRST_HEADING = "## Context";
const REQUIRED_REPAIR_TEXT = [
  "## Repair guide",
  "Files and symbols to change:",
  "Scope not to touch:",
  "Completion criteria:",
  "Needs confirmation:",
];
const PASS_ADVISORY_CATEGORIES = new Set(["Refactor"]);

function usage(message) {
  if (message) process.stderr.write(`adr-impl-review-validate: ${message}\n`);
  process.stderr.write(
    "Usage: bun adr-impl-review-validate.mjs <artifact-dir> | --contract-rows <adr-path> [--compact] [--changed-since <base>]\n",
  );
  process.exit(2);
}

function readJson(file, errors) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    errors.push(`${path.basename(file)} is not valid JSON: ${error.message}`);
    return null;
  }
}

function resolveArtifact(baseDir, value) {
  if (!value || typeof value !== "string") return null;
  return path.isAbsolute(value) ? value : path.resolve(baseDir, value);
}

function stripFencedBlocks(source) {
  return proseLines(source)
    .map((line) => line.value)
    .join("\n");
}

/**
 * Escape authored headings before using them in section-boundary expressions.
 * Subject-specific headings stay flexible without letting punctuation alter validation.
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Read human-facing section order while ignoring headings inside fenced examples.
 * The validator uses this order to keep ADR intent before narrative and evidence.
 */
function topLevelHeadings(source) {
  return stripFencedBlocks(source).match(/^## .+$/gm) ?? [];
}

function sectionBody(source, headingPattern, stopPattern) {
  const lines = stripFencedBlocks(source).split(/\r?\n/);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start < 0) return "";
  const body = [];
  for (let index = start + 1; index < lines.length; index++) {
    if (stopPattern.test(lines[index])) break;
    body.push(lines[index]);
  }
  return body.join("\n").trim();
}

function rawSectionBody(source, headingText) {
  const lines = String(source ?? "").split(/\r?\n/);
  const prose = new Set(proseLines(source).map((line) => line.index));
  const start = lines.findIndex((line, index) => prose.has(index) && line.trim() === headingText);
  if (start < 0) return "";
  const body = [];
  for (let index = start + 1; index < lines.length; index++) {
    if (prose.has(index) && /^##\s+/.test(lines[index])) break;
    body.push(lines[index]);
  }
  return body.join("\n").trim();
}

// Lines that start another block and so end a bullet's lazy continuation.
const BLOCK_START = /^(?:#{1,6}\s|\d+[.)]\s|>|<!--|```|~~~)/;

function topLevelBullets(source) {
  const bullets = [];
  let current = null;
  let blank = false;
  for (const line of source.split(/\r?\n/)) {
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (current) bullets.push(current);
      current = bullet[1].trim();
      blank = false;
      continue;
    }
    if (!line.trim()) {
      blank = true;
      continue;
    }
    // An indented line continues the item; so does an unindented one directly
    // after it (a CommonMark lazy continuation line), unless it starts a block.
    if (current && (/^\s{2,}\S/.test(line) || (!blank && !BLOCK_START.test(line.trim())))) {
      current += ` ${line.trim()}`;
      blank = false;
      continue;
    }
    if (current) {
      bullets.push(current);
      current = null;
    }
    blank = false;
  }
  if (current) bullets.push(current);
  return bullets;
}

function markdownTableCells(line) {
  if (!/^ {0,3}\S/.test(line)) return null;
  const text = line.trim();
  if (/^(?:[-*+]\s+|\d+[.)]\s+|#{1,6}\s+|>)/.test(text)) return null;
  const cells = [];
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "\\") {
      index += 1;
    } else if (text[index] === "|") {
      cells.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }
  if (cells.length === 0) return null;
  cells.push(text.slice(start).trim());
  if (cells[0] === "") cells.shift();
  if (cells.at(-1) === "") cells.pop();
  return cells;
}

/**
 * Account for bullets and table data rows in document order, excluding table headings.
 * A table's source basis joins trimmed cells with " | ", preserving requirement and
 * observable-evidence text (including Markdown escapes) for exact coverage comparison.
 */
function requirementRows(source) {
  const lines = source.split(/\r?\n/);
  const rows = [];
  let bulletStart = 0;
  for (let index = 0; index < lines.length - 1; index++) {
    const header = markdownTableCells(lines[index]);
    const separator = markdownTableCells(lines[index + 1]);
    if (
      !header?.length ||
      header.length !== separator?.length ||
      !separator.every((cell) => /^:?-{3,}:?$/.test(cell))
    ) {
      continue;
    }
    rows.push(...topLevelBullets(lines.slice(bulletStart, index).join("\n")));
    index += 2;
    for (; index < lines.length; index++) {
      const cells = markdownTableCells(lines[index]);
      if (!cells?.length) break;
      rows.push(cells.join(" | "));
    }
    bulletStart = index;
    index -= 1;
  }
  rows.push(...topLevelBullets(lines.slice(bulletStart).join("\n")));
  return rows;
}

function resolveAdrPath(artifactDir, value) {
  if (!value || typeof value !== "string") return null;
  if (path.isAbsolute(value)) return value;
  const cwdPath = path.resolve(process.cwd(), value);
  if (existsSync(cwdPath)) return cwdPath;
  return path.resolve(artifactDir, value);
}

export function expectedContractRows(artifactDir, adrValue, errors) {
  const adrPath = resolveAdrPath(artifactDir, adrValue);
  if (!adrPath || !existsSync(adrPath)) {
    errors.push(
      `findings.json adr does not resolve to an existing file: ${adrValue ?? "(missing)"}`,
    );
    return [];
  }

  let source;
  try {
    source = readFileSync(adrPath, "utf8");
  } catch (error) {
    errors.push(`cannot read the ADR at ${adrPath}: ${error.message}`);
    return [];
  }
  return contractRowsFromSource(source, errors);
}

const REQUIREMENT_CONTRACT_HEADING = /^### Requirement contract\s*$/i;

/** The Decision section's own text, before its first subsection. */
function decisionCoreText(source) {
  return sectionBody(source, /^## Decision\s*$/i, /^##\s+/)
    .split(/^###\s+/m)[0]
    .trim();
}

/** Whether the ADR keeps its requirement rows under the heading the extractor reads. */
export function hasRequirementContractHeading(source) {
  return stripFencedBlocks(source)
    .split(/\r?\n/)
    .some((line) => REQUIREMENT_CONTRACT_HEADING.test(line));
}

/** `D0` for the Decision, then `R1..Rn` from `### Requirement contract` in source order. */
export function contractRowsFromSource(source, errors) {
  if (!decisionCoreText(source)) {
    errors.push("ADR Decision section must contain reviewable text");
    return [];
  }
  const requirementContract = sectionBody(
    source,
    REQUIREMENT_CONTRACT_HEADING,
    /^### (?!#)|^##\s+/,
  );
  return [
    { contractId: "D0", adrBasis: "Decision" },
    ...requirementRows(requirementContract).map((adrBasis, index) => ({
      contractId: `R${index + 1}`,
      adrBasis,
    })),
  ];
}

/** The stderr warning printed when only `D0` can be extracted for that reason. */
export const MISSING_CONTRACT_HEADING_WARNING =
  "warning: requirement-contract-missing — no `### Requirement contract` heading, so only D0 was extracted. " +
  "Requirement rows written under another heading are not tracked one by one, and the review would have to " +
  "expand the whole ADR into obligations. Move the rows under `### Requirement contract` (a presentation-only " +
  "ADR edit through the owning ADR workflow) before reviewing; a report-only review records this limit instead.";

const normalizedText = (text) => String(text).replace(/\s+/g, " ").trim();

/**
 * Mark each current row `changed` or `unchanged` against the ADR at `base`. Rows match
 * by whitespace-normalized text, so a row that only moved stays unchanged; `D0`
 * follows the Decision's own text. An ADR absent at `base` marks every row changed.
 */
export function rowChanges(currentSource, baseSource) {
  const errors = [];
  const now = contractRowsFromSource(currentSource, errors);
  if (errors.length) return { errors };
  if (baseSource === null) return { rows: now.map((row) => ({ ...row, change: "changed" })) };
  const pool = new Map();
  for (const row of contractRowsFromSource(baseSource, []).slice(1)) {
    const key = normalizedText(row.adrBasis);
    pool.set(key, (pool.get(key) ?? 0) + 1);
  }
  const decisionSame =
    normalizedText(decisionCoreText(currentSource)) ===
    normalizedText(decisionCoreText(baseSource));
  return {
    rows: now.map((row) => {
      if (row.contractId === "D0")
        return { ...row, change: decisionSame ? "unchanged" : "changed" };
      const key = normalizedText(row.adrBasis);
      if (!pool.get(key)) return { ...row, change: "changed" };
      pool.set(key, pool.get(key) - 1);
      return { ...row, change: "unchanged" };
    }),
  };
}

/** The ADR's text at the merge-base of HEAD and `base`, null when absent there. */
function adrAtBase(adrPath, base, errors) {
  const directory = path.dirname(adrPath);
  const git = (args) =>
    spawnSync("git", ["-c", "core.quotePath=false", ...args], { cwd: directory, encoding: "utf8" });
  const top = git(["rev-parse", "--show-toplevel"]);
  const mergeBase = git(["merge-base", "HEAD", base]);
  if (top.status !== 0 || mergeBase.status !== 0) {
    errors.push(
      `cannot find the merge-base of HEAD and ${base}; name an existing branch or commit, or check every row`,
    );
    return undefined;
  }
  const relative = path
    .relative(top.stdout.trim(), path.resolve(adrPath))
    .split(path.sep)
    .join("/");
  const shown = git(["show", `${mergeBase.stdout.trim()}:${relative}`]);
  return shown.status === 0 ? shown.stdout : null;
}

/** The longest label a compact contract row keeps of its requirement. */
const COMPACT_LABEL_CHARS = 80;

/**
 * One line per contract row: its ID and the start of its requirement. Reviewers read
 * the full ADR anyway, so the label only lets them recognise the row; an empty
 * `adrBasis` is filled from the ADR by the materializer.
 */
export function compactContractRows(rows) {
  return rows
    .map(({ contractId, adrBasis }) => {
      const requirement = adrBasis.split(" | ")[0].replace(/\s+/g, " ").trim();
      const label =
        requirement.length > COMPACT_LABEL_CHARS
          ? `${requirement.slice(0, COMPACT_LABEL_CHARS - 1).trimEnd()}…`
          : requirement;
      return `${contractId}\t${label}`;
    })
    .join("\n");
}

/**
 * Check comparison identity against real files so aliases cannot turn the
 * target decision into its own analogy or repeat the same comparison twice.
 */
function validateRelatedAdrComparisons(data, artifactDir, errors) {
  if (data.reviewMode === "standard" && data.relatedAdrComparisons === undefined) return;
  if (!Array.isArray(data.relatedAdrComparisons)) {
    errors.push("findings.json relatedAdrComparisons must be an array");
    return;
  }
  if (data.relatedAdrComparisons.length > 2) {
    errors.push("findings.json relatedAdrComparisons must contain at most 2 ADRs");
  }
  if (data.relatedAdrComparisons.length === 0) {
    if (data.reviewMode === "standard" && data.relatedAdrComparisonOmissionReason === undefined)
      return;
    if (
      typeof data.relatedAdrComparisonOmissionReason !== "string" ||
      !data.relatedAdrComparisonOmissionReason.trim()
    ) {
      errors.push(
        "findings.json relatedAdrComparisonOmissionReason is required when no similar ADR is used",
      );
    }
    return;
  }
  if (
    typeof data.relatedAdrComparisonOmissionReason === "string" &&
    data.relatedAdrComparisonOmissionReason.trim()
  ) {
    errors.push(
      "findings.json relatedAdrComparisonOmissionReason must be omitted when comparisons exist",
    );
  }

  const targetPath = resolveAdrPath(artifactDir, data.adr);
  const targetIdentity = targetPath && existsSync(targetPath) ? realpathSync(targetPath) : null;
  const seenPaths = new Set();
  for (const [index, comparison] of data.relatedAdrComparisons.entries()) {
    const label = `relatedAdrComparisons[${index}]`;
    if (!comparison || typeof comparison !== "object" || Array.isArray(comparison)) {
      errors.push(`${label} must be an object`);
      continue;
    }
    validateNonEmptyStringFields(
      comparison,
      ["adr", "title", "similarity", "difference", "reviewImpact", "evidence"],
      label,
      errors,
    );
    const candidatePath = resolveAdrPath(artifactDir, comparison.adr);
    if (!candidatePath || !existsSync(candidatePath) || !statSync(candidatePath).isFile()) {
      errors.push(`${label}.adr does not resolve to an existing file`);
      continue;
    }
    const resolved = realpathSync(candidatePath);
    if (targetIdentity && resolved === targetIdentity) {
      errors.push(`${label}.adr must not reference the target ADR itself`);
    }
    if (seenPaths.has(resolved)) {
      errors.push(`${label}.adr duplicates another related ADR comparison`);
    }
    seenPaths.add(resolved);
  }
}

function validateFinding(finding, index, errors) {
  const label = `findings[${index}]`;
  if (!finding || typeof finding !== "object" || Array.isArray(finding)) {
    errors.push(`${label} must be an object`);
    return;
  }

  validateNonEmptyStringFields(
    finding,
    ["category", "perspective", "summary", "confidence", "code", "evidence", "test", "testResult"],
    label,
    errors,
  );

  if (finding.category && !ALLOWED_CATEGORIES.has(finding.category)) {
    errors.push(`${label}.category is not recognized: ${finding.category}`);
  }
  if (finding.perspective && !ALLOWED_PERSPECTIVES.has(finding.perspective)) {
    errors.push(`${label}.perspective must be necessity, sufficiency, or both`);
  }
  if (finding.confidence && !ALLOWED_CONFIDENCE.has(finding.confidence)) {
    errors.push(`${label}.confidence must be high, medium, or low`);
  }
  if (!Array.isArray(finding.contractIds)) {
    errors.push(`${label}.contractIds must be an array`);
  } else {
    finding.contractIds.forEach((contractId, contractIndex) => {
      if (typeof contractId !== "string" || !contractId.trim()) {
        errors.push(`${label}.contractIds[${contractIndex}] must be a non-empty string`);
      }
    });
  }
}

function validateAtAGlance(atAGlance, errors) {
  if (!atAGlance || typeof atAGlance !== "object" || Array.isArray(atAGlance)) {
    errors.push("findings.json atAGlance must be an object");
    return;
  }

  validateNonEmptyStringFields(
    atAGlance,
    ["impact", "action", "risk"],
    "findings.json atAGlance",
    errors,
  );
}

/** Check question-level diagrams and exact per-Hill allocation before prose is read. */
function validateDiagramContract(data, errors) {
  const standard = data.reviewMode === "standard";
  const diagramRequirements =
    standard && data.diagramRequirements === undefined ? [] : data.diagramRequirements;
  if (!Array.isArray(diagramRequirements)) {
    errors.push("findings.json diagramRequirements must be an array");
    return;
  }
  const hills = Array.isArray(data.reviewHike?.hills) ? data.reviewHike.hills : [];
  const sections = new Set(["Context", ...hills.map((hill) => hill?.title)]);
  const requirements = new Map();
  for (const [index, requirement] of diagramRequirements.entries()) {
    const label = `diagramRequirements[${index}]`;
    if (!requirement || typeof requirement !== "object" || Array.isArray(requirement)) {
      errors.push(`${label} must be an object`);
      continue;
    }
    if (requirement.id !== `V${index + 1}`) errors.push(`${label}.id must be V${index + 1}`);
    if (requirements.has(requirement.id))
      errors.push(`diagramRequirements contains duplicate id: ${requirement.id}`);
    requirements.set(requirement.id, requirement);
    validateNonEmptyStringFields(
      requirement,
      ["question", "section", "reason", "evidence"],
      label,
      errors,
    );
    if (!sections.has(requirement.section))
      errors.push(`${label}.section must name Context or a reviewHike Hill`);
    if (typeof requirement.diagramType !== "string" || !requirement.diagramType.trim())
      errors.push(`${label}.diagramType must name the selected Mermaid type`);
  }
  const referenced = new Set();
  for (const [index, hill] of hills.entries()) {
    if (!hill || typeof hill !== "object") continue;
    const label = `reviewHike.hills[${index}]`;
    if (standard && hill.diagramIds === undefined) {
      if (
        hill.diagramOmissionReason !== undefined &&
        (typeof hill.diagramOmissionReason !== "string" || !hill.diagramOmissionReason.trim())
      )
        errors.push(`${label}.diagramOmissionReason must be a non-empty string when supplied`);
      continue;
    }
    if (!Array.isArray(hill.diagramIds)) {
      errors.push(`${label}.diagramIds must be an array`);
      continue;
    }
    if (hill.diagramIds.length === 0) {
      if (
        (!standard || hill.diagramOmissionReason !== undefined) &&
        (typeof hill.diagramOmissionReason !== "string" || !hill.diagramOmissionReason.trim())
      )
        errors.push(`${label}.diagramOmissionReason is required when diagramIds is empty`);
    } else if (
      typeof hill.diagramOmissionReason === "string" &&
      hill.diagramOmissionReason.trim()
    ) {
      errors.push(`${label}.diagramOmissionReason must be omitted when diagrams are assigned`);
    }
    const ids = new Set();
    for (const id of hill.diagramIds) {
      if (ids.has(id)) errors.push(`${label}.diagramIds duplicates ${id}`);
      ids.add(id);
      const requirement = requirements.get(id);
      if (!requirement) errors.push(`${label}.diagramIds references unknown diagram ${id}`);
      else if (requirement.section !== "Context" && requirement.section !== hill.title)
        errors.push(`${label}.diagramIds references a diagram owned by another Hill: ${id}`);
      else referenced.add(id);
    }
  }
  for (const id of requirements.keys()) {
    if (!referenced.has(id)) errors.push(`diagramRequirements ${id} must be assigned to a Hill`);
  }
}

function validateScopes(data, errors) {
  for (const field of ["scope", "changeScope"]) {
    if (!Array.isArray(data[field])) {
      errors.push(`findings.json ${field} must be an array`);
      continue;
    }
    data[field].forEach((value, index) => {
      if (typeof value !== "string" || !value.trim()) {
        errors.push(`findings.json ${field}[${index}] must be a non-empty string`);
      }
    });
  }

  if (data.verdict === "PASS" && Array.isArray(data.scope) && data.scope.length === 0) {
    errors.push("PASS requires a non-empty complete implementation scope");
  }
}

function validateImplementationChoice(choice, index, errors) {
  const label = `implementationChoices[${index}]`;
  if (!choice || typeof choice !== "object" || Array.isArray(choice)) {
    errors.push(`${label} must be an object`);
    return;
  }

  validateNonEmptyStringFields(
    choice,
    ["choice", "evidence", "intentFit", "whyItMatters"],
    label,
    errors,
  );
}

function validateContractCoverage(row, index, errors) {
  const label = `contractCoverage[${index}]`;
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    errors.push(`${label} must be an object`);
    return;
  }

  validateNonEmptyStringFields(
    row,
    ["contractId", "requirement", "status", "adrBasis", "implementation", "evidence", "tests"],
    label,
    errors,
  );

  if (row.status && !ALLOWED_COVERAGE_STATUSES.has(row.status)) {
    errors.push(`${label}.status must be PROVEN, VIOLATED, UNVERIFIED, or CONTRADICTED`);
  }
}

/**
 * Validate the repeated non-empty string fields used by review zoom objects.
 * One implementation keeps Context, Container, Component, and Code checks aligned.
 */
function validateNonEmptyStringFields(value, fields, label, errors) {
  for (const field of fields) {
    if (typeof value[field] !== "string" || !value[field].trim()) {
      errors.push(`${label}.${field} must be a non-empty string`);
    }
  }
}

function validateReviewHike(reviewHike, coverageRows, changeScope, errors, mode) {
  const standard = mode === "standard";
  if (!reviewHike || typeof reviewHike !== "object" || Array.isArray(reviewHike)) {
    errors.push("findings.json reviewHike must be an object");
    return;
  }
  if (!Array.isArray(reviewHike.hills) || reviewHike.hills.length === 0) {
    errors.push("findings.json reviewHike.hills must be a non-empty array");
    return;
  }
  if (
    !reviewHike.context ||
    typeof reviewHike.context !== "object" ||
    Array.isArray(reviewHike.context)
  ) {
    errors.push("findings.json reviewHike.context must be an object");
  } else {
    validateNonEmptyStringFields(
      reviewHike.context,
      standard && Object.hasOwn(reviewHike.context, "summary")
        ? [
            "summary",
            ...REVIEW_CONTEXT_FIELDS.filter((field) => Object.hasOwn(reviewHike.context, field)),
          ]
        : REVIEW_CONTEXT_FIELDS,
      "reviewHike.context",
      errors,
    );
  }

  const validContractIds = new Set(coverageRows.map((row) => row?.contractId).filter(Boolean));
  const assignedContractIds = new Set();
  const seenTitles = new Set();
  let diffEvidenceCount = 0;

  for (const [index, hill] of reviewHike.hills.entries()) {
    const label = `reviewHike.hills[${index}]`;
    if (!hill || typeof hill !== "object" || Array.isArray(hill)) {
      errors.push(`${label} must be an object`);
      continue;
    }

    const expectedId = `H${index + 1}`;
    if (hill.id !== expectedId) errors.push(`${label}.id must be ${expectedId}`);
    validateNonEmptyStringFields(
      hill,
      [
        "title",
        ...["sliceName", "reviewQuestion"].filter(
          (field) => !standard || Object.hasOwn(hill, field),
        ),
      ],
      label,
      errors,
    );
    validateNonEmptyStringFields(
      hill,
      standard
        ? [
            "claim",
            ...EDUCATION_FIELDS.filter((field) => field !== "claim" && Object.hasOwn(hill, field)),
          ]
        : EDUCATION_FIELDS,
      label,
      errors,
    );
    if (
      (!standard || hill.sliceType !== undefined) &&
      !ALLOWED_HILL_SLICE_TYPES.has(hill.sliceType)
    ) {
      errors.push(`${label}.sliceType must be user-flow, logical-capability, or bounded-context`);
    }
    if (typeof hill.title === "string" && hill.title.trim()) {
      if (seenTitles.has(hill.title)) {
        errors.push(`reviewHike contains duplicate Hill title: ${hill.title}`);
      }
      seenTitles.add(hill.title);
    }

    if (standard && hill.container === undefined) {
      // A short claim can explain a local capability without a second container description.
    } else if (
      !hill.container ||
      typeof hill.container !== "object" ||
      Array.isArray(hill.container)
    ) {
      errors.push(`${label}.container must be an object`);
    } else {
      validateNonEmptyStringFields(hill.container, CONTAINER_FIELDS, `${label}.container`, errors);
    }

    if (standard && hill.components === undefined) {
      if (!Array.isArray(hill.codeEvidence) || !hill.codeEvidence.length)
        errors.push(`${label}.codeEvidence must be a non-empty array when components are omitted`);
    } else if (!Array.isArray(hill.components) || hill.components.length === 0) {
      errors.push(`${label}.components must be a non-empty array`);
    }
    if (!standard && Object.hasOwn(hill, "codeEvidence"))
      errors.push(
        `${label}.codeEvidence requires standard mode; full evidence belongs to components`,
      );
    {
      for (const [componentIndex, component] of reviewCodeGroups(hill).entries()) {
        const componentLabel = `${label}.components[${componentIndex}]`;
        if (!component || typeof component !== "object" || Array.isArray(component)) {
          errors.push(`${componentLabel} must be an object`);
          continue;
        }
        const expectedComponentId = `C${componentIndex + 1}`;
        if (!component.direct && component.id !== expectedComponentId) {
          errors.push(`${componentLabel}.id must be ${expectedComponentId}`);
        }
        if (!component.direct)
          validateNonEmptyStringFields(component, COMPONENT_FIELDS, componentLabel, errors);
        if (!Array.isArray(component.codeEvidence) || component.codeEvidence.length === 0) {
          errors.push(`${componentLabel}.codeEvidence must be a non-empty array`);
          continue;
        }
        for (const [codeIndex, codeEvidence] of component.codeEvidence.entries()) {
          const codeLabel = `${componentLabel}.codeEvidence[${codeIndex}]`;
          if (!codeEvidence || typeof codeEvidence !== "object" || Array.isArray(codeEvidence)) {
            errors.push(`${codeLabel} must be an object`);
            continue;
          }
          validateNonEmptyStringFields(codeEvidence, CODE_EVIDENCE_FIELDS, codeLabel, errors);
          if (!ALLOWED_CODE_EVIDENCE_KINDS.has(codeEvidence.kind)) {
            errors.push(`${codeLabel}.kind must be diff or excerpt`);
          }
          if (typeof codeEvidence.content === "string" && codeEvidence.content.includes("```")) {
            errors.push(`${codeLabel}.content must not contain a fenced-code delimiter`);
          }
          if (codeEvidence.kind === "diff") {
            diffEvidenceCount += 1;
            if (
              typeof codeEvidence.content === "string" &&
              !/^(?:\+(?!\+{2})|-(?!-{2})).+/m.test(codeEvidence.content)
            ) {
              errors.push(`${codeLabel}.content must contain an added or removed diff line`);
            }
          }
        }
      }
    }

    if (!Array.isArray(hill.contractIds) || hill.contractIds.length === 0) {
      errors.push(`${label}.contractIds must be a non-empty array`);
      continue;
    }
    const withinHill = new Set();
    for (const [contractIndex, contractId] of hill.contractIds.entries()) {
      if (typeof contractId !== "string" || !contractId.trim()) {
        errors.push(`${label}.contractIds[${contractIndex}] must be a non-empty string`);
        continue;
      }
      if (withinHill.has(contractId)) {
        errors.push(`${label}.contractIds contains duplicate contract id: ${contractId}`);
        continue;
      }
      withinHill.add(contractId);
      if (!validContractIds.has(contractId)) {
        errors.push(`${label}.contractIds references unknown contract row: ${contractId}`);
        continue;
      }
      if (assignedContractIds.has(contractId)) {
        errors.push(`contract row is assigned to more than one Hill: ${contractId}`);
        continue;
      }
      assignedContractIds.add(contractId);
    }
  }

  for (const contractId of validContractIds) {
    if (!assignedContractIds.has(contractId)) {
      errors.push(`contract row is not assigned to a Review Hiking Hill: ${contractId}`);
    }
  }

  if (Array.isArray(changeScope) && changeScope.length > 0 && diffEvidenceCount === 0) {
    errors.push(
      "reviewHike must contain at least one diff Code evidence when change scope is non-empty",
    );
  }
}

function validateReviewDiagnostics(diagnostics, errors) {
  if (!diagnostics || typeof diagnostics !== "object" || Array.isArray(diagnostics)) {
    errors.push("findings.json reviewDiagnostics must be an object");
    return;
  }
  for (const field of DIAGNOSTIC_FIELDS) {
    const item = diagnostics[field];
    const label = `reviewDiagnostics.${field}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${label} must be an object`);
      continue;
    }
    if (!ALLOWED_DIAGNOSTIC_STATUSES.has(item.status)) {
      errors.push(`${label}.status must be CLEAR, ISSUE, or UNVERIFIED`);
    }
    validateNonEmptyStringFields(item, ["assessment", "evidence"], label, errors);
  }
}

/** The quiz is mandatory unless the user explicitly excluded it. */
function validateComprehensionCheck(check, errors) {
  if (check === undefined) {
    errors.push(
      'findings.json comprehensionCheck is required: questions within the reader level limit, or { "excluded": "<the user\'s request>" }',
    );
    return;
  }
  if (!check || typeof check !== "object" || Array.isArray(check)) {
    errors.push("findings.json comprehensionCheck must be an object");
    return;
  }
  if (check.excluded !== undefined) {
    if (typeof check.excluded !== "string" || !check.excluded.trim())
      errors.push(
        "findings.json comprehensionCheck.excluded must state the user's exclusion request",
      );
    const extra = Object.keys(check).filter((key) => key !== "excluded");
    if (extra.length)
      errors.push(
        `findings.json comprehensionCheck.excluded cannot be combined with ${extra.join(", ")}`,
      );
    return;
  }

  if (typeof check.prGuidance !== "string" || !check.prGuidance.trim()) {
    errors.push("findings.json comprehensionCheck.prGuidance must be a non-empty string");
  }

  if (!Array.isArray(check.questions)) {
    errors.push("findings.json comprehensionCheck.questions must be an array");
    return;
  }
  try {
    const maxQuestions = questionLimit(check.readerLevel);
    if (check.questions.length < 1 || check.questions.length > maxQuestions)
      errors.push(
        `findings.json comprehensionCheck.questions must contain 1 to ${maxQuestions} questions`,
      );
  } catch (error) {
    errors.push(error.message);
  }

  const seen = new Set();
  let revisitCount = 0;
  for (const [index, question] of check.questions.entries()) {
    const label = `comprehensionCheck.questions[${index}]`;
    if (!question || typeof question !== "object" || Array.isArray(question)) {
      errors.push(`${label} must be an object`);
      continue;
    }
    validateNonEmptyStringFields(
      question,
      ["id", "question", "correctOptionId", "explanation", "evidence"],
      label,
      errors,
    );
    if (typeof question.revisit !== "boolean") {
      errors.push(`${label}.revisit must be a boolean`);
    } else if (question.revisit) {
      revisitCount += 1;
    }
    if (!Array.isArray(question.options) || question.options.length !== 4) {
      errors.push(`${label}.options must contain exactly 4 choices`);
    } else {
      const optionIds = new Set();
      const optionTexts = new Set();
      question.options.forEach((option, optionIndex) => {
        const optionLabel = `${label}.options[${optionIndex}]`;
        if (!option || typeof option !== "object" || Array.isArray(option)) {
          errors.push(`${optionLabel} must be an object`);
          return;
        }
        const expectedOptionId = String.fromCharCode(65 + optionIndex);
        if (option.id !== expectedOptionId) {
          errors.push(`${optionLabel}.id must be ${expectedOptionId}`);
        }
        validateNonEmptyStringFields(option, ["text", "feedback"], optionLabel, errors);
        if (optionIds.has(option.id))
          errors.push(`${label} contains duplicate option id: ${option.id}`);
        if (optionTexts.has(option.text)) {
          errors.push(`${label} contains duplicate option text: ${option.text}`);
        }
        optionIds.add(option.id);
        optionTexts.add(option.text);
      });
      if (!optionIds.has(question.correctOptionId)) {
        errors.push(`${label}.correctOptionId must reference one of its four choices`);
      }
    }
    const expectedId = `Q${index + 1}`;
    if (question.id !== expectedId) {
      errors.push(`${label}.id must be ${expectedId}`);
    }
    if (seen.has(question.id)) {
      errors.push(`comprehensionCheck contains duplicate question id: ${question.id}`);
    }
    seen.add(question.id);
  }
  if (check.questions.length > 0 && (revisitCount < 1 || revisitCount > 2)) {
    errors.push("comprehensionCheck must mark 1 or 2 questions with revisit: true");
  }
}

function validateContractCompleteness(rows, expectedRows, errors) {
  const expected = new Map(expectedRows.map((row) => [row.contractId, row]));
  const seen = new Set();

  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== "object") continue;
    const contractId = row.contractId;
    if (seen.has(contractId)) {
      errors.push(`contractCoverage contains duplicate contractId: ${contractId}`);
      continue;
    }
    seen.add(contractId);

    const expectedRow = expected.get(contractId);
    if (!expectedRow) {
      errors.push(`contractCoverage[${index}].contractId is not present in the ADR: ${contractId}`);
      continue;
    }
    if (row.adrBasis !== expectedRow.adrBasis) {
      errors.push(
        `contractCoverage[${index}].adrBasis must exactly match ${contractId}'s ADR source row`,
      );
    }
  }

  for (const contractId of expected.keys()) {
    if (!seen.has(contractId)) {
      errors.push(`contractCoverage is missing ADR contract row: ${contractId}`);
    }
  }
}

function validateFindingContractLinks(findings, coverageRows, errors) {
  const validIds = new Set(coverageRows.map((row) => row?.contractId).filter(Boolean));
  for (const [findingIndex, finding] of findings.entries()) {
    if (!Array.isArray(finding?.contractIds)) continue;
    for (const contractId of finding.contractIds) {
      if (!validIds.has(contractId)) {
        errors.push(
          `findings[${findingIndex}].contractIds references unknown contract row: ${contractId}`,
        );
      }
    }
  }
}

function validatePass(data, errors) {
  if (data.verdict !== "PASS") return;

  if (data.contractCoverage.some((row) => row?.status !== "PROVEN")) {
    errors.push("PASS requires every contractCoverage row to be PROVEN");
  }
  if (
    data.reviewDiagnostics?.testSufficiency?.status !== "CLEAR" ||
    data.reviewDiagnostics?.contractCompleteness?.status !== "CLEAR"
  ) {
    errors.push(
      "PASS requires clear structured test-sufficiency and contract-completeness results",
    );
  }
  if (
    data.metrics !== undefined &&
    (!Number.isInteger(data.metrics?.testCommandCount) || data.metrics.testCommandCount < 1)
  ) {
    errors.push("PASS requires at least one executed test or reproduction command");
  }
  if (data.metrics?.unverifiedRiskCount > 0) {
    errors.push("PASS cannot contain an Unverified risk");
  }
  // A row whose only test record is "NOT RUN" has no executed evidence, so it cannot
  // be part of a PASS even when the optional metrics block is absent.
  for (const row of data.contractCoverage)
    if (typeof row?.tests === "string" && /^\s*NOT RUN\b/i.test(row.tests))
      errors.push(
        `PASS requires an executed test for ${row.contractId}; its tests field records only NOT RUN — run the check or report the row UNVERIFIED`,
      );

  const blocking = data.findings.filter(
    (finding) =>
      finding &&
      !PASS_ADVISORY_CATEGORIES.has(finding.category) &&
      !(finding.category === "Best practice" && finding.weight === "next-cycle"),
  );
  if (blocking.length > 0) {
    errors.push(`PASS cannot contain unresolved blocking findings: ${blocking.length}`);
  }
}

function tableRows(report, heading, nextHeading) {
  const section = sectionBody(
    report,
    new RegExp(`^## ${heading}\\s*$`, "i"),
    new RegExp(`^## ${nextHeading}\\s*$`, "i"),
  );
  const rows = section
    .split(/\r?\n/)
    .filter((line) => /^\s*\|.*\|\s*$/.test(line))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim().replace(/^`([^`]*)`$/, "$1")),
    );
  const separator = rows.findIndex(
    (cells) => cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell)),
  );
  return separator >= 0 ? rows.slice(separator + 1) : [];
}

function validateMetrics(metrics, findings, errors) {
  if (metrics === undefined) return;
  if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) {
    errors.push("findings.json metrics must be an object");
    return;
  }

  for (const field of ["startedAt", "completedAt"]) {
    if (typeof metrics[field] !== "string" || !metrics[field].trim()) {
      errors.push(`findings.json metrics.${field} must be a non-empty string`);
    } else if (Number.isNaN(Date.parse(metrics[field]))) {
      errors.push(`findings.json metrics.${field} must be an ISO date-time`);
    }
  }

  for (const field of [
    "elapsedSeconds",
    "necessityFindingCount",
    "sufficiencyFindingCount",
    "unverifiedRiskCount",
    "testCommandCount",
  ]) {
    if (!Number.isInteger(metrics[field]) || metrics[field] < 0) {
      errors.push(`findings.json metrics.${field} must be a non-negative integer`);
    }
  }

  const unverifiedRiskCount = findings.filter(
    (finding) => finding?.category === "Unverified risk",
  ).length;
  if (
    Number.isInteger(metrics.unverifiedRiskCount) &&
    metrics.unverifiedRiskCount !== unverifiedRiskCount
  ) {
    errors.push(
      `findings.json metrics.unverifiedRiskCount is ${metrics.unverifiedRiskCount}, expected ${unverifiedRiskCount}`,
    );
  }
}

function validateHeadingOrder(source, headings, label, errors) {
  let previous = -1;
  for (const heading of headings) {
    const index = source.indexOf(heading);
    if (index < 0) continue;
    if (index <= previous) {
      errors.push(`${label} headings must keep this order: ${headings.join(" → ")}`);
      return;
    }
    previous = index;
  }
}

function validateExplanation(explanation, errors) {
  const actualHeadings = topLevelHeadings(explanation);
  if (actualHeadings[0] !== REQUIRED_EXPLANATION_FIRST_HEADING) {
    errors.push(`explanation.md must start with ${REQUIRED_EXPLANATION_FIRST_HEADING}`);
  }
  if (actualHeadings.length < 2) {
    errors.push("explanation.md must include at least one subject-specific Hill after ## Context");
  }

  for (let index = 0; index < actualHeadings.length; index++) {
    const heading = actualHeadings[index];
    const body = sectionBody(
      explanation,
      new RegExp(`^${escapeRegExp(heading)}\\s*$`, "i"),
      /^##\s+/,
    );
    if (!body) errors.push(`explanation.md ${heading} must not be empty`);
  }
}

function validateReport(report, data, errors) {
  for (const text of REQUIRED_REPORT_TEXT) {
    if (!report.includes(text)) errors.push(`implementation-review.md missing: ${text}`);
  }
  const orderedHeadings = [
    "## At a glance",
    "## Review mode",
    "## Scope",
    "## Context",
    "## Findings",
    "## ADR contract coverage",
    "## Notable implementation choices",
    "## Tests",
    "## Residual risks",
  ];
  if (data.comprehensionCheck?.questions?.length) orderedHeadings.push("## Comprehension check");
  validateHeadingOrder(report, orderedHeadings, "implementation-review.md", errors);

  const reportHeadings = topLevelHeadings(report);
  const contextIndex = reportHeadings.indexOf("## Context");
  const findingsIndex = reportHeadings.indexOf("## Findings");
  const narrativeHeadings =
    contextIndex >= 0 && findingsIndex > contextIndex
      ? reportHeadings
          .slice(contextIndex + 1, findingsIndex)
          .filter((heading) => heading !== "## Visual map")
      : [];
  if (narrativeHeadings.length < 1) {
    errors.push(
      "implementation-review.md must include at least one Container/Hill heading between ## Context and ## Findings",
    );
  }

  const expectedHillHeadings = (data.reviewHike?.hills ?? []).map((hill) => `## ${hill.title}`);
  const actualHillHeadings = narrativeHeadings.filter(
    (heading) => heading !== "## Trail map" && heading !== "## Visual map",
  );
  if (
    expectedHillHeadings.length !== actualHillHeadings.length ||
    expectedHillHeadings.some((heading, index) => actualHillHeadings[index] !== heading)
  ) {
    errors.push(
      `implementation-review.md Hill headings must match reviewHike order: ${expectedHillHeadings.join(" → ")}`,
    );
  }

  for (const heading of ["## Context", ...narrativeHeadings]) {
    const body = sectionBody(report, new RegExp(`^${escapeRegExp(heading)}\\s*$`, "i"), /^##\s+/);
    if (!body) errors.push(`implementation-review.md ${heading} must not be empty`);
  }

  const contextBody = sectionBody(report, /^## Context\s*$/i, /^##\s+/);
  for (const [field, value] of Object.entries(data.reviewHike?.context ?? {})) {
    if (typeof value === "string" && value.trim() && !contextBody.includes(value)) {
      errors.push(`implementation-review.md Context is missing context.${field}`);
    }
  }

  for (const hill of data.reviewHike?.hills ?? []) {
    const heading = `## ${hill.title}`;
    const body = sectionBody(report, new RegExp(`^${escapeRegExp(heading)}\\s*$`, "i"), /^##\s+/);
    const rawBody = rawSectionBody(report, heading);
    if (hill.reviewQuestion && !body.includes(hill.reviewQuestion)) {
      errors.push(`implementation-review.md ${heading} is missing its review question`);
    }
    if (!body.includes(hill.sliceName ?? "")) {
      errors.push(`implementation-review.md ${heading} is missing its vertical slice name`);
    }
    for (const [field, value] of Object.entries(hill.container ?? {})) {
      if (typeof value === "string" && value.trim() && !body.includes(value)) {
        errors.push(`implementation-review.md ${heading} is missing container.${field}`);
      }
    }
    for (const field of EDUCATION_FIELDS) {
      const value = hill[field];
      if (typeof value === "string" && value.trim() && !body.includes(value)) {
        errors.push(`implementation-review.md ${heading} is missing ${field}`);
      }
    }
    for (const [componentIndex, component] of reviewCodeGroups(hill).entries()) {
      if (!component.direct && !body.includes(`Component ${component.id} · ${component.name}`)) {
        errors.push(
          `implementation-review.md ${heading} is missing component ${componentIndex + 1}`,
        );
      }
      for (const [field, value] of Object.entries(component)) {
        if (
          !component.direct &&
          field !== "codeEvidence" &&
          field !== "id" &&
          typeof value === "string" &&
          value.trim() &&
          !body.includes(value)
        ) {
          errors.push(`implementation-review.md ${heading} is missing component.${field}`);
        }
      }
      for (const [codeIndex, codeEvidence] of (component.codeEvidence ?? []).entries()) {
        for (const field of ["kind", "location", "content", "explanation", "tests"]) {
          const value = codeEvidence[field];
          if (typeof value === "string" && value.trim() && !rawBody.includes(value.trim())) {
            errors.push(
              `implementation-review.md ${heading} is missing component ${component.id} codeEvidence[${codeIndex}].${field}`,
            );
          }
        }
      }
    }
    for (const contractId of hill.contractIds ?? []) {
      if (!body.includes(`### ${contractId} ·`)) {
        errors.push(`implementation-review.md ${heading} is missing ${contractId} Hill evidence`);
      }
    }
  }

  const atAGlanceBody = sectionBody(report, /^## At a glance\s*$/i, /^##\s+/);
  if (data.verdict && !atAGlanceBody.includes(data.verdict)) {
    errors.push("implementation-review.md At a glance is missing the verdict");
  }
  for (const [field, value] of Object.entries(data.atAGlance ?? {})) {
    if (typeof value === "string" && value.trim() && !atAGlanceBody.includes(value)) {
      errors.push(`implementation-review.md missing atAGlance.${field}`);
    }
  }

  const coverageRows = tableRows(report, "ADR contract coverage", "Notable implementation choices");
  const coverageById = new Map(coverageRows.map((cells) => [cells[0], cells]));
  const hillByContract = new Map(
    (data.reviewHike?.hills ?? []).flatMap((hill) =>
      (hill.contractIds ?? []).map((contractId) => [contractId, hill.id]),
    ),
  );
  const language = String(data.language || "")
    .toLowerCase()
    .startsWith("ko")
    ? "ko"
    : "en";
  for (const [index, row] of (data.contractCoverage ?? []).entries()) {
    const cells = coverageById.get(row.contractId);
    if (!cells) {
      errors.push(`implementation-review.md missing contractCoverage[${index}] table row`);
    } else if (cells.length < 4 || cells.some((cell) => !cell)) {
      errors.push(
        `implementation-review.md contractCoverage[${index}] must have four non-empty summary columns`,
      );
    } else if (cells[1] !== COVERAGE_STATUS_LABELS[language][row.status]) {
      errors.push(`implementation-review.md contractCoverage[${index}] status does not match JSON`);
    } else if (cells[2] !== hillByContract.get(row.contractId)) {
      errors.push(`implementation-review.md contractCoverage[${index}] Hill does not match JSON`);
    }
  }

  const choiceRows = tableRows(report, "Notable implementation choices", "Tests");
  if (choiceRows.length < (data.implementationChoices ?? []).length) {
    errors.push(
      `implementation-review.md has ${choiceRows.length} complete implementation-choice rows for ${data.implementationChoices.length} choices`,
    );
  }
  for (const [index, cells] of choiceRows.entries()) {
    if (cells.length < 4 || cells.some((cell) => !cell)) {
      errors.push(
        `implementation-review.md implementationChoices[${index}] must have four non-empty columns`,
      );
    }
  }

  const comprehensionBody = sectionBody(report, /^## Comprehension check\s*$/i, /^##\s+/);
  const check = data.comprehensionCheck;
  if (check?.questions?.length && !report.includes("## Comprehension check")) {
    errors.push("implementation-review.md missing: ## Comprehension check");
  }
  if (check?.prGuidance && !comprehensionBody.includes(check.prGuidance)) {
    errors.push("implementation-review.md missing comprehensionCheck.prGuidance");
  }
  for (const [index, question] of (check?.questions ?? []).entries()) {
    if (
      !comprehensionBody.includes(question.id) ||
      !comprehensionBody.includes(question.question)
    ) {
      errors.push(`implementation-review.md missing comprehensionCheck.questions[${index}] prompt`);
    }
    for (const option of question.options ?? []) {
      if (!comprehensionBody.includes(option.id) || !comprehensionBody.includes(option.text)) {
        errors.push(
          `implementation-review.md missing comprehensionCheck.questions[${index}] option ${option.id}`,
        );
      }
    }
    for (const hiddenField of ["explanation", "evidence"]) {
      const hiddenValue = question[hiddenField];
      if (
        typeof hiddenValue === "string" &&
        hiddenValue.trim() &&
        comprehensionBody.includes(hiddenValue.trim())
      ) {
        errors.push(
          `implementation-review.md exposes comprehensionCheck.questions[${index}].${hiddenField}`,
        );
      }
    }
    for (const [optionIndex, option] of (question.options ?? []).entries()) {
      if (
        typeof option.feedback === "string" &&
        option.feedback.trim() &&
        comprehensionBody.includes(option.feedback.trim())
      ) {
        errors.push(
          `implementation-review.md exposes comprehensionCheck.questions[${index}].options[${optionIndex}].feedback`,
        );
      }
    }
  }

  const diagramBlocks = mermaidBlocks(report);
  const diagramRequirements = Array.isArray(data.diagramRequirements)
    ? data.diagramRequirements.filter(
        (requirement) => requirement && typeof requirement === "object",
      )
    : [];
  const blocksById = indexReviewDiagrams(diagramBlocks, diagramRequirements);
  for (const requirement of diagramRequirements) {
    const matches = blocksById.get(requirement.id);
    if (matches?.length !== 1) {
      errors.push(
        `implementation-review.md must contain exactly one Mermaid fence for ${requirement.id}`,
      );
      continue;
    }
    const block = matches[0];
    const diagram = parseMermaid(block.source);
    if (diagram.error)
      errors.push(
        `implementation-review.md ${requirement.id} must have valid Mermaid syntax: ${diagram.error}`,
      );
    if (diagram.type !== normalizeDiagramType(requirement.diagramType)) {
      errors.push(`implementation-review.md ${requirement.id} must use ${requirement.diagramType}`);
    }
    if (block.section !== requirement.section) {
      errors.push(
        `implementation-review.md ${requirement.id} must appear in ## ${requirement.section}`,
      );
    }
    if (!block.notice) {
      errors.push(`implementation-review.md ${requirement.id} must include a following Notice:`);
    }
  }
  for (const block of diagramBlocks) {
    if (!block.requirementId) {
      errors.push("implementation-review.md Mermaid fence is missing %% requirement: Vn");
    } else if (!diagramRequirements.some((requirement) => requirement.id === block.requirementId)) {
      errors.push(
        `implementation-review.md ${block.requirementId} is not declared in diagramRequirements`,
      );
    }
    if (block.markerCount > 1) {
      errors.push(
        "implementation-review.md Mermaid fence must have exactly one requirement marker",
      );
    }
    if (!block.closed) {
      errors.push("implementation-review.md Mermaid fence must be closed");
    }
  }

  if (["FIX_REQUIRED", "BLOCK"].includes(data.verdict)) {
    for (const text of REQUIRED_REPAIR_TEXT) {
      if (!report.includes(text)) errors.push(`implementation-review.md missing: ${text}`);
    }
    const findingSections = report.match(/^### F\d+\.\s+/gm) ?? [];
    if (findingSections.length < data.findings.length) {
      errors.push(
        `implementation-review.md has ${findingSections.length} finding sections for ${data.findings.length} findings`,
      );
    }
  }
}

function main() {
  const artifactDirArg = process.argv[2];
  if (artifactDirArg === "--contract-rows") {
    const options = process.argv.slice(4);
    const compact = options.includes("--compact");
    const sinceAt = options.indexOf("--changed-since");
    const since = sinceAt >= 0 ? options[sinceAt + 1] : undefined;
    if (
      !process.argv[3] ||
      (sinceAt >= 0 && !since) ||
      options.length !== Number(compact) + (sinceAt >= 0 ? 2 : 0)
    )
      usage();
    const errors = [];
    if (since !== undefined) {
      const adrPath = resolveAdrPath(process.cwd(), process.argv[3]);
      const current = adrPath && existsSync(adrPath) ? readFileSync(adrPath, "utf8") : null;
      const baseSource = current === null ? undefined : adrAtBase(adrPath, since, errors);
      const result =
        current === null
          ? { errors: [`ADR not found: ${process.argv[3]}`] }
          : baseSource === undefined
            ? { errors }
            : rowChanges(current, baseSource);
      if (result.errors?.length) {
        process.stderr.write(result.errors.join("\n") + "\n");
        process.exitCode = 1;
      } else
        process.stdout.write(
          (compact
            ? compactContractRows(result.rows)
                .split("\n")
                .map((line, index) => line.replace("\t", `\t${result.rows[index].change}\t`))
                .join("\n")
            : JSON.stringify(result.rows, null, 2)) + "\n",
        );
      return;
    }
    const rows = expectedContractRows(process.cwd(), process.argv[3], errors);
    if (!errors.length && rows.length === 1) {
      const source = readFileSync(resolveAdrPath(process.cwd(), process.argv[3]), "utf8");
      if (!hasRequirementContractHeading(source))
        process.stderr.write(`${MISSING_CONTRACT_HEADING_WARNING}\n`);
    }
    if (errors.length) {
      process.stderr.write(errors.join("\n") + "\n");
      process.exitCode = 1;
    } else
      process.stdout.write(
        (compact ? compactContractRows(rows) : JSON.stringify(rows, null, 2)) + "\n",
      );
    return;
  }
  if (!artifactDirArg || process.argv.length !== 3) usage();

  const artifactDir = path.resolve(artifactDirArg);
  const findingsPath = path.join(artifactDir, "findings.json");
  const expectedReport = path.join(artifactDir, "implementation-review.md");
  const errors = [];

  if (!existsSync(findingsPath)) errors.push("missing findings.json");
  if (!existsSync(expectedReport)) errors.push("missing implementation-review.md");
  // The exit code, not an exit: a pipe still receiving the errors would be cut off.
  if (errors.length) {
    process.stderr.write(`${errors.join("\n")}\n`);
    process.exitCode = 1;
    return;
  }

  const data = readJson(findingsPath, errors);
  if (data) {
    if (typeof data.language !== "string" || !data.language.trim()) {
      errors.push("findings.json language must be a non-empty string");
    }
    if (!ALLOWED_MODES.has(data.reviewMode)) {
      errors.push("findings.json reviewMode must be standard or full");
    }
    validateAtAGlance(data.atAGlance, errors);
    validateDiagramContract(data, errors);
    validateRelatedAdrComparisons(data, artifactDir, errors);
    if (typeof data.adr !== "string" || !data.adr.trim()) errors.push("findings.json missing adr");
    if (!ALLOWED_VERDICTS.has(data.verdict)) {
      errors.push(`findings.json verdict is invalid: ${data.verdict ?? "(missing)"}`);
    }
    validateScopes(data, errors);

    if (!Array.isArray(data.findings)) {
      errors.push("findings.json findings must be an array");
    } else {
      data.findings.forEach((finding, index) => validateFinding(finding, index, errors));
      validateMetrics(data.metrics, data.findings, errors);
      if (
        data.reviewMode === "standard" &&
        Number.isInteger(data.metrics?.necessityFindingCount) &&
        data.metrics.necessityFindingCount !== 0
      ) {
        errors.push("standard review metrics.necessityFindingCount must be 0");
      }
      if (
        data.reviewMode === "standard" &&
        data.findings.some((finding) => ["necessity", "both"].includes(finding?.perspective))
      ) {
        errors.push("standard review findings must use the sufficiency perspective");
      }
    }

    if (!Array.isArray(data.implementationChoices)) {
      errors.push("findings.json implementationChoices must be an array");
    } else {
      data.implementationChoices.forEach((choice, index) =>
        validateImplementationChoice(choice, index, errors),
      );
    }

    validateComprehensionCheck(data.comprehensionCheck, errors);

    if (!Array.isArray(data.contractCoverage) || data.contractCoverage.length === 0) {
      errors.push("findings.json contractCoverage must be a non-empty array");
    } else {
      data.contractCoverage.forEach((row, index) => validateContractCoverage(row, index, errors));
      validateContractCompleteness(
        data.contractCoverage,
        expectedContractRows(artifactDir, data.adr, errors),
        errors,
      );
      validateFindingContractLinks(data.findings ?? [], data.contractCoverage, errors);
      validateReviewHike(
        data.reviewHike,
        data.contractCoverage,
        data.changeScope,
        errors,
        data.reviewMode,
      );
      validateReviewDiagnostics(data.reviewDiagnostics, errors);
      validatePass(data, errors);
    }

    const reportPath = resolveArtifact(artifactDir, data.report);
    if (!reportPath || path.resolve(reportPath) !== path.resolve(expectedReport)) {
      errors.push("findings.json report must point to implementation-review.md");
    }
    if (data.explanation !== undefined) {
      const explanationPath = resolveArtifact(artifactDir, data.explanation);
      if (!explanationPath || !existsSync(explanationPath)) {
        errors.push("review explanation must point to an existing file");
      } else {
        validateExplanation(readFileSync(explanationPath, "utf8"), errors);
      }
    }

    if (existsSync(expectedReport)) {
      validateReport(readFileSync(expectedReport, "utf8"), data, errors);
    }
  }

  if (errors.length) {
    process.stderr.write(`${errors.map((error) => `- ${error}`).join("\n")}\n`);
    process.exitCode = 1;
    return;
  }

  process.stdout.write("ADR implementation review artifacts are valid\n");
}

// The materializer imports the contract-row derivation; only a direct run validates.
function invokedDirectly() {
  try {
    return (
      Boolean(process.argv[1]) &&
      import.meta.url === pathToFileURL(realpathSync(path.resolve(process.argv[1]))).href
    );
  } catch {
    return false;
  }
}

if (invokedDirectly()) main();
