#!/usr/bin/env bun
// rule-sections.mjs — print named sections of the seeded rule documents, so a
// workflow reads the rules it cites instead of whole documents.
//
// A section is a heading with everything below it up to the next heading of the
// same or a higher level (its subsections included; --own stops at the first
// subsection). The repository's copy under the ADR directory is the source of
// truth; a section it lacks comes from the installed template and says so
// (the copy may predate the rule: rules-doc-stale), and a repository seeded
// before the README/concepts split is read from README.md for concepts.md sections.
// The output ends with the headings not printed, to open on demand.
//
// Usage:
//   bun rule-sections.mjs [--adr-dir DIR] [--own] [--toc] [--set <name>]...
//                         [--skip "<doc>#<heading>[::own]"]... "<doc>#<heading>[::own]"...
// Sets: author, author-draft, author-write, author-check, layout, reviewer, reviewer-check.
// With --set, the table of contents also omits the sections of that set's siblings
// (the sets sharing its prefix), which the same workflow prints at its own step.
//   e.g. "concepts.md#Status" "concepts.md#The abstraction ladder::own"
// `::own` (or --own for every request) stops a section at its first subsection.
// `--skip` names a section this session already printed and still holds: a request
// for it prints a one-line marker instead of the text (a skipped full section also
// covers its `::own` form, not the other way round).
// A heading matches its exact text or, when unique, the text before " — " or "(".
// Exit codes: 0 every section found, 1 a section is in neither copy, 2 usage.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEEDED_RULE_DOCS, parseHeadings, rulesVersion } from "./adr-lint-lib.mjs";

const TEMPLATES = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "templates", "adr");

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.error(
    'Usage: bun rule-sections.mjs [--adr-dir DIR] [--own] [--toc] [--set <name>]... [--skip "<doc>#<heading>"]... "<doc>#<heading>"...',
  );
  process.exit(2);
}

