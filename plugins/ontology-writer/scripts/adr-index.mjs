#!/usr/bin/env bun
// adr-index.mjs — the ADR index, derived from disk.
//
// An ADR is registered by existing: every `NNNN-*.md` file in a category folder
// under the ADR directory belongs to that folder's category. Its Status is the
// body's `## Status` line and its one-line summary is the body's `Summary:` line.
// `.mapping.json` keeps only category metadata (feature, dependsOn, realizes,
// tableDocs, subdomainType), so adding an ADR to an existing category edits no
// shared file, and Status or summary can never disagree with the body.
//
// Callers keep reading the familiar shape — `categories[key].adrs[]` records of
// `{ path, status, summary }` — from `withDiskAdrs`, which overlays the records
// found on disk onto the parsed metadata. A legacy mapping that still lists
// `adrs` is read the same way: its records register nothing and decide no
// Status; only a summary missing from the body falls back to the record. The
// `migrate` command moves those summaries into the bodies and drops the lists.
//
// Usage:
//   bun adr-index.mjs list    [--adr-dir DIR] [--index FILE] [--category KEY ...]
//     print the derived index as JSON; each --category keeps that key and the
//     categories nested under it, so a lookup reads only candidate decisions.
//   bun adr-index.mjs migrate [--adr-dir DIR] [--index FILE] [--check]
//     move legacy adrs[] summaries into ADR bodies and remove the adrs[] lists;
//     --check writes nothing and exits 1 when a migration is pending.
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bodyStatus, isAdrFile } from "./adr-lint-lib.mjs";

const SUMMARY_LINE = /^Summary:[ \t]*(.*?)[ \t]*$/;
const UNSAFE_SUMMARY = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const posix = (p) => p.split(path.sep).join("/");

/** The lines of `text` before its first `## ` heading: the ADR's header block. */
function headerEnd(lines) {
  const at = lines.findIndex((line) => /^##\s/.test(line));
  return at === -1 ? lines.length : at;
}

/** The body's one-line summary (the `Summary:` line above the first section), or null. */
export function bodySummary(text) {
  const lines = String(text).split(/\r?\n/);
  for (const line of lines.slice(0, headerEnd(lines))) {
    const m = SUMMARY_LINE.exec(line);
    if (m) return m[1] || null;
  }
  return null;
}

/** Whether `summary` is a safe one-line summary (at most 240 characters, no control characters). */
export function validSummary(summary) {
  return typeof summary === "string" && summary.length <= 240 && !UNSAFE_SUMMARY.test(summary);
}

/**
 * `text` with its `Summary:` line set to `summary`: an existing line is replaced,
 * otherwise one is added as its own paragraph after the `Date:` line (or after the
 * title). Every other line keeps its own terminator.
 */
export function setBodySummary(text, summary) {
  if (!validSummary(summary))
    throw new Error("summary must be one line and at most 240 characters");
  const parts = String(text).split(/(\r?\n)/);
  const lines = parts.filter((_, i) => i % 2 === 0);
  const end = headerEnd(lines);
  const line = `Summary: ${summary}`;
  const existing = lines.slice(0, end).findIndex((l) => SUMMARY_LINE.test(l));
  if (existing !== -1) {
    parts[existing * 2] = line;
    return parts.join("");
  }
  let anchor = lines.slice(0, end).findIndex((l) => /^Date:/.test(l));
  if (anchor === -1) anchor = lines.slice(0, end).findIndex((l) => /^#\s/.test(l));
  const eol = parts[1] ?? "\n";
  if (anchor === -1) return `${line}${eol}${eol}${parts.join("")}`;
  if (anchor * 2 + 1 >= parts.length) parts.push(eol, "");
  // A blank line on each side keeps the summary its own paragraph.
  const next = anchor + 1;
  if (lines[next] === "" && next < lines.length - 1)
    parts.splice((next + 1) * 2, 0, line, eol, "", eol);
  else parts.splice(next * 2, 0, "", eol, line, eol);
  return parts.join("");
}

/** Whether a parsed mapping still lists ADRs in `adrs` (the legacy index form). */
export function hasLegacyAdrs(mapping) {
  return Object.values(mapping?.categories ?? {}).some((entry) => Array.isArray(entry?.adrs));
}

/**
 * Every ADR file under `adrDir`: its category (folder path under the ADR
 * directory), repository-relative path, body Status and body summary. Files
 * directly in the ADR directory are rule documents, not ADRs, and hidden folders
 * are skipped.
 */
export function discoverAdrs(adrDir, root = process.cwd()) {
  const base = path.resolve(root, adrDir);
  const found = [];
  let realBase = base;
  try {
    realBase = realpathSync(base);
  } catch {
    // A missing ADR directory holds no ADR.
  }
  // A linked ADR file is registered like any other, but its text is read only when
  // the link stays inside the ADR directory; readers that open it check the rest.
  const readable = (file, linked) => {
    if (!linked) return true;
    try {
      const rel = path.relative(realBase, realpathSync(file));
      return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
    } catch {
      return false;
    }
  };
  const walk = (dir) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (
        (entry.isFile() || entry.isSymbolicLink()) &&
        isAdrFile(entry.name) &&
        dir !== base
      ) {
        let text = "";
        try {
          if (readable(file, entry.isSymbolicLink())) text = readFileSync(file, "utf8");
        } catch {
          // An unreadable ADR is still registered; its Status reads as missing.
        }
        found.push({
          category: posix(path.relative(base, dir)),
          path: posix(path.relative(root, file)),
          status: bodyStatus(text).value,
          summary: bodySummary(text),
        });
      }
    }
  };
  if (existsSync(base) && statSync(base).isDirectory()) walk(base);
  return found;
}

