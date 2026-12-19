#!/usr/bin/env bun
// adr-structure-lint.mjs — deterministic self-test for ADR well-formedness.
//
// The companion to scripts/adr-invariants.sh. That script is the repo-wide
// one-way-dependency oracle (code→ADR, ADR→PRD reverse references, rollup
// stale citations). THIS harness is the per-ADR + mapping index structure
// checker: it parses each ADR body and docs/adr/.mapping.json (the single ADR
// index — the README carries no ADR list) and asserts the shape rules the LLM
// adr-reviewer would otherwise eyeball — the deterministic half of
// R1/R5a/R8/R10/R13/R14/R16 plus filename, path-depth, required-section, and
// mapping-status↔body checks, and R18's constant-identifier form. Judgment-only
// rules (R4 requirement gate + two-stage filter, R12 gray-zone fidelity, R14
// strawman nuance, R3 impl-detail, and R18's requirement-value-vs-tuning-value
// call) are NOT attempted here — they stay with the reviewer. In particular the
// harness never flags a bare number: deleting a requirement value is the failure
// mode this plugin cares most about, so only an LLM judges which numbers stay.
//
// It shells out to adr-invariants.sh (unless --no-invariants) so a single run
// covers reverse references too, folding that exit code into the aggregate.
//
// Data documents (.csv/.yaml/.yml/.json inside a category folder) hold
// requirement values that repeat per item. They are parsed with their format's
// parser (data-docs-lib.mjs) and checked for shape, prose that would replace the
// owning ADR, and references back up to an ADR; each needs an ADR in its own
// folder that links it, and a link from another context is reported.
//
// A category's `realizes` entries name business ontology steps. This lint
// checks only their shape; Ontology Writer's `ontology validate` checks them
// against the model, which this plugin does not read.
//
// Usage:
//   bun adr-structure-lint.mjs [--adr-dir docs/adr] [category|ADR-file] [--json]
//                               [--no-invariants | --documents-only] [--warn-as-error]
//
//   [category|file]   category subtree or exact numbered ADR under the selected root
//   --adr-dir DIR     ADR root (default: docs/adr)
//   --json            emit machine-readable JSON instead of the text report
//   --no-invariants   skip the adr-invariants.sh (a)/(b) sub-run
//   --documents-only  keep document checks, including ADR→PRD, without scanning code
//   --warn-as-error   treat warnings as failures (exit 1 on any warn)
//
// Exit: 0 = clean, 1 = at least one error (or warn with --warn-as-error),
//       2 = usage / environment error.
//
// Dependency-free: Node built-ins only, mirroring the plugin's zero-dep stance.

import { readFileSync, readdirSync, existsSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  ANTIPATTERN_SEGMENTS,
  SEEDED_RULE_DOCS,
  classifyStatus,
  checkFilename,
  categoryDepth,
  checkSections,
  countDrivers,
  alternativesText,
  relatedLinkTargets,
  decisionLogLinkTargets,
  codeRefHits,
  constantAssignmentHits,
  validateMappingShape,
  bodyStatus,
  parseHeadings,
  sectionRange,
  isAdrFile,
  numberingGaps,
  rulesVersion,
  compareVersions,
  statusKind,
} from "./adr-lint-lib.mjs";
import { checkDataDoc, dataDocFormat, loadDataDoc } from "./data-docs-lib.mjs";

/**
 * Whether the Decision keeps its requirement rows under `### Requirement contract`,
 * the only heading the implementation review extracts one row at a time.
 */
function hasRequirementContract(headings) {
  return headings.heads.some((h) => h.level === 3 && /^Requirement contract$/i.test(h.text.trim()));
}