function readOrNull(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/**
 * Named section sets for roles whose rule set is long. Each set prints within a
 * host's inline tool output (about 30,000 characters), so no host saves it to a
 * file or truncates it. /adr-new prints `author` (whether and where a decision
 * belongs) and `author-draft` (what the ADR records) before eliciting, `layout`
 * on the new-ADR path, `author-write` (how it is written) when drafting and
 * `author-check` for its R1-R20 self-check; Status, changes to an existing ADR,
 * data documents and the dependency model print on demand. The adr-reviewer prints `reviewer` and
 * `reviewer-check`, whose rules print their further cited sections on demand.
 */
const LAYOUT = [
  "structure.md#Directory structure — DDD domain (bounded context) × feature (vertical slice)::own",
  "structure.md#Anti-pattern categories (forbidden for both context folders and feature sub-folders)",
];
const CHECKLIST = "authoring-rules.md#ADR review checklist";
export const SECTION_SETS = Object.freeze({
  author: [
    "concepts.md#The abstraction ladder::own",
    "concepts.md#Named applications of the same test",
    "concepts.md#What an ADR is not (anti-patterns)",
    "authoring-rules.md#ADR admission gate — decide whether the decision belongs here",
    "authoring-rules.md#Decision identity check — update before create",
    // The regeneration test without what a document review establishes, which reviews print.
    "authoring-rules.md#What an ADR must satisfy — the regeneration test::own",
    "authoring-rules.md#Reviewable contract rows and observable evidence",
    "authoring-rules.md#Relied-on boundaries — each context stands on its own",
    "authoring-rules.md#Intent completeness and provability::own",
    "authoring-rules.md#The requirement gate and two filters",
    "authoring-rules.md#One ADR = one decision",
  ],
  // What to keep / exclude own the gray zone, so concepts.md's summary of it is not printed.
  // Requirements without the change order for an existing contract, which revisions print.
  "author-draft": [
    "authoring-rules.md#Requirements — what the result must honor::own",
    "authoring-rules.md#Concrete numbers — keep requirement values, drop tuning values",
    "authoring-rules.md#Non-numeric requirements — value sets, mandatory fields, permissions, ordering",
    "authoring-rules.md#Requirements live in the code and in the ADR — layers, not duplication::own",
    "authoring-rules.md#What to exclude from an ADR",
    "authoring-rules.md#What to keep in an ADR",
    "authoring-rules.md#Decision Drivers",
    "authoring-rules.md#Decision-changing assumptions — use the existing structure",
    "authoring-rules.md#Alternatives — realistic comparison, not a quota",
  ],
  "author-write": [
    "README.md#ADR template",
    "authoring-rules.md#Reading order — intent before detail",
    "authoring-rules.md#Final-state wording — record the result, not the transition",
    "authoring-rules.md#Prose style — say it in the fewest words, in the active voice",
    "authoring-rules.md#Code references — folder level only",
    "authoring-rules.md#API section",
    "authoring-rules.md#DB schema and access patterns — one change unit",
    "authoring-rules.md#Diagram selection",
    "authoring-rules.md#Conventions",
  ],
  "author-check": [CHECKLIST],
  layout: LAYOUT,
  reviewer: [
    "concepts.md#The abstraction ladder::own",
    "concepts.md#Named applications of the same test",
    "authoring-rules.md#ADR admission gate — decide whether the decision belongs here",
    "concepts.md#What an ADR covers — the gray zone between business and code",
    "concepts.md#Dependencies run one way; references are written in neither direction",
    "concepts.md#Status::own",
    "concepts.md#Automatic transition rules",
  ],
  "reviewer-check": [CHECKLIST, ...LAYOUT],
});

/** The sets printed beside `name` (same prefix before "-"), whose sections a table of contents omits. */
export function siblingSets(name) {
  const family = name.split("-")[0];
  return Object.keys(SECTION_SETS).filter((other) => other.split("-")[0] === family);
}

const short = (text) => text.split(/ — | \(/)[0].trim();

/** The section `heading` names in `text`, or null; `own` excludes subsections. */
export function findSection(text, heading, { own = false } = {}) {
  const { lines, heads } = parseHeadings(text);
  let index = heads.findIndex((h) => h.text.trim() === heading);
  if (index < 0) {
    const loose = heads.flatMap((h, i) => (short(h.text) === short(heading) ? [i] : []));
    if (loose.length !== 1) return null;
    index = loose[0];
  }
  const head = heads[index];
  const next = heads.slice(index + 1).find((h) => (own ? true : h.level <= head.level));
  return {
    heading: head.text,
    text: lines
      .slice(head.line, next?.line ?? lines.length)
      .join("\n")
      .trimEnd(),
    lineStart: head.line + 1,
    lineEnd: next?.line ?? lines.length,
  };
}

export function ruleSections(requests, { adrDir = "docs/adr", own = false, covered = [] } = {}) {
  const docs = new Map();
  const doc = (name, where) => {
    const key = `${where}:${name}`;
    if (!docs.has(key))
      docs.set(
        key,
        readOrNull(
          where === "repository" ? path.resolve(adrDir, name) : path.join(TEMPLATES, name),
        ),
      );
    return docs.get(key);
  };
  const printed = new Map();
  /** The copy holding a request's section: the repository first; a legacy layout keeps the concepts material in README.md. */
  const locate = ({ name, heading, own: ownOnly }) => {
    const candidates = [
      ["repository", name],
      ...(name === "concepts.md" && doc("concepts.md", "repository") === null
        ? [["repository", "README.md"]]
        : []),
      ["template", name],
    ];
    for (const [where, file] of candidates) {
      const text = doc(file, where);
      if (text === null) continue;
      const section = findSection(text, heading, { own: own || ownOnly });
      if (section) return { where, file, text, section };
    }
    return null;
  };
  const results = requests.map((request) => {
    const { name, heading } = request;
    const found = locate(request);
    if (found) {
      const { where, file, text, section } = found;
      if (!printed.has(`${where}:${file}`)) printed.set(`${where}:${file}`, new Set());
      // The printed line range, so the table of contents skips what it already holds.
      printed.get(`${where}:${file}`).add([section.lineStart - 1, section.lineEnd]);
      return {
        doc: name,
        heading: section.heading,
        source:
          where === "repository"
            ? path.join(adrDir, file).split(path.sep).join("/")
            : `template ${file}`,
        version: rulesVersion(text),
        note:
          where === "template"
            ? doc(name, "repository") === null
              ? `the repository has no ${name}; read from the installed template`
              : "absent from the repository copy; read from the installed template (the copy may predate this rule)"
            : file !== name
              ? "read from README.md (the repository predates the README/concepts split)"
              : null,
        text: section.text,
      };
    }
    return {
      doc: name,
      heading,
      source: null,
      note: "in neither the repository copy nor the template",
      text: null,
    };
  });
  // Sections a sibling set prints are not "other" sections of a document this call read.
  for (const request of covered) {
    const found = locate(request);
    const key = found && `${found.where}:${found.file}`;
    if (found && printed.has(key))
      printed.get(key).add([found.section.lineStart - 1, found.section.lineEnd]);
  }
  // The remaining headings of every document read, to open on demand.
  const toc = [];
  for (const [key, seen] of printed) {
    const [where, file] = key.split(":");
    const { heads } = parseHeadings(doc(file, where));
    toc.push({
      doc: file,
      source: where,
      headings: heads
        .filter(
          (h) => h.level >= 2 && ![...seen].some(([from, to]) => h.line >= from && h.line < to),
        )
        .map((h) => `${"#".repeat(h.level)} ${h.text}`),
    });
  }
  return { results, toc };
}

/** A heading's short form: the text before " — " or "(", as heading lookup accepts. */
const shortHeading = (heading) => heading.split(" — ")[0].split("(")[0].trim();

/** Whether an already printed section (`skip`) covers a request for `wanted`. */
export function covers(skip, wanted) {
  if (skip.name !== wanted.name) return false;
  const same =
    skip.heading === wanted.heading || shortHeading(skip.heading) === shortHeading(wanted.heading);
  return same && (!skip.own || wanted.own);
}

function parseRequest(arg) {
  const at = arg.indexOf("#");
  // A path names the seeded document of its last segment.
  const name = arg.slice(0, at).split(/[\\/]/).pop();
  if (at < 1 || !SEEDED_RULE_DOCS.includes(name) || !arg.slice(at + 1).trim())
    usage(`a request is "<doc>#<heading>" with doc one of ${SEEDED_RULE_DOCS.join(", ")}: ${arg}`);
  // `doc#Heading::own` prints the heading's own text without its subsections.
  const target = arg.slice(at + 1).trim();
  const ownOnly = target.endsWith("::own");
  return { name, heading: ownOnly ? target.slice(0, -5).trim() : target, own: ownOnly };
}

function main(argv) {
  let adrDir = "docs/adr";
  let own = false;
  let showToc = false;
  const requests = [];
  const skips = [];
  const sets = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--adr-dir") {
      adrDir = argv[++i];
      if (!adrDir) usage("--adr-dir requires a value");
    } else if (arg === "--own") own = true;
    else if (arg === "--toc") showToc = true;
    else if (arg === "--set") {
      const name = argv[++i];
      if (!SECTION_SETS[name])
        usage(`--set must be one of ${Object.keys(SECTION_SETS).join(", ")}`);
      sets.push(name);
      argv.splice(i + 1, 0, ...SECTION_SETS[name]);
    } else if (arg === "--skip") {
      const spec = argv[++i];
      if (!spec) usage("--skip requires a section");
      skips.push(parseRequest(spec));
    } else if (arg === "-h" || arg === "--help") usage();
    else if (arg.startsWith("--")) usage(`unknown option: ${arg}`);
    else requests.push(parseRequest(arg));
  }
  if (!requests.length) usage("name at least one section");
  const covered = [...new Set(sets.flatMap(siblingSets))]
    .filter((name) => !sets.includes(name))
    .flatMap((name) => SECTION_SETS[name].map(parseRequest));
  const { results, toc } = ruleSections(requests, { adrDir, own, covered });
  const out = [];
  for (const [i, r] of results.entries()) {
    const wanted = { ...requests[i], own: requests[i].own || own };
    if (r.text && skips.some((skip) => covers(skip, wanted))) {
      out.push(`<!-- ${r.doc} # ${r.heading} — skipped: already printed in this session -->`);
      continue;
    }
    out.push(
      `<!-- ${r.doc} # ${r.heading} — ${r.source ?? "NOT FOUND"}${r.version ? ` (rules ${r.version})` : ""}${r.note ? `; ${r.note}` : ""} -->`,
    );
    if (r.text) out.push(r.text, "");
  }
  if (showToc)
    for (const t of toc)
      out.push(`<!-- other sections of ${t.doc} (${t.source}): -->`, ...t.headings, "");
  process.stdout.write(out.join("\n") + "\n");
  process.exit(results.every((r) => r.text) ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));