/**
 * The index in its familiar shape: `mapping`'s category metadata with each
 * category's `adrs` replaced by the records found on disk. A category folder with
 * ADRs but no metadata entry gets an entry holding only `adrs`; a metadata entry
 * without ADRs keeps an empty list. A legacy record supplies only a summary the
 * body lacks. Pure: `discovered` comes from `discoverAdrs`.
 */
export function deriveAdrIndex(mapping, discovered) {
  const legacySummary = new Map();
  for (const entry of Object.values(mapping?.categories ?? {}))
    for (const rec of Array.isArray(entry?.adrs) ? entry.adrs : [])
      if (typeof rec?.path === "string" && typeof rec.summary === "string" && rec.summary.trim())
        legacySummary.set(rec.path, rec.summary);
  const categories = {};
  for (const [key, entry] of Object.entries(mapping?.categories ?? {})) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const { adrs: _legacy, ...meta } = entry;
      categories[key] = { ...meta, adrs: [] };
    } else categories[key] = entry;
  }
  for (const adr of discovered) {
    const entry = categories[adr.category];
    const target =
      entry && typeof entry === "object" && !Array.isArray(entry)
        ? entry
        : (categories[adr.category] = { adrs: [] });
    const summary = adr.summary ?? legacySummary.get(adr.path) ?? null;
    target.adrs.push({
      path: adr.path,
      status: adr.status,
      ...(summary === null ? {} : { summary }),
    });
  }
  return { ...(mapping ?? {}), categories };
}

/**
 * `deriveAdrIndex` over a captured file set (`{ [repo-relative path]: text }`):
 * each `NNNN-*.md` file in a category folder under `adrDir` is an ADR.
 */
export function withFileAdrs(mapping, files, adrDir = "docs/adr") {
  const prefix = `${posix(adrDir).replace(/\/$/, "")}/`;
  const discovered = Object.keys(files ?? {})
    .filter((file) => file.startsWith(prefix) && isAdrFile(path.posix.basename(file)))
    .map((file) => ({ file, category: path.posix.dirname(file.slice(prefix.length)) }))
    .filter(
      ({ category }) => category !== "." && !category.split("/").some((s) => s.startsWith(".")),
    )
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(({ file, category }) => {
      const text = typeof files[file] === "string" ? files[file] : "";
      return { category, path: file, status: bodyStatus(text).value, summary: bodySummary(text) };
    });
  return deriveAdrIndex(mapping, discovered);
}

/** `mapping` with each category's ADRs read from disk (see `deriveAdrIndex`). */
export function withDiskAdrs(mapping, { adrDir = "docs/adr", root = process.cwd() } = {}) {
  return deriveAdrIndex(mapping, discoverAdrs(adrDir, root));
}

/**
 * The metadata to write back: `index` without the derived `adrs` lists, and
 * without entries that held nothing else. A legacy mapping keeps its lists until
 * it is migrated, so writers on an unmigrated repository leave them coherent.
 */