// The ALPS-only citation forms adr-invariants.sh (b) rejects in ADR bodies.
const PRD_CITATION =
  /\.alps\.xml|ALPS Section|ALPS.*Section [0-9]+\.[0-9]|Section [0-9]+\.[0-9].*ALPS|F-[A-Z]+-[0-9]/;

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** A Superseded ADR file's successor path (or null when its link is missing), or null when not Superseded. */
function supersededTarget(file) {
  if (!isAdrFile(path.basename(file))) return null;
  let body;
  try {
    body = readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const value = bodyStatus(body).value;
  if (statusKind(value) !== "Superseded") return null;
  const link = /\]\(([^)#]+)/.exec(value)?.[1];
  return { successor: link ? path.resolve(path.dirname(file), link) : null };
}

/** Whether an ADR file's Status retires it (Deprecated or Superseded); unreadable files count as current. */
function retiredFile(file) {
  try {
    return ["Deprecated", "Superseded"].includes(
      statusKind(bodyStatus(readFileSync(file, "utf8")).value ?? ""),
    );
  } catch {
    return false;
  }
}

// ── arg parse ─────────────────────────────────────────────────────────────
/** Select the requested evidence boundary; contradictory scan modes fail before reading files. */
function parseArgs(argv) {
  const opts = {
    adrDir: "docs/adr",
    target: null,
    json: false,
    invariants: true,
    documentsOnly: false,
    warnAsError: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--adr-dir") {
      const v = argv[++i];
      if (!v) usage(`--adr-dir requires a value`);
      opts.adrDir = v.replace(/\/+$/, "");
    } else if (a === "--json") opts.json = true;
    else if (a === "--no-invariants") opts.invariants = false;
    else if (a === "--documents-only") opts.documentsOnly = true;
    else if (a === "--warn-as-error") opts.warnAsError = true;
    else if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (a.startsWith("--")) usage(`unknown flag: ${a}`);
    else if (opts.target === null && a) opts.target = a;
    else usage(`unexpected argument: ${a}`);
  }
  if (opts.documentsOnly && !opts.invariants)
    usage("--documents-only cannot be combined with --no-invariants");
  return opts;
}

function usage(msg) {
  process.stderr.write(`adr-structure-lint: ${msg}\n`);
  process.exit(2);
}

function printHelp() {
  process.stdout.write(
    `adr-structure-lint — deterministic ADR structure checker\n\n` +
      `Usage: bun adr-structure-lint.mjs [--adr-dir docs/adr] [category|ADR-file] [--json] [--no-invariants | --documents-only] [--warn-as-error]\n`,
  );
}

// ── finding collector ───────────────────────────────────────────────────
class Report {
  constructor() {
    this.items = [];
  }
  add(level, rule, where, msg, details) {
    this.items.push({ level, rule, where, msg, ...details });
  }
  error(rule, where, msg) {
    this.add("error", rule, where, msg);
  }
  warn(rule, where, msg) {
    this.add("warn", rule, where, msg);
  }
  get errors() {
    return this.items.filter((i) => i.level === "error");
  }
  get warns() {
    return this.items.filter((i) => i.level === "warn");
  }
}

// ── file discovery (recursive, capped at the ≤2-segment key depth) ────────
// Recursive so 2-segment feature sub-folder ADRs (identity/login/0001.md) are
// found — the flat glob docs/adr/*/*.md would miss them. An unreadable directory
// is skipped rather than fatal: a permission error on one sub-tree should not
// abort a whole-repo lint.
function findFiles(root, matches) {
  const out = [];
  const walk = (dir) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && matches(e.name)) out.push(full);
    }
  };
  walk(root);
  return out.sort();
}

// The per-category decision-log.md. Matched separately from an ADR so the log is
// never treated as one (it stays out of the index, numbering, orphan and per-ADR
// section checks) — the only thing checked is that its ADR pointers still
// resolve. The seed at the ADR root (decision-log.template.md) does not match
// this name, so scaffolding is excluded for free.
const isDecisionLog = (name) => name === "decision-log.md";

/**
 * Local `.md` link targets in an ADR body outside its Related section, which
 * R10 already checks. ADR-to-ADR links are what a rollup deletes and renumbers;
 * other local targets are out of scope here. Links inside fenced blocks and
 * inline code are examples, not citations.
 */
function bodyMarkdownLinks(parsed) {
  return bodyLocalLinks(parsed, (target) => /\.md$/i.test(target));
}

/**
 * Whether an ADR body carries a Relied-on boundary: a heading of that name, or
 * the bold group label the ADR template uses, opening a line or list item, alone
 * or followed by a colon. Only these syntactic forms count; the words inside a
 * sentence do not.
 */
