#!/usr/bin/env bun
// Find registered decision documents, then follow their original contracts.
// Usage: bun adr-search.mjs --query TEXT [--category KEY] [--root DIR]
//        [--adr-dir DIR] [--limit N] [--offset N] [--json]
//        bun adr-search.mjs --list [--status STATUS] [--category KEY] [--root DIR] [--adr-dir DIR] [--json]
//        bun adr-search.mjs --resolve PATH_OR_KEY [--root DIR] [--adr-dir DIR] [--json]
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  bodyStatus,
  classifyStatus,
  isAdrFile,
  parseHeadings,
  STATUS_KINDS,
  statusKind,
  validateMappingShape,
} from "./adr-lint-lib.mjs";
import { parseSearchQuery, SearchInputError, searchUnits } from "./search/search-text.mjs";
import { withDiskAdrs } from "./adr-index.mjs";

const NOTE =
  "Navigation only: search hits are not a complete requirement contract. Before changing a decision, check the relevant index entries, full candidate decisions and prerequisites; widen the search for unclear owners or shared boundaries. Relevance is not approval or implementation status.";
const relative = (root, file) => path.relative(root, file).split(path.sep).join("/");
const inside = (root, file) => {
  const rel = path.relative(root, file);
  return rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel);
};

function readText(file) {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file));
  if (text.includes("\0")) throw new Error("document contains NUL characters");
  return text;
}

/** Preserve original section ranges, including fenced samples and child sections. */
function sections(body) {
  const { heads, lines } = parseHeadings(body);
  const found = heads.filter((h) => h.level >= 2);
  const parts = [];
  for (const [i, heading] of found.entries()) {
    const end =
      found.slice(i + 1).find((next) => next.level <= heading.level)?.line ?? lines.length;
    parts.push({
      title: heading.text,
      lineStart: heading.line + 1,
      lineEnd: end,
      body: lines.slice(heading.line, end).join("\n"),
    });
  }
  if (!parts.length)
    parts.push({ title: heads[0]?.text ?? "Document", lineStart: 1, lineEnd: lines.length, body });
  const title = heads.find((h) => h.level === 1);
  return { title: title?.text, titleLine: (title?.line ?? 0) + 1, parts };
}

/**
 * Read only registered files under the selected document root. Invalid source
 * state stays diagnostic evidence; a search hit never makes it a valid decision.
 */
function readCorpus({ root, adrDir, category }) {
  const indexPath = path.resolve(root, adrDir, ".mapping.json");
  const label = (file) => relative(root, file);
  const diagnostics = [];
  const add = (code, where, message) => diagnostics.push({ code, where, message });
  let mapping;
  try {
    mapping = JSON.parse(readText(indexPath));
  } catch (error) {
    add("index-unreadable", label(indexPath), error.message);
    return { units: [], diagnostics, found: null };
  }
  const issues = validateMappingShape(mapping).filter((i) => i.level === "error");
  for (const issue of issues) add("index-" + issue.code, label(indexPath), issue.msg);
  if (issues.length) return { units: [], diagnostics, found: null };
  // ADRs register by their files: each category's list is read from disk.
  mapping = withDiskAdrs(mapping, { adrDir, root });
  const entries = Object.entries(mapping.categories).filter(
    ([key]) => !category || key === category || key.startsWith(category + "/"),
  );
  if (!entries.length && category) {
    add("category-not-found", label(indexPath), "no matching category: " + category);
    return { units: [], diagnostics, found: false };
  }
  const adrRoot = path.resolve(root, adrDir);
  let canonicalRoot;
  try {
    canonicalRoot = realpathSync(adrRoot);
  } catch (error) {
    add("document-root-unreadable", label(adrRoot), error.message);
    return { units: [], diagnostics, found: null };
  }
  const units = [],
    documents = [],
    seen = new Set();
  for (const [key, entry] of entries) {
    for (const record of entry.adrs) {
      const file = path.resolve(root, record.path);
      if (path.dirname(file) !== path.join(adrRoot, key) || !isAdrFile(path.basename(file))) {
        add(
          "document-path-invalid",
          record.path,
          "the indexed file is not a decision document of its category",
        );
        continue;
      }
      let body;
      try {
        const canonical = realpathSync(file);
        if (!inside(canonicalRoot, canonical))
          throw new Error("document resolves outside the selected decision root");
        if (seen.has(canonical))
          throw new Error("the same document is registered through multiple paths");
        seen.add(canonical);
        body = readText(file);
      } catch (error) {
        add("document-unreadable", record.path, error.message);
        continue;
      }
      const status = bodyStatus(body).value;
      const trusted = classifyStatus(status).ok && status === record.status;
      if (!trusted)
        add(
          "status-mismatch",
          record.path,
          "body Status " +
            JSON.stringify(status) +
            " does not agree with indexed Status " +
            JSON.stringify(record.status),
        );
      const parsed = sections(body);
      const title = parsed.title ?? path.basename(file);
      documents.push({
        path: record.path,
        category: key,
        title,
        status,
        indexedStatus: record.status,
        trusted,
        summary: record.summary ?? "",
      });
      const documentSource = {
        path: record.path,
        lineStart: parsed.titleLine,
        lineEnd: parsed.titleLine,
      };
      const common = {
        path: record.path,
        category: key,
        title,
        status,
        indexedStatus: record.status,
        trusted,
      };
      for (const part of parsed.parts) {
        const source = { path: record.path, lineStart: part.lineStart, lineEnd: part.lineEnd };
        units.push({
          id: record.path + "#" + part.lineStart,
          identifier: record.path,
          title,
          source,
          titleSource: documentSource,
          fields: [
            { name: "heading", value: part.title, source },
            {
              name: "summary",
              value: record.summary ?? "",
              source: { path: label(indexPath), category: key },
            },
            { name: "body", value: part.body, source },
          ],
          result: { ...common, section: part.title, source },
        });
      }
    }
  }
  return { units, documents, diagnostics, found: true };
}

