#!/usr/bin/env bun
// rules-doc-diff.mjs — compare a repository's seeded rule documents with the
// installed plugin's templates, section by section, so a refresh shows only what
// differs (references/rule-doc-refresh.md "Version lag").
//
// Each heading path (for example "Status > Automatic transition rules") is one
// section. A section is identical, changed (with the lines only the repository has
// and the lines only the template has), template-only (a rule added upstream) or
// repository-only (a house rule or a rule the template dropped). Lines are compared
// after trimming; blank lines and the rules-version stamp are ignored. Read-only:
// the refresh itself still needs the user's approval.
//
// Usage:
//   bun rules-doc-diff.mjs [--adr-dir DIR] [--doc NAME]... [--json]
// Exit codes: 0 every compared document is identical, 1 a document differs or is
// missing, 2 usage.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  RULES_VERSION_RE,
  SEEDED_RULE_DOCS,
  parseHeadings,
  rulesVersion,
} from "./adr-lint-lib.mjs";

const TEMPLATES = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "templates", "adr");

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.error("Usage: bun rules-doc-diff.mjs [--adr-dir DIR] [--doc NAME]... [--json]");
  process.exit(2);
}

/** Sections keyed by heading path, each with its normalized nonblank lines. */
export function ruleSections(text) {
  const { lines, heads } = parseHeadings(text);
  const sections = new Map();
  const add = (key, from, to) => {
    let unique = key;
    for (let n = 2; sections.has(unique); n++) unique = `${key} #${n}`;
    sections.set(
      unique,
      lines
        .slice(from, to)
        .map((line) => line.trim())
        .filter((line) => line && !RULES_VERSION_RE.test(line)),
    );
  };
  add("(preamble)", 0, heads[0]?.line ?? lines.length);
  const trail = [];
  for (const [i, head] of heads.entries()) {
    while (trail.length && trail.at(-1).level >= head.level) trail.pop();
    trail.push(head);
    add(trail.map((h) => h.text).join(" > "), head.line + 1, heads[i + 1]?.line ?? lines.length);
  }
  if (!sections.get("(preamble)").length) sections.delete("(preamble)");
  return sections;
}

/** Compare one repository copy with its template; null text means the file is absent. */
export function compareRuleDoc(name, repoText, templateText) {
  const result = {
    name,
    repoVersion: repoText === null ? null : rulesVersion(repoText),
    templateVersion: templateText === null ? null : rulesVersion(templateText),
    state: repoText === null ? "missing" : "identical",
    identical: 0,
    changed: [],
    templateOnly: [],
    repoOnly: [],
  };
  if (repoText === null || templateText === null) return result;
  const repo = ruleSections(repoText);
  const template = ruleSections(templateText);
  for (const [heading, lines] of template) {
    const mine = repo.get(heading);
    if (!mine) result.templateOnly.push({ heading, lines: lines.length });
    else if (mine.join("\n") === lines.join("\n")) result.identical++;
    else {
      const theirs = new Set(lines);
      const ours = new Set(mine);
      result.changed.push({
        heading,
        repoOnlyLines: mine.filter((line) => !theirs.has(line)),
        templateOnlyLines: lines.filter((line) => !ours.has(line)),
      });
    }
  }
  for (const [heading, lines] of repo)
    if (!template.has(heading)) result.repoOnly.push({ heading, lines: lines.length });
  if (result.changed.length || result.templateOnly.length || result.repoOnly.length)
    result.state = "differs";
  return result;
}

function readOrNull(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function render(results) {
  const out = [];
  for (const doc of results) {
    const versions = `repository ${doc.repoVersion ?? "unstamped"} → template ${doc.templateVersion ?? "unstamped"}`;
    if (doc.state === "missing") {
      out.push(
        `${doc.name}: absent from the repository (${versions}); seeding it copies the template.`,
      );
      continue;
    }
    out.push(
      `${doc.name}: ${doc.state} (${versions}); ${doc.identical} identical, ${doc.changed.length} changed, ` +
        `${doc.templateOnly.length} template-only, ${doc.repoOnly.length} repository-only section(s)`,
    );
    for (const s of doc.templateOnly)
      out.push(`  + template-only: ${s.heading} (${s.lines} line(s))`);
    for (const s of doc.repoOnly)
      out.push(
        `  ? repository-only: ${s.heading} (${s.lines} line(s)) — a house rule to keep, or a rule the template dropped`,
      );
    for (const s of doc.changed) {
      out.push(`  ~ changed: ${s.heading}`);
      for (const line of s.repoOnlyLines) out.push(`      repository: ${line}`);
      for (const line of s.templateOnlyLines) out.push(`      template:   ${line}`);
    }
  }
  return out.join("\n") + "\n";
}

function main(argv) {
  let adrDir = "docs/adr";
  let json = false;
  const docs = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") json = true;
    else if (arg === "--adr-dir" || arg === "--doc") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) usage(`${arg} requires a value`);
      if (arg === "--adr-dir") adrDir = value;
      else if (!SEEDED_RULE_DOCS.includes(value))
        usage(`--doc must be one of ${SEEDED_RULE_DOCS.join(", ")}`);
      else docs.push(value);
    } else if (arg === "-h" || arg === "--help") usage();
    else usage(`unknown argument: ${arg}`);
  }
  const results = (docs.length ? docs : SEEDED_RULE_DOCS).map((name) =>
    compareRuleDoc(
      name,
      readOrNull(path.resolve(adrDir, name)),
      readOrNull(path.join(TEMPLATES, name)),
    ),
  );
  process.stdout.write(json ? JSON.stringify(results, null, 2) + "\n" : render(results));
  process.exit(results.every((r) => r.state === "identical") ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));