function hasReliedOnBoundary(parsed) {
  const label = "relied-on boundary";
  if (parsed.heads.some((h) => h.text.trim().toLowerCase() === label)) return true;
  let fence = null;
  return parsed.lines.some((text) => {
    const marker = text.match(/^\s*(```+|~~~+)/);
    if (marker) {
      if (fence && text.trim().startsWith(fence)) fence = null;
      else if (!fence) fence = marker[1];
      return false;
    }
    if (fence) return false;
    let line = text.trim().toLowerCase();
    if (line.startsWith("- ") || line.startsWith("* ")) line = line.slice(2).trim();
    // The label opens the line: "**Relied-on boundary**", "**…**: text" or "**…:** text".
    for (const opening of [`**${label}**`, `**${label}:**`])
      if (line.startsWith(opening)) {
        const rest = line.slice(opening.length);
        return rest === "" || rest.startsWith(":") || opening.endsWith(":**");
      }
    return false;
  });
}

/** Local link targets outside Related and code, kept when `accept(target)` holds. */
function bodyLocalLinks(parsed, accept) {
  const related = sectionRange(parsed, (h) => h.text.trim() === "Related");
  const links = [];
  let fence = null;
  parsed.lines.forEach((text, i) => {
    const marker = text.match(/^\s*(```+|~~~+)/);
    if (marker) {
      if (fence && text.trim().startsWith(fence)) fence = null;
      else if (!fence) fence = marker[1];
      return;
    }
    if (fence || (related && i >= related.start && i < related.end)) return;
    for (const m of text.replace(/`[^`]*`/g, "").matchAll(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
      const target = m[1].split("#")[0];
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || !accept(target)) continue;
      links.push({ target, line: i + 1 });
    }
  });
  return links;
}

function readSafe(p) {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
}

/** Resolve a category relative to the ADR root, or a numbered ADR by its repository or root-relative path. */
function documentTarget(adrRoot, target) {
  if (!target) return { path: adrRoot, file: false, category: null };
  const file = isAdrFile(path.basename(target));
  if (!file && target.endsWith(".md")) usage("expected a numbered ADR filename");
  const root = path.resolve(adrRoot);
  const fromCwd = path.resolve(target);
  const candidate =
    file && fromCwd.startsWith(root + path.sep) ? fromCwd : path.resolve(root, target);
  const relative = path.relative(root, candidate);
  const outside = (rel) => rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel);
  if (
    outside(relative) ||
    (existsSync(candidate) && outside(path.relative(realpathSync(root), realpathSync(candidate))))
  )
    usage("the review target must be inside the ADR directory");
  return { path: path.join(adrRoot, relative), file, category: relative.split(path.sep).join("/") };
}

// ── main ──────────────────────────────────────────────────────────────────
function main() {
  const opts = parseArgs(process.argv.slice(2));
  const rep = new Report();

  const adrRoot = opts.adrDir;
  const repository = opts.target && opts.documentsOnly ? new Report() : rep;
  if (!existsSync(adrRoot) || !statSync(adrRoot).isDirectory()) {
    // No ADR tree → nothing to lint. Not an error (a fresh repo hasn't run
    // /adr-new yet); say so and exit clean.
    if (opts.target)
      rep.error("target-missing", opts.target, "the selected ADR directory does not exist");
    finish(rep, opts, `no ADR directory: ${adrRoot} (no ADRs yet)`, repository);
    return;
  }

  // ── load mapping ─────────────────────────────────────────────────────
  const mappingPath = path.join(adrRoot, ".mapping.json");
  let mapping = null;
  if (existsSync(mappingPath)) {
    try {
      mapping = JSON.parse(readFileSync(mappingPath, "utf8"));
      for (const issue of validateMappingShape(mapping)) {
        if (issue.level === "error") repository.error(`map-${issue.code}`, mappingPath, issue.msg);
        else repository.warn(`map-${issue.code}`, mappingPath, issue.msg);
      }
    } catch (e) {
      repository.error("mapping-parse", mappingPath, `failed to parse JSON: ${e.message}`);
    }
  } else {
    repository.warn(
      "mapping-missing",
      mappingPath,
      "mapping file is absent (proceeding from the ADR directories on disk)",
    );
  }

  // ── discover ADR files on disk ────────────────────────────────────────
  const target = documentTarget(adrRoot, opts.target);
  const stat = statSync(target.path, { throwIfNoEntry: false });
  const present = target.file ? stat?.isFile() : stat?.isDirectory();
  if (!present && opts.target) {
    // A grouping category may legitimately have an empty index entry and no directory.
    if (stat || target.file || !Object.hasOwn(mapping?.categories ?? {}, target.category))
      rep.error("target-missing", target.path, "the selected ADR file or category was not found");
  }
  const entries = !present
    ? []
    : target.file
      ? [target.path]
      : findFiles(
          target.path,
          (name) => isAdrFile(name) || isDecisionLog(name) || dataDocFormat(name) !== null,
        );
  const files = entries.filter((file) => isAdrFile(path.basename(file)));
  // paths relative to repo root (docs/adr/...), forward-slashed for matching
  const relFromRepo = (p) => path.relative(process.cwd(), p).split(path.sep).join("/");
  const diskAdrs = new Set(files.map(relFromRepo));

  // mapping's declared ADR set + the Status it records per path. The adrs[]
  // records are the ADR index (path + Status + summary); the README carries no
  // separate list, so the harness reconciles disk ↔ mapping only, and cross-
  // checks each record's status against the ADR body below.
  const mappedAdrs = new Set();
  const mappedStatusByPath = new Map();
  if (mapping?.categories) {
    for (const entry of Object.values(mapping.categories))
      for (const rec of Array.isArray(entry?.adrs) ? entry.adrs : []) {
        const p = rec && typeof rec === "object" ? rec.path : rec;
        if (typeof p === "string" && p) {
          mappedAdrs.add(p);
          if (rec && typeof rec === "object" && "status" in rec)
            mappedStatusByPath.set(p, rec.status);
        }
      }
  }

  // ── per-ADR checks ────────────────────────────────────────────────────
  // (Anti-pattern segments on mapping KEYS are covered by validateMappingShape;
  // the per-ADR loop below independently checks the on-disk DIRECTORY path so a
  // mapping-less repo is still linted.)
  const dataLinks = new Map(); // data document -> [{ adr, where }]
  const reliedOn = new Map(); // repository-relative ADR path -> has a Relied-on boundary
  const adrLinks = []; // ADR-to-ADR links: { file, where, resolved, retired }
  for (const file of files) {
    const rel = relFromRepo(file);
    const relFromAdr = path.relative(adrRoot, file).split(path.sep).join("/");
    const where = rel;
    const base = path.basename(file);

    // filename canonicality
    const fn = checkFilename(base);
    if (!fn.ok) rep.error("filename", where, filenameMsg(fn));

    // path depth ≤2 category segments
    const depth = categoryDepth(relFromAdr);
    if (depth > 2)
      rep.error(
        "path-depth",
        where,
        `category is ${depth} segments deep (max 2 — 3-segment nesting is forbidden)`,
      );

    // R5a: anti-pattern segment on the directory path (works without mapping)
    const dirSegs = relFromAdr.split("/").slice(0, -1);
    for (const seg of dirSegs)
      if (ANTIPATTERN_SEGMENTS.has(seg))
        rep.error(
          "anti-pattern-dir",
          where,
          `directory segment "${seg}" is a technical layer name (forbidden)`,
        );

    const body = readSafe(file);
    if (body == null) {
      rep.error("read", where, "cannot read the file");
      continue;
    }

    // title header number == filename number
    const numFromName = base.slice(0, 4);
    const titleMatch = body.match(/^#\s+ADR\s+0*(\d+)\s*[:.]/m) || body.match(/^#\s+0*(\d+)[.:]/m);
    if (titleMatch) {
      const titleNum = String(titleMatch[1]).padStart(4, "0");
      if (titleNum !== numFromName)
        rep.error(
          "title-number",
          where,
          `title number (${titleNum}) does not match the filename number (${numFromName})`,
        );
    }

    // R1: Status enum/format + mapping-index agreement. The adrs[] record's
    // status is the single ADR-status index (README has none), so it must
    // mirror the body's ## Status line — adr-impl/adr-sync update both in
    // lockstep. A mismatch means the index went stale.
    const headings = parseHeadings(body);
    reliedOn.set(rel, hasReliedOnBoundary(headings));
    const status = bodyStatus(headings);
    if (!status.present) rep.error("status-missing", where, "no ## Status section");
    else {
      const val = status.value;
      const st = classifyStatus(val);
      if (!st.ok)
        rep.error("status-enum", where, `Status "${val ?? ""}" — ${statusReason(st.reason)}`);
      else if (mapping?.categories && mappedStatusByPath.has(rel)) {
        const mapped = String(mappedStatusByPath.get(rel) || "").trim();
        if (mapped !== val)
          rep.error(
            "status-index-mismatch",
            where,
            `.mapping.json status "${mapped}" does not match the body's ## Status "${val}"`,
          );
      }
    }

    // required sections
    const secs = checkSections(headings);
    for (const m of secs.missingHard)
      rep.error("section-missing", where, `missing required section: ## ${m}`);
    if (!secs.hasAlternatives)
      rep.warn("alternatives-missing", where, "no alternatives section (recommended)");
    if (!secs.hasDrivers)
      rep.warn("drivers-missing", where, "no Decision Drivers section (recommended)");
    if (
      !secs.missingHard.includes("Decision") &&
      !["Deprecated", "Superseded"].includes(statusKind(status.value)) &&
      !hasRequirementContract(headings)
    )
      rep.warn(
        "requirement-contract-missing",
        where,
        "no `### Requirement contract` heading under Decision: the implementation review extracts requirement rows only from it, so rows under another heading are reviewed as one Decision row and the whole ADR is re-derived; move them under that heading",
      );

    // R13: Decision Drivers count 3-5
    const dr = countDrivers(headings);
    if (dr.present && (dr.count < 3 || dr.count > 5))
      rep.warn("drivers-count", where, `${dr.count} Decision Drivers (3-5 recommended)`);

    // R14: one credible alternative or a constraint explanation can suffice.
    // Structure can detect an empty section; judging its rationale needs semantic review.
    if (alternativesText(headings) === "")
      rep.warn(
        "alternatives-empty",
        where,
        "empty alternatives section; explain the comparison or constraint",
      );

    // R10: Related-link targets resolve on disk
    const retired = ["Deprecated", "Superseded"].includes(statusKind(status.value));
    for (const target of relatedLinkTargets(headings)) {
      const resolved = path.resolve(path.dirname(file), target);
      if (!existsSync(resolved))
        rep.error("related-broken", where, `Related link target does not exist: ${target}`);
      else if (!retired) {
        // A link to a replaced decision names its successor, unless this ADR is that successor.
        const replaced = supersededTarget(resolved);
        if (replaced && replaced.successor !== path.resolve(file))
          rep.warn(
            "related-superseded",
            where,
            `Related link points at a Superseded ADR: ${target}; ${
              replaced.successor
                ? `link its successor ${relFromRepo(replaced.successor)}`
                : "link its successor"
            } instead, unless the replaced decision itself is the context`,
          );
      }
    }

    // The same for markdown links in the rest of the body. A rollup that
    // repointed Related but left a body link at a deleted or renumbered ADR
    // otherwise passed clean.
    for (const { target, line } of bodyMarkdownLinks(headings)) {
      if (!existsSync(path.resolve(path.dirname(file), target)))
        rep.error(
          "body-link-broken",
          `${where}:${line}`,
          `body link target does not exist: ${target} (after a rollup removal or renumber, repoint it to the final path)`,
        );
    }

    // ADR-to-ADR links, judged for coupling once every file is read.
    for (const link of [
      ...relatedLinkTargets(headings).map((t) => ({ target: t, where })),
      ...bodyMarkdownLinks(headings).map((l) => ({
        target: l.target,
        where: `${where}:${l.line}`,
      })),
    ]) {
      const resolved = path.resolve(path.dirname(file), link.target);
      if (isAdrFile(path.basename(resolved)) && existsSync(resolved))
        adrLinks.push({ file, where: link.where, resolved, retired });
    }

    // Links to data documents: the dependency declaration from the ADR to the
    // values it needs. A broken one leaves the contract without its values.
    for (const { target, line } of bodyLocalLinks(headings, (t) => dataDocFormat(t) !== null)) {
      let decoded = target;
      try {
        decoded = decodeURI(target);
      } catch {
        // keep the literal target
      }
      const resolved = path.resolve(path.dirname(file), decoded);
      if (!existsSync(resolved)) {
        rep.error(
          "body-link-broken",
          `${where}:${line}`,
          `data document link target does not exist: ${target}`,
        );
        continue;
      }
      if (!dataLinks.has(resolved)) dataLinks.set(resolved, []);
      dataLinks.get(resolved).push({ adr: file, where: `${where}:${line}` });
    }

    // R2: code-reference depth (advisory)
    for (const hit of codeRefHits(body))
      rep.warn(
        "code-ref-depth",
        `${where}:${hit.line}`,
        `suspected file-level code reference: ${hit.text}`,
      );

    // R18 (form half): a value written as a code constant. The value itself may
    // well belong here — requirement values must stay — but the identifier that
    // holds it does not. Advisory: the reviewer decides requirement vs tuning.
    for (const hit of constantAssignmentHits(body))
      rep.warn(
        "value-as-constant",
        `${where}:${hit.line}`,
        `value written in code-constant form: ${hit.text} — if it is a requirement value, rewrite it as a domain sentence (e.g. "a chat session is capped at 20 turns — pricing policy"); if it is an implementation tuning value, move it to the code`,
      );

    // R8 (disk→mapping): this file must be listed in .mapping.json adrs[].
    // .mapping.json is the single ADR index (README has no ADR list), so an
    // on-disk ADR missing from it is a hard orphan.
    if (mapping?.categories && !mappedAdrs.has(rel))
      rep.error("index-orphan-mapping", where, "absent from every adrs[] in .mapping.json");
  }

  // ── data documents ────────────────────────────────────────────────────
  // A data document lives in a category folder, never at the ADR root (the
  // root holds the index and rule documents). Its owner is an ADR in the same
  // folder that links it; a link from another context depends on that
  // context's data instead of its published behavior.
  const contextOf = (p) => path.relative(adrRoot, p).split(path.sep)[0];
  const dataDocs = entries.filter(
    (file) =>
      dataDocFormat(path.basename(file)) !== null &&
      path.dirname(path.resolve(file)) !== path.resolve(adrRoot),
  );
  for (const file of dataDocs) {
    const rel = relFromRepo(file);
    const text = readSafe(file);
    if (text === null) {
      rep.error("read", rel, "cannot read the file");
      continue;
    }
    for (const issue of checkDataDoc(loadDataDoc(file, text), rel))
      if (issue.level === "error") rep.error(issue.code, issue.where, issue.msg);
      else rep.warn(issue.code, issue.where, issue.msg);
    const links = dataLinks.get(path.resolve(file)) ?? [];
    if (!links.some((l) => path.dirname(path.resolve(l.adr)) === path.dirname(path.resolve(file))))
      rep.error(
        "data-doc-unowned",
        rel,
        "no ADR in this folder links this data document from its body; the ADR that defines the data links it, or the file is removed",
      );
  }
  for (const [doc, links] of dataLinks)
    for (const link of links)
      if (contextOf(link.adr) !== contextOf(doc))
        rep.warn(
          "data-doc-cross-context-link",
          link.where,
          `links another context's data document (${relFromRepo(doc)}); rely on that context's published behavior under Relied-on boundary instead`,
        );

  // ── coupling: no path links across contexts, no provider naming consumers ─
  // Adding or moving a decision must not edit ADRs it does not own, and another
  // context is relied on through its published element, never its file layout.
  // Advisory: the reviewer judges and fixes. A retired ADR's lifecycle links
  // (Superseded and its successor) are exempt.
  const categoryOf = new Map();
  for (const [key, entry] of Object.entries(mapping?.categories ?? {}))
    for (const rec of Array.isArray(entry?.adrs) ? entry.adrs : [])
      if (typeof rec?.path === "string") categoryOf.set(path.resolve(rec.path), key);
  for (const link of adrLinks) {
    if (link.retired || retiredFile(link.resolved)) continue;
    const target = relFromRepo(link.resolved);
    if (contextOf(link.file) !== contextOf(link.resolved)) {
      rep.warn(
        "cross-context-adr-link",
        link.where,
        `links another context's ADR (${target}); name the published element and its context under Relied-on boundary instead, or drop the link when nothing is relied on`,
      );
      continue;
    }
    const from = categoryOf.get(path.resolve(link.file));
    const to = categoryOf.get(link.resolved);
    const consumerDeps = mapping?.categories?.[to]?.dependsOn;
    if (from && to && from !== to && Array.isArray(consumerDeps) && consumerDeps.includes(from))
      rep.warn(
        "provider-links-consumer",
        link.where,
        `links its consumer ${target} (category "${to}" depends on "${from}"); a providing ADR states its published contract without naming consumers, so adding a consumer edits no provider — drop the link`,
      );
  }

  // ── cross-context prerequisites declare what they rely on ──────────────
  // A dependsOn edge into another context orders implementation; what the
  // dependent decision relies on belongs in its own Relied-on boundary so the
  // context reads alone. Advisory: the reviewer judges the content.
  if (mapping?.categories)
    for (const [key, entry] of Object.entries(mapping.categories)) {
      const context = key.split("/")[0];
      const cross = (Array.isArray(entry?.dependsOn) ? entry.dependsOn : []).filter(
        (dep) => typeof dep === "string" && dep.split("/")[0] !== context,
      );
      if (!cross.length) continue;
      const current = (Array.isArray(entry?.adrs) ? entry.adrs : []).filter(
        (rec) =>
          typeof rec?.path === "string" &&
          reliedOn.has(rec.path) &&
          !["Deprecated", "Superseded"].includes(statusKind(rec.status ?? "")),
      );
      if (current.length && !current.some((rec) => reliedOn.get(rec.path)))
        rep.warn(
          "dependson-without-relied-on",
          mappingPath,
          `category "${key}" depends on another context (${cross.join(", ")}) but none of its ADRs has a Relied-on boundary; state the relied-on element, meaning, values and failure assumptions there, or drop the edge when nothing must be implemented first`,
        );
    }

  // ── mapping→disk: every adrs[] path exists ────────────────────────────
  if (mapping?.categories) {
    for (const [key, entry] of Object.entries(mapping.categories)) {
      // R6: a category's table documents exist (paths are repository-relative).
      if (
        !target.file &&
        (!target.category || key === target.category || key.startsWith(target.category + "/"))
      )
        for (const doc of Array.isArray(entry?.tableDocs) ? entry.tableDocs : [])
          if (typeof doc === "string" && doc && !existsSync(path.resolve(doc)))
            rep.warn(
              "tabledocs-missing",
              mappingPath,
              `tableDocs of category "${key}" names a file that does not exist: ${doc}; create the table document in the same change unit or correct the path`,
            );
      for (const rec of Array.isArray(entry?.adrs) ? entry.adrs : []) {
        const a = rec && typeof rec === "object" ? rec.path : rec;
        if (typeof a !== "string" || !a) continue; // shape errors already reported
        if (target.file && a !== relFromRepo(target.path)) continue;
        if (
          !target.file &&
          target.category &&
          key !== target.category &&
          !key.startsWith(target.category + "/")
        )
          continue;
        if (!diskAdrs.has(a))
          rep.error(
            "mapping-dangling-adr",
            mappingPath,
            `adrs path for category "${key}" does not exist on disk: ${a}`,
          );
      }
    }
  }

  // ── numbering gaps (rollup advisory, warning-only) ────────────────────
  // Group in-scope on-disk ADRs by category (directory under the ADR root) and
  // flag any category whose NNNN sequence has a hole. This is NOT an error:
  // split, sync and rollup preserve gaps by default. A warning grants no
  // permission to rename files or reopen a settled user choice.
  if (!target.file) {
    const byCategory = new Map();
    for (const file of files) {
      const relFromAdr = path.relative(adrRoot, file).split(path.sep).join("/");
      const cat = relFromAdr.split("/").slice(0, -1).join("/") || "(root)";
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat).push(path.basename(file));
    }
    for (const g of numberingGaps(byCategory))
      rep.warn(
        "numbering-gap",
        `docs/adr/${g.category}`,
        `numbering gap: ${g.missing.map((n) => String(n).padStart(4, "0")).join(", ")} missing ` +
          `(present: ${g.present.map((n) => String(n).padStart(4, "0")).join(", ")}). ` +
          `Keep existing numbers by default; adr-rollup renumbers only on an explicit user request and approved old → new paths. Do not repeat a settled gap choice. ` +
          `(A gap left by split or adr-sync is normal; leave it alone.)`,
      );
  }

  // ── decision-log ADR pointers resolve on disk ─────────────────────────
  // The log is a convention file (no NNNN- name, absent from .mapping.json), so
  // no per-ADR check reads it — yet adr-rollup's step 7 renumber moves the very
  // ADR its "current ADR" pointer names. After the move, a missed repoint leaves
  // a log pointing at a deleted path that the per-ADR link checks never read:
  // they cover only NNNN-*.md bodies. Error, not warning: a log whose pointer is
  // dead has lost the one reference that makes the entry traceable.
  for (const logFile of entries.filter((file) => isDecisionLog(path.basename(file)))) {
    const rel = relFromRepo(logFile);
    const body = readSafe(logFile);
    if (body === null) continue;
    // The log follows the ADR body rule: no PRD citation (authoring-rules "Decision log").
    for (const [index, line] of body.split(/\r?\n/).entries())
      if (PRD_CITATION.test(line))
        rep.warn(
          "decision-log-prd-reference",
          `${rel}:${index + 1}`,
          `decision log cites a PRD (${line.trim().slice(0, 80)}); state the reason in decision terms — the ADR, not the PRD, is the implementation authority`,
        );
    for (const target of decisionLogLinkTargets(body)) {
      if (!existsSync(path.resolve(path.dirname(logFile), target))) {
        rep.error(
          "decision-log-link-broken",
          rel,
          `decision-log link target does not exist: ${target} (after a rollup renumber, repoint the "current ADR" pointer to the new path)`,
        );
      }
    }
  }

  // ── seeded rule docs trail the installed plugin ───────────────────────
  // /adr-new seeds these only when absent, so a repo seeded once keeps the rule
  // set it got that day forever. Every rule added upstream then stops existing
  // for that repo — and because the docs ARE the source of truth every reviewer
  // reads, the axis does not fail loudly, it just goes unjudged. Warning rather
  // than error: stale rules do not make an ADR wrong, and a repo may deliberately
  // pin or hand-edit its copy. Reported once for the doc set, not per ADR.
  {
    const installed = readSafe(path.join(HERE, "..", ".claude-plugin", "plugin.json"));
    let pluginVersion = null;
    if (installed !== null) {
      try {
        pluginVersion = JSON.parse(installed).version ?? null;
      } catch {
        pluginVersion = null; // an unreadable manifest is not the linted repo's fault
      }
    }
    if (pluginVersion) {
      const stale = [];
      let present = 0;
      let stamped = 0;
      for (const doc of SEEDED_RULE_DOCS) {
        const body = readSafe(path.join(adrRoot, doc));
        if (body === null) continue; // absent docs are /adr-new's seeding step, not this check
        present++;
        const seeded = rulesVersion(body);
        if (seeded === null) continue; // hand-written or pre-stamp copy — nothing to compare
        stamped++;
        if (compareVersions(seeded, pluginVersion) < 0) stale.push(`${doc} (${seeded})`);
      }
      if (stale.length) {
        repository.warn(
          "rules-doc-stale",
          `docs/adr`,
          `seeded rule docs trail the installed plugin (${pluginVersion}): ${stale.join(", ")}. ` +
            `Rules added upstream since then are absent from this repo, so reviewers cannot judge those axes ` +
            `against its own source of truth. Re-seed from \${CLAUDE_PLUGIN_ROOT}/templates/adr/, keeping any ` +
            `local edits you meant to keep.`,
        );
      } else if (present > 0 && stamped === 0) {
        repository.warn(
          "rules-doc-unstamped",
          `docs/adr`,
          `no rule doc carries an adr-writer:rules-version stamp, so staleness cannot be detected. ` +
            `These docs predate the stamp — re-seed from \${CLAUDE_PLUGIN_ROOT}/templates/adr/ to pick it up.`,
        );
      }
    }

    // 0.5.0 split the seeded docs by role: README.md is the directory index,
    // concepts.md is the working model (the abstraction ladder, the gray zone,
    // the dependency model, Status transitions). A repo seeded before that has
    // all of it inside README.md and no concepts.md at all.
    //
    // The stale-stamp check above cannot catch this: it only compares docs that
    // are PRESENT, and skips an absent one as "/adr-new's seeding job". So the
    // one doc a reader is told to open first would go unreported precisely when
    // it does not exist. Call it out by name instead — reviewers cite concepts.md
    // sections, and against the old layout every one of those citations misses.
    const readmeBody = readSafe(path.join(adrRoot, "README.md"));
    if (readmeBody !== null) {
      const conceptsBody = readSafe(path.join(adrRoot, "concepts.md"));
      // Headings that moved to concepts.md in 0.5.0. Matched at heading position
      // so a passing mention in prose ("see the gray zone") is not a hit.
      const MOVED = [
        [/^#{2,3}\s+.*gray zone/im, "the gray zone"],
        [/^#{2,3}\s+.*[Dd]ependencies run one way/m, "the dependency model"],
        [/^#{2,3}\s+Status\s*$/m, "Status + automatic transitions"],
        [/^#{2,3}\s+.*regeneration test/im, "the regeneration test"],
      ];
      // Strip fenced blocks first: README legitimately keeps the ADR template,
      // and that fence contains a literal "## Status" heading for authors to
      // copy. Matching it would flag the correct layout as duplicated.
      const readmeProse = readmeBody.replace(/^```[\s\S]*?^```/gm, "");
      const leftover = MOVED.filter(([re]) => re.test(readmeProse)).map(([, name]) => name);
      if (conceptsBody === null) {
        repository.warn(
          "rules-doc-layout-legacy",
          `docs/adr`,
          `concepts.md is missing: this repo predates the README/concepts split. The working model ` +
            `(abstraction ladder, gray zone, dependency model, Status transitions) now lives in ` +
            `docs/adr/concepts.md while README.md is the index — so prompts citing "concepts.md <section>" ` +
            `find nothing here. Run /adr-new to seed concepts.md and shrink README.md to the index, ` +
            `carrying over any hand-edits in the moved sections. Until then every reader falls back ` +
            `to README.md, so nothing breaks.`,
        );
      } else if (leftover.length) {
        // Both files exist but README still holds sections concepts.md now owns.
        // This is worse than the not-yet-migrated case: two copies of the same
        // rule can disagree, and a reader has no way to tell which went stale —
        // the exact duplication the abstraction ladder forbids.
        repository.warn(
          "rules-doc-layout-duplicated",
          `docs/adr`,
          `README.md still holds sections that concepts.md now owns (${leftover.join(", ")}). ` +
            `Two copies of one rule can drift apart with no way to tell which is current. ` +
            `Delete them from README.md — keep it as the index (what an ADR is, the template, ` +
            `where the ADR list lives) — after checking concepts.md carries any edits you made here.`,
        );
      }
    }
  }

  // ── adr-invariants.sh (a)/(b) sub-run ─────────────────────────────────
  let invExit = 0;
  if (opts.invariants && (!opts.documentsOnly || present)) {
    const invScript = path.join(HERE, "adr-invariants.sh");
    const invariantArgs = [invScript, "--adr-dir", opts.documentsOnly ? target.path : adrRoot];
    if (opts.documentsOnly) invariantArgs.push("--prd-records");
    const r = spawnSync("bash", invariantArgs, {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    invExit = r.status ?? -1;
    if (invExit === 2) {
      rep.error(
        "invariants-env",
        invScript,
        `adr-invariants.sh environment error (exit 2): ${(r.stderr || "").trim()}`,
      );
    } else if (invExit === 1 && opts.documentsOnly) {
      // Each record is path NUL line:source LF. The path and the source may both contain colons.
      const hits = /([^\0]+)\0([1-9]\d*):([^\n]*)(?:\n|$)/gy;
      const output = r.stdout ?? "";
      let offset = 0;
      for (const match of output.matchAll(hits)) {
        const where = relFromRepo(match[1]);
        rep.add("error", "invariants", where, `${where}:${match[2]}:${match[3]}`, {
          line: Number(match[2]),
          adrRule: "R15",
        });
        offset += match[0].length;
      }
      if (!offset || offset !== output.length)
        rep.error("invariants-env", invScript, "could not attribute all ADR→PRD matches");
    } else if (invExit === 1) {
      // fold each reported reverse-ref line as an error
      for (const line of (r.stdout || "").split("\n")) {
        const t = line.trim();
        if (t && !t.startsWith("✓")) rep.error("invariants", invScript, t);
      }
    } else if (invExit !== 0 || r.error) {
      rep.error(
        "invariants-spawn",
        invScript,
        "failed to run adr-invariants.sh (check bash and the script)",
      );
    }
  }

  finish(
    rep,
    opts,
    files.length === 0 ? "no ADR files to check" : null,
    repository,
    files.map(relFromRepo),
  );
}

// ── helpers ────────────────────────────────────────────────────────────────
function filenameMsg(fn) {
  const map = {
    "stale-fN-prefix":
      "stale fN- prefix in the filename (Feature IDs never go in filenames or category keys — canonical is NNNN-kebab-title.md)",
    uppercase: "uppercase in the filename (kebab-case only)",
    "not-canonical": "not canonical form (NNNN-kebab-case-title.md)",
  };
  return `${fn.basename} — ${map[fn.reason] || fn.reason}`;
}

function statusReason(reason) {
  return (
    {
      empty: "value is empty",
      "informal-status": "informal status (Implemented/Done/Completed are forbidden)",
      "proposed-should-not-carry-date": "Proposed carries no date",
      "backlog-should-not-carry-date": "Backlog carries no date",
      "missing-date": "missing date (Accepted/Deprecated require (YYYY-MM-DD))",
      "date-only":
        "parentheses carry the date only (Accepted/Deprecated (YYYY-MM-DD) — no trailing references, explanations, or feature IDs)",
      "superseded-needs-adr-link":
        "Superseded requires a link to the successor ADR (Superseded by [ADR ...](link))",
      unrecognized: "not an allowed Status value (Backlog/Proposed/Accepted/Deprecated/Superseded)",
    }[reason] || reason
  );
}

function finish(rep, opts, note, repository, documents = []) {
  const passes = (report) => !report.errors.length && !(opts.warnAsError && report.warns.length);
  const scoped = repository !== rep;
  const ok = passes(rep) && passes(repository);
  const errors = [...rep.errors],
    warnings = [...rep.warns];
  if (scoped) {
    errors.push(...repository.errors.map((item) => ({ ...item, scope: "repository" })));
    warnings.push(...repository.warns.map((item) => ({ ...item, scope: "repository" })));
  }
  const scope = scoped
    ? { target: opts.target, documentsOk: passes(rep), repositoryOk: passes(repository) }
    : undefined;
  if (opts.json) {
    process.stdout.write(
      JSON.stringify(
        {
          ok,
          errors,
          warnings,
          scope,
          note: note || undefined,
          documents: opts.documentsOnly ? documents : undefined,
          warnAsError: (opts.documentsOnly && opts.warnAsError) || undefined,
        },
        null,
        2,
      ) + "\n",
    );
  } else {
    const lines = ["## ADR Structure Lint"];
    if (scope)
      lines.push(
        `- ${opts.target}: ${scope.documentsOk ? "clean" : "failed"}; repository checks: ${scope.repositoryOk ? "clean" : "failed"}`,
      );
    if (note) lines.push(`- ${note}`);
    for (const [label, items] of [
      ["✗ Errors", errors],
      ["⚠ Warnings", warnings],
    ]) {
      if (!items.length) continue;
      lines.push(`\n### ${label} (${items.length})`);
      for (const item of items)
        lines.push(
          `- [${item.rule}] ${item.where}${item.scope ? " (repository)" : ""}\n    ${item.msg}`,
        );
    }
    if (!errors.length && !warnings.length) lines.push("\n✓ ADR structure clean");
    else if (!errors.length) lines.push(`\n✓ no errors (${warnings.length} warning(s))`);
    process.stdout.write(lines.join("\n") + "\n");
  }
  process.exitCode = ok ? 0 : 1;
}

main();