/** Return one representative section per document, with a bounded, stable continuation. */
export function searchAdrs(input) {
  const options = {
    root: process.cwd(),
    adrDir: "docs/adr",
    category: null,
    limit: 10,
    offset: 0,
    ...input,
  };
  options.root = path.resolve(options.root);
  const terms = parseSearchQuery(options.query);
  if (!terms.length) throw new SearchInputError("--query requires nonempty text");
  if (!Number.isSafeInteger(options.limit) || options.limit < 1 || options.limit > 100)
    throw new SearchInputError("--limit must be an integer from 1 to 100");
  if (!Number.isSafeInteger(options.offset) || options.offset < 0)
    throw new SearchInputError("--offset must be a non-negative integer");
  const corpus = readCorpus(options);
  const byId = new Map(corpus.units.map((unit) => [unit.id, unit]));
  const hits = searchUnits(corpus.units, options.query);
  const documents = new Map();
  for (const hit of hits) {
    const unit = byId.get(hit.id);
    // Every unit also carries the document title and index summary, so a section
    // matches only when its own heading and body hold every term.
    const own = new Set(
      hit.matches
        .filter((match) => match.field === "body" || match.field === "heading")
        .flatMap((match) => match.terms),
    );
    const sectionMatch = terms.every((term) => own.has(term));
    if (!documents.has(unit.result.path)) {
      documents.set(unit.result.path, {
        ...unit.result,
        ...(hit.tier > 0 || !sectionMatch
          ? { section: "Document metadata", source: unit.titleSource }
          : {}),
        relevance: { score: hit.score, kind: hit.kind },
        matches: hit.matches,
        matchingSections: sectionMatch ? 1 : 0,
      });
    } else if (sectionMatch) documents.get(unit.result.path).matchingSections++;
  }
  const all = [...documents.values()];
  const results = all.slice(options.offset, options.offset + options.limit);
  const nextOffset =
    options.offset + results.length < all.length ? options.offset + results.length : null;
  const scope = { root: options.root, adrDir: options.adrDir, category: options.category };
  return {
    query: options.query,
    scope,
    found: corpus.found,
    complete: corpus.diagnostics.length === 0,
    navigationOnly: true,
    note: NOTE,
    diagnostics: corpus.diagnostics,
    page: {
      offset: options.offset,
      limit: options.limit,
      returned: results.length,
      total: all.length,
      nextOffset,
    },
    next:
      nextOffset === null
        ? null
        : { query: options.query, ...scope, limit: options.limit, offset: nextOffset },
    results,
  };
}

export function renderAdrSearch(result) {
  const lines = [
    NOTE,
    "Search: " + result.query,
    "Scope: " + (result.scope.category ?? "all registered decisions"),
    "Completeness: " +
      (result.complete
        ? "current readable sources checked"
        : "INCOMPLETE — inspect source diagnostics"),
  ];
  for (const d of result.diagnostics) lines.push("[" + d.code + "] " + d.where + ": " + d.message);
  lines.push(
    "Page: " +
      result.page.offset +
      ", returned " +
      result.page.returned +
      " of " +
      result.page.total,
  );
  for (const row of result.results) {
    lines.push(
      row.path +
        ":" +
        row.source.lineStart +
        "-" +
        row.source.lineEnd +
        " [" +
        (row.status ?? "unknown") +
        "]",
    );
    lines.push("  " + row.title + " / " + row.section);
    lines.push(
      "  Match: " +
        row.relevance.kind +
        "; " +
        row.matches.map((m) => m.field + " = " + m.terms.join(", ")).join("; "),
    );
    lines.push(
      "  Matching sections: " + row.matchingSections + (row.trusted ? "" : "; Status is untrusted"),
    );
  }
  if (result.next) lines.push("Next: " + JSON.stringify(result.next));
  return lines.join("\n") + "\n";
}