export function metadataOnly(index) {
  const categories = {};
  for (const [key, entry] of Object.entries(index?.categories ?? {})) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      categories[key] = entry;
      continue;
    }
    const { adrs: _derived, ...meta } = entry;
    if (Object.keys(meta).length) categories[key] = meta;
  }
  return { ...(index ?? {}), categories };
}

/**
 * The files a migration writes: each ADR whose body lacks a summary its legacy
 * record has, and the mapping without `adrs` lists. Empty when nothing is pending.
 */
export function migrationPlan(mapping, { adrDir = "docs/adr", root = process.cwd() } = {}) {
  if (!hasLegacyAdrs(mapping)) return [];
  const writes = [];
  for (const adr of discoverAdrs(adrDir, root)) {
    if (adr.summary) continue;
    const rec = Object.values(mapping.categories)
      .flatMap((entry) => (Array.isArray(entry?.adrs) ? entry.adrs : []))
      .find((r) => r?.path === adr.path && typeof r.summary === "string" && r.summary.trim());
    if (!rec || !validSummary(rec.summary)) continue;
    const file = path.resolve(root, adr.path);
    writes.push({ file, content: setBodySummary(readFileSync(file, "utf8"), rec.summary) });
  }
  return writes;
}

/**
 * `index` restricted to the categories named by `keys` and those nested under
 * them (`media` keeps `media` and `media/upload`). No keys keep the whole index.
 */
export function scopeIndex(index, keys = []) {
  if (!keys.length || !index?.categories) return index;
  const kept = Object.entries(index.categories).filter(([key]) =>
    keys.some((k) => key === k || key.startsWith(`${k}/`)),
  );
  return { ...index, categories: Object.fromEntries(kept) };
}

function atomicWrite(file, content) {
  const temp = `${file}.adr-index-${process.pid}.tmp`;
  writeFileSync(temp, content);
  renameSync(temp, file);
}

function main(argv) {
  const [command, ...rest] = argv;
  let adrDir = process.env.ALPS_ADR_DIR || "docs/adr";
  let indexFile = null;
  let check = false;
  const categories = [];
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if ((arg === "--adr-dir" || arg === "--index" || arg === "--category") && rest[i + 1]) {
      if (arg === "--adr-dir") adrDir = rest[++i];
      else if (arg === "--index") indexFile = rest[++i];
      else categories.push(rest[++i].replace(/\/+$/, ""));
    } else if (arg === "--check") check = true;
    else return usage(`unknown argument: ${arg}`);
  }
  if (command !== "list" && command !== "migrate") return usage("command is list or migrate");
  if (categories.length && command !== "list") return usage("--category applies to list");
  const mappingFile = path.resolve(indexFile ?? path.join(adrDir, ".mapping.json"));
  const mapping = existsSync(mappingFile) ? JSON.parse(readFileSync(mappingFile, "utf8")) : null;
  if (command === "list") {
    const index = scopeIndex(withDiskAdrs(mapping, { adrDir }), categories);
    process.stdout.write(`${JSON.stringify(index, null, 2)}\n`);
    return 0;
  }
  if (!hasLegacyAdrs(mapping)) {
    console.log("ADR index is already derived from disk; nothing to migrate.");
    return 0;
  }
  const bodies = migrationPlan(mapping, { adrDir });
  if (check) {
    console.log(
      `Migration pending: ${bodies.length} ADR summar${bodies.length === 1 ? "y" : "ies"} to move into bodies, and the adrs lists to remove from ${posix(path.relative(process.cwd(), mappingFile))}. Run: bun adr-index.mjs migrate`,
    );
    return 1;
  }
  for (const { file, content } of bodies) atomicWrite(file, content);
  atomicWrite(mappingFile, `${JSON.stringify(metadataOnly(mapping), null, 2)}\n`);
  console.log(
    `Migrated the ADR index: moved ${bodies.length} summar${bodies.length === 1 ? "y" : "ies"} into ADR bodies and removed the adrs lists.`,
  );
  return 0;
}

function usage(message) {
  console.error(`Error: ${message}`);
  console.error(
    "Usage: bun adr-index.mjs list [--category KEY ...] | migrate [--check] [--adr-dir DIR] [--index FILE]",
  );
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
