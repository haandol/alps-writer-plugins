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
//   bun rule-sections.mjs [--adr-dir DIR] [--own] [--toc] "<doc>#<heading>"...
//   e.g. "concepts.md#Status" "authoring-rules.md#Final-state wording"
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
    'Usage: bun rule-sections.mjs [--adr-dir DIR] [--own] [--toc] "<doc>#<heading>"...',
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
  };
}

export function ruleSections(requests, { adrDir = "docs/adr", own = false } = {}) {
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
  const results = requests.map(({ name, heading }) => {
    // The repository copy first; a legacy layout keeps the concepts material in README.md.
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
      const section = findSection(text, heading, { own });
      if (!section) continue;
      if (!printed.has(`${where}:${file}`)) printed.set(`${where}:${file}`, new Set());
      printed.get(`${where}:${file}`).add(section.heading);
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
  // The remaining headings of every document read, to open on demand.
  const toc = [];
  for (const [key, seen] of printed) {
    const [where, file] = key.split(":");
    const { heads } = parseHeadings(doc(file, where));
    toc.push({
      doc: file,
      source: where,
      headings: heads
        .filter((h) => h.level >= 2 && !seen.has(h.text))
        .map((h) => `${"#".repeat(h.level)} ${h.text}`),
    });
  }
  return { results, toc };
}

function main(argv) {
  let adrDir = "docs/adr";
  let own = false;
  let showToc = false;
  const requests = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--adr-dir") {
      adrDir = argv[++i];
      if (!adrDir) usage("--adr-dir requires a value");
    } else if (arg === "--own") own = true;
    else if (arg === "--toc") showToc = true;
    else if (arg === "-h" || arg === "--help") usage();
    else if (arg.startsWith("--")) usage(`unknown option: ${arg}`);
    else {
      const at = arg.indexOf("#");
      const name = arg.slice(0, at);
      if (at < 1 || !SEEDED_RULE_DOCS.includes(name) || !arg.slice(at + 1).trim())
        usage(
          `a request is "<doc>#<heading>" with doc one of ${SEEDED_RULE_DOCS.join(", ")}: ${arg}`,
        );
      requests.push({ name, heading: arg.slice(at + 1).trim() });
    }
  }
  if (!requests.length) usage("name at least one section");
  const { results, toc } = ruleSections(requests, { adrDir, own });
  const out = [];
  for (const r of results) {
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