/** Every decision document file under the root, in sorted order, for a project without a usable index. */
function walkAdrFiles(dir, found = []) {
  let entries = [];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith(".")) walkAdrFiles(file, found);
    else if (entry.isFile() && isAdrFile(entry.name)) found.push(file);
  }
  return found;
}

/**
 * List the decision documents with their body Status — the registered ones when the
 * index is usable, otherwise every decision file under the root — optionally only
 * one Status. Replaces reading each document by hand to find, say, the Proposed ones.
 */
export function listAdrs(input) {
  const options = { root: process.cwd(), adrDir: "docs/adr", category: null, ...input };
  options.root = path.resolve(options.root);
  if (options.status !== undefined && !STATUS_KINDS.includes(options.status))
    throw new SearchInputError("--status must be one of " + STATUS_KINDS.join(", "));
  const corpus = readCorpus(options);
  let documents = corpus.documents;
  let indexed = true;
  if (!documents) {
    // No usable index: the decision files on disk, as /adr-impl falls back to.
    indexed = false;
    const adrRoot = path.resolve(options.root, options.adrDir);
    documents = walkAdrFiles(adrRoot)
      .map((file) => {
        const category = relative(adrRoot, path.dirname(file));
        let body = "";
        try {
          body = readText(file);
        } catch (error) {
          corpus.diagnostics.push({
            code: "document-unreadable",
            where: relative(options.root, file),
            message: error.message,
          });
        }
        return {
          path: relative(options.root, file),
          category,
          title: sections(body).title ?? path.basename(file),
          status: bodyStatus(body).value,
          indexedStatus: null,
          trusted: false,
          summary: "",
        };
      })
      .filter(
        (d) =>
          !options.category ||
          d.category === options.category ||
          d.category.startsWith(options.category + "/"),
      );
  }
  const results = documents.filter(
    (d) => !options.status || statusKind(d.status) === options.status,
  );
  return {
    list: true,
    status: options.status ?? null,
    scope: { root: options.root, adrDir: options.adrDir, category: options.category },
    indexed,
    complete: corpus.diagnostics.length === 0,
    diagnostics: corpus.diagnostics,
    total: results.length,
    results,
  };
}

export function renderAdrList(result) {
  const what = result.status ?? "all";
  const lines = [
    `Decisions (${what}): ${result.total}` +
      (result.indexed ? "" : " — no usable index; listed from the decision files on disk"),
  ];
  for (const d of result.diagnostics) lines.push("[" + d.code + "] " + d.where + ": " + d.message);
  for (const [i, row] of result.results.entries())
    lines.push(
      `${i + 1}. ${row.category} — ${row.title} (${row.path}) [${row.status ?? "no Status"}]` +
        (result.indexed && !row.trusted ? "; Status is untrusted" : ""),
    );
  return lines.join("\n") + "\n";
}

const titlePart = (file) => path.basename(file).replace(/^\d{4}-/, "");

/**
 * The renames git recorded under the decision root, as old → new path pairs, oldest
 * first. The pathspec is the whole root: narrowing it to the old title would hide a
 * rename that also changed the title, because git then sees only a deletion.
 */
function gitRenames(root, adrDir) {
  const run = spawnSync(
    "git",
    ["log", "--all", "--reverse", "--diff-filter=R", "--name-status", "--format=", "--", adrDir],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (run.status !== 0) return null;
  return run.stdout
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((cells) => /^R\d*$/.test(cells[0]) && cells.length === 3)
    .map(([, from, to]) => ({ from, to }));
}

/**
 * Resolve an /adr-impl target argument: a category key (or its unambiguous last
 * segment), a decision file path, or a path a rollup renumber moved — found first by
 * the same post-number title in its category directory, then by git rename history.
 */
export function resolveAdrTarget(input) {
  const options = { root: process.cwd(), adrDir: "docs/adr", ...input };
  options.root = path.resolve(options.root);
  const target = String(options.target ?? "").trim();
  if (!target) throw new SearchInputError("--resolve requires a path or a category key");
  const adrRoot = path.resolve(options.root, options.adrDir);
  let mapping = null;
  try {
    mapping = withDiskAdrs(JSON.parse(readText(path.join(adrRoot, ".mapping.json"))), {
      adrDir: options.adrDir,
      root: options.root,
    });
  } catch {
    mapping = null;
  }
  const keys = Object.keys(mapping?.categories ?? {});
  const recordsOf = (key) => (mapping.categories[key].adrs ?? []).map((r) => r.path);
  if (keys.includes(target))
    return { kind: "category", target, category: target, adrs: recordsOf(target) };
  if (!target.endsWith(".md")) {
    const bySegment = keys.filter((key) => key.split("/").at(-1) === target);
    if (bySegment.length === 1)
      return { kind: "category", target, category: bySegment[0], adrs: recordsOf(bySegment[0]) };
    if (bySegment.length > 1) return { kind: "ambiguous", target, candidates: bySegment };
    return { kind: "not-found", target };
  }
  const rel = relative(options.root, path.resolve(options.root, target));
  const isFile = (file) => {
    try {
      return statSync(path.resolve(options.root, file)).isFile();
    } catch {
      return false;
    }
  };
  if (isFile(rel)) return { kind: "path", target, path: rel };
  // Moved by a renumber: the same post-number title in the same category directory.
  const dir = path.resolve(options.root, path.dirname(rel));
  const title = titlePart(rel);
  const sameTitle = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => isAdrFile(name) && titlePart(name) === title)
        .map((name) => relative(options.root, path.join(dir, name)))
    : [];
  if (sameTitle.length === 1)
    return { kind: "moved", target, from: rel, path: sameTitle[0], via: "title" };
  // Otherwise follow git's recorded renames from the old path to a file that exists.
  const renames = gitRenames(options.root, options.adrDir) ?? [];
  let current = rel;
  for (const { from, to } of renames) if (from === current) current = to;
  if (current !== rel && isFile(current))
    return { kind: "moved", target, from: rel, path: current, via: "git" };
  if (sameTitle.length > 1) return { kind: "ambiguous", target, candidates: sameTitle };
  return { kind: "not-found", target };
}

export function renderAdrResolve(result) {
  switch (result.kind) {
    case "category":
      return `${result.target}: category \`${result.category}\` (${result.adrs.join(", ") || "no ADR record"})\n`;
    case "path":
      return `${result.target}: ${result.path}\n`;
    case "moved":
      return `${result.from} was moved to ${result.path} (found by ${result.via === "git" ? "git rename history" : "its title in the same category"}); confirm with the user before taking the new path.\n`;
    case "ambiguous":
      return `${result.target} is ambiguous: ${result.candidates.join(", ")}; ask which one is meant.\n`;
    default:
      return `${result.target}: no matching category or decision file; list the Proposed decisions (--list --status Proposed) and ask which to implement.\n`;
  }
}

const USAGE =
  "Usage: bun adr-search.mjs --query TEXT [--category KEY] [--root DIR] [--adr-dir DIR] [--limit N] [--offset N] [--json]\n" +
  "       bun adr-search.mjs --list [--status " +
  STATUS_KINDS.join("|") +
  "] [--category KEY] [--root DIR] [--adr-dir DIR] [--json]\n" +
  "       bun adr-search.mjs --resolve PATH_OR_KEY [--root DIR] [--adr-dir DIR] [--json]";
function main(args) {
  const options = {},
    names = {
      "--query": "query",
      "--category": "category",
      "--root": "root",
      "--adr-dir": "adrDir",
      "--limit": "limit",
      "--offset": "offset",
      "--status": "status",
      "--resolve": "target",
    };
  let json = false;
  let list = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      process.stdout.write(USAGE + "\n");
      return 0;
    }
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--list") {
      list = true;
      continue;
    }
    const name = names[arg];
    if (!name) throw new SearchInputError("unknown argument: " + arg);
    const value = args[++i];
    if (value === undefined) throw new SearchInputError(arg + " requires a value");
    if (name === "limit" || name === "offset") {
      if (!/^\d+$/.test(value)) throw new SearchInputError(arg + " requires an integer");
      options[name] = Number(value);
    } else options[name] = value;
  }
  const modes = [list, options.target !== undefined, options.query !== undefined].filter(Boolean);
  if (modes.length > 1) throw new SearchInputError("give one of --query, --list or --resolve");
  if (options.status !== undefined && !list) throw new SearchInputError("--status needs --list");
  const print = (result, render) =>
    process.stdout.write(json ? JSON.stringify(result, null, 2) + "\n" : render(result));
  if (list) {
    const result = listAdrs(options);
    print(result, renderAdrList);
    return result.complete ? 0 : 1;
  }
  if (options.target !== undefined) {
    const result = resolveAdrTarget(options);
    print(result, renderAdrResolve);
    return { category: 0, path: 0, moved: 0, ambiguous: 3 }[result.kind] ?? 1;
  }
  const result = searchAdrs(options);
  print(result, renderAdrSearch);
  return result.complete && result.found ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(
      "adr-search: " +
        error.message +
        "\n" +
        (error instanceof SearchInputError ? USAGE + "\n" : ""),
    );
    process.exitCode = error instanceof SearchInputError ? 2 : 1;
  }
}
