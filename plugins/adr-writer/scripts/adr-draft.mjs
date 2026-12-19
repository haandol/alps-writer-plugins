#!/usr/bin/env bun
// adr-draft.mjs — the /adr-new draft tree, numbering and approved save as commands
// (skills/adr-new/references/draft-and-index.md and approval-and-save.md).
//
//   init  --category KEY [--slug SLUG] [--related PATH]... [--adr-dir DIR] [--json]
//         Allocates an ignored run directory, copies the ADR tree and the Related
//         targets into <run>/draft as independent copies, records the baseline and
//         returns the next number in the category (the highest plus one; gaps stay).
//   check --run DIR [--json]
//         Lists what the draft adds or changes and runs the structure lint inside it.
//   apply --run DIR [--json]
//         After the user approved the draft: refuses targets that changed or became
//         occupied since init, a new ADR whose Status is neither Proposed nor Backlog
//         or whose category has no index entry, and conflicting index edits; merges
//         the category metadata field by field into the current index (ADRs register
//         by their files, adr-index.mjs); writes every file or none; then runs the
//         structure lint on the repository.
//
// The run directory is a disposable task checkpoint, not an approval record: apply
// runs only after the conversation's approval. Exit codes: 0 done, 1 refused or the
// lint reports errors, 2 usage.
import { createHash, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bodyStatus, checkFilename, isAdrFile, validateMappingShape } from "./adr-lint-lib.mjs";
import { hasLegacyAdrs, withDiskAdrs } from "./adr-index.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LINT = path.join(HERE, "adr-structure-lint.mjs");
const STATE = "draft.json";
const sha = (text) => createHash("sha256").update(text).digest("hex");
const posix = (p) => p.split(path.sep).join("/");

class Refusal extends Error {}

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.error(
    "Usage: bun adr-draft.mjs init --category KEY [--slug SLUG] [--related PATH]... [--adr-dir DIR] [--json]\n" +
      "       bun adr-draft.mjs check --run DIR [--json]\n" +
      "       bun adr-draft.mjs apply --run DIR [--json]",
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

/** Repository-relative files under `dir` (relative to `root`), refusing links. */
function filesUnder(root, dir, found = []) {
  const absolute = path.join(root, dir);
  let entries = [];
  try {
    entries = readdirSync(absolute, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const rel = posix(path.join(dir, entry.name));
    if (entry.isSymbolicLink())
      throw new Refusal(`${rel} is a link; a draft holds independent copies, never links`);
    if (entry.isDirectory()) filesUnder(root, rel, found);
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

/** A path inside the project that apply may write: not the run area, not Git's. */
function safeTarget(project, rel) {
  const absolute = path.resolve(project, rel);
  const inside = path.relative(project, absolute);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside))
    throw new Refusal(`${rel} is outside the project`);
  const first = posix(inside).split("/")[0];
  if ([".git", ".adr-review"].includes(first)) throw new Refusal(`${rel} is not a document path`);
  return absolute;
}

// ── run directory (report-writer references/review-artifacts.md) ─────────
function gitIgnored(project, file) {
  const run = spawnSync("git", ["check-ignore", "-q", file], { cwd: project, stdio: "ignore" });
  return run.error ? null : run.status; // 0 ignored, 1 not ignored, 128 not a repository
}

function allocateRun(project, scope) {
  const base = path.join(project, ".adr-review");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "");
  const name = () => `${stamp}-adr-new-${scope}-${randomBytes(3).toString("hex")}`;
  let note = null;
  let parent = base;
  if (!lstatSync(base, { throwIfNoEntry: false })?.isSymbolicLink()) {
    mkdirSync(base, { recursive: true });
    const probe = path.join(base, "probe", STATE);
    let status = gitIgnored(project, probe);
    if (status === 1 && !existsSync(path.join(base, ".gitignore"))) {
      writeFileSync(path.join(base, ".gitignore"), "*\n", { flag: "wx" });
      status = gitIgnored(project, probe);
    }
    if (status === 1) {
      parent = realpathSync(tmpdir());
      note =
        "the project's .adr-review/ could not be ignored, so the run is under the system temporary directory";
    } else if (status !== 0) note = "not a Git repository, so the exclusion is not Git-verified";
  } else {
    parent = realpathSync(tmpdir());
    note = ".adr-review is a link, so the run is under the system temporary directory";
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const dir = path.join(parent, name());
    try {
      mkdirSync(dir);
      return { run: dir, note };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  throw new Error("could not allocate a unique run directory");
}

// ── init ──────────────────────────────────────────────────────────────────
const CATEGORY = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)?$/;

function nextNumber(project, adrDir, category) {
  let highest = 0;
  for (const name of readdirSync(path.join(project, adrDir, category), { withFileTypes: true }))
    if (name.isFile() && isAdrFile(name.name))
      highest = Math.max(highest, Number(name.name.slice(0, 4)));
  return String(highest + 1).padStart(4, "0");
}

export function initDraft({ project, adrDir = "docs/adr", category, slug, related = [] }) {
  if (!category || !CATEGORY.test(category))
    throw new Refusal(
      `--category must be a category key of one or two lowercase segments (for example identity/login), not "${category ?? ""}"`,
    );
  const live = path.join(project, adrDir);
  let number = "0001";
  try {
    number = nextNumber(project, adrDir, category);
  } catch {
    // A new category starts at 0001.
  }
  let adrPath = null;
  if (slug !== undefined) {
    const check = checkFilename(`${number}-${slug}.md`);
    if (!check.ok)
      throw new Refusal(
        `--slug must make a canonical NNNN-kebab-title filename (lowercase letters, digits and hyphens; no Feature ID): ${slug}`,
      );
    adrPath = posix(path.join(adrDir, category, `${number}-${slug}.md`));
  }
  for (const rel of related) {
    safeTarget(project, rel);
    if (!existsSync(path.join(project, rel))) throw new Refusal(`--related ${rel} does not exist`);
  }
  const { run, note } = allocateRun(project, category.replace(/\//g, "-"));
  const draft = path.join(run, "draft");
  // Independent copies of the live tree and every Related target, links dereferenced.
  if (existsSync(live))
    cpSync(live, path.join(draft, adrDir), { recursive: true, dereference: true });
  else mkdirSync(path.join(draft, adrDir), { recursive: true });
  const mappingRel = posix(path.join(adrDir, ".mapping.json"));
  if (!existsSync(path.join(draft, mappingRel)))
    writeFileSync(path.join(draft, mappingRel), `${JSON.stringify({ categories: {} }, null, 2)}\n`);
  for (const rel of related)
    cpSync(path.join(project, rel), path.join(draft, rel), { recursive: true, dereference: true });
  // The live content each copied file started from; the skeleton index of a project
  // without one is not live, so the draft adds it.
  const baseline = {};
  const roots = [adrDir, ...related.map((rel) => posix(path.normalize(rel)))];
  for (const root of roots)
    for (const rel of lstatSync(path.join(draft, root)).isDirectory()
      ? filesUnder(draft, root)
      : [root])
      if (existsSync(path.join(project, rel)))
        baseline[rel] = sha(readFileSync(path.join(project, rel), "utf8"));
  const state = {
    version: 1,
    project,
    adrDir,
    category,
    number,
    path: adrPath,
    createdAt: new Date().toISOString(),
    baseline,
    baseMapping: readOrNull(path.join(project, mappingRel)),
  };
  writeFileSync(path.join(run, STATE), `${JSON.stringify(state, null, 2)}\n`);
  return { run, draft, category, number, path: adrPath, note };
}

// ── check / apply ─────────────────────────────────────────────────────────
function loadRun(runArg) {
  if (!runArg) throw new Refusal("--run requires the run directory init printed");
  const run = path.resolve(runArg);
  const state = JSON.parse(readOrNull(path.join(run, STATE)) ?? "null");
  if (!state || state.version !== 1) throw new Refusal(`${run} is not an adr-draft run directory`);
  return { run, draft: path.join(run, "draft"), state };
}

/** What the draft adds, changes and drops against its baseline. */
function draftChanges(draft, state) {
  const added = [];
  const changed = [];
  const seen = new Set();
  for (const rel of filesUnder(draft, ".").map((f) => f.replace(/^\.\//, ""))) {
    seen.add(rel);
    const hash = sha(readFileSync(path.join(draft, rel), "utf8"));
    if (!(rel in state.baseline)) added.push(rel);
    else if (state.baseline[rel] !== hash) changed.push(rel);
  }
  const dropped = Object.keys(state.baseline).filter((rel) => !seen.has(rel));
  return { added: added.sort(), changed: changed.sort(), dropped: dropped.sort() };
}

function lint(cwd, adrDir) {
  const run = spawnSync(
    process.execPath,
    [LINT, "--adr-dir", adrDir, "--documents-only", "--json"],
    {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  try {
    const report = JSON.parse(run.stdout);
    return {
      ok: run.status === 0,
      errors: (report.errors ?? []).map((e) => `[${e.rule}] ${e.where}: ${e.msg}`),
      warnings: (report.warnings ?? []).length,
    };
  } catch {
    return {
      ok: false,
      errors: [`structure lint did not run: ${run.stderr || run.stdout}`.trim()],
      warnings: 0,
    };
  }
}

export function checkDraft({ run: runArg }) {
  const { run, draft, state } = loadRun(runArg);
  return { run, ...draftChanges(draft, state), lint: lint(draft, state.adrDir) };
}

const json = (value) => JSON.stringify(value ?? null);

/**
 * Apply the draft's index edits onto the current index: a metadata field the draft
 * changed lands unless the current index changed it differently since the draft
 * started. ADRs register by their files, so `adrs` records are merged only into a
 * legacy index that still lists them (keeping it coherent until it is migrated) and
 * are dropped otherwise. Records and categories the draft dropped are never deleted.
 */
export function mergeMapping(base, draft, current) {
  const conflicts = [];
  const merged = structuredClone(current ?? { categories: {} });
  merged.categories ??= {};
  const legacy = hasLegacyAdrs(current);
  const baseCats = base?.categories ?? {};
  for (const [key, entry] of Object.entries(draft?.categories ?? {})) {
    const was = baseCats[key] ?? {};
    const now = (merged.categories[key] ??= {});
    for (const field of new Set([...Object.keys(was), ...Object.keys(entry)])) {
      if (field === "adrs" || json(entry[field]) === json(was[field])) continue;
      if (json(now[field]) !== json(was[field]) && json(now[field]) !== json(entry[field]))
        conflicts.push(`${key}.${field} changed in the index since the draft started`);
      else if (field in entry) now[field] = structuredClone(entry[field]);
      else delete now[field];
    }
    if (!legacy) continue;
    now.adrs ??= [];
    for (const record of entry.adrs ?? []) {
      const before = (was.adrs ?? []).find((r) => r?.path === record?.path);
      if (before && json(before) === json(record)) continue;
      const index = now.adrs.findIndex((r) => r?.path === record?.path);
      const live = index >= 0 ? now.adrs[index] : undefined;
      if (live !== undefined && json(live) !== json(before) && json(live) !== json(record))
        conflicts.push(
          `${key}: the record of ${record.path} changed in the index since the draft started`,
        );
      else if (index >= 0) now.adrs[index] = structuredClone(record);
      else now.adrs.push(structuredClone(record));
    }
  }
  return { merged, conflicts };
}

export function applyDraft({ run: runArg }) {
  const { run, draft, state } = loadRun(runArg);
  const project = state.project;
  const { added, changed, dropped } = draftChanges(draft, state);
  const mappingRel = posix(path.join(state.adrDir, ".mapping.json"));
  const files = [...added, ...changed];
  if (!files.length) throw new Refusal("the draft changes nothing; nothing was written");
  const problems = [];
  const mappingOf = (text, where) => {
    try {
      return text === null ? null : JSON.parse(text);
    } catch (error) {
      problems.push(`${where} is not valid JSON (${error.message})`);
      return null;
    }
  };
  const draftMapping = mappingOf(readOrNull(path.join(draft, mappingRel)), `draft ${mappingRel}`);
  const currentMapping = mappingOf(readOrNull(path.join(project, mappingRel)), mappingRel);
  if (state.baseMapping !== null && readOrNull(path.join(project, mappingRel)) === null)
    problems.push(
      `${mappingRel} was removed from the repository since the draft started; restore the index before saving`,
    );
  const writes = [];
  for (const rel of files.filter((f) => f !== mappingRel)) {
    const target = safeTarget(project, rel);
    const text = readFileSync(path.join(draft, rel), "utf8");
    const liveText = readOrNull(target);
    if (added.includes(rel) && liveText !== null)
      problems.push(
        `${rel} is occupied in the repository since the draft started; resolve the path before writing`,
      );
    else if (changed.includes(rel) && (liveText === null || sha(liveText) !== state.baseline[rel]))
      problems.push(
        `${rel} changed in the repository since the draft started; keep that edit, revise the draft and confirm again`,
      );
    if (rel.startsWith(state.adrDir + "/") && isAdrFile(path.basename(rel))) {
      const status = bodyStatus(text).value;
      // A new decision is a development target unless the user deferred it to Backlog.
      if (added.includes(rel) && status !== "Proposed" && status !== "Backlog")
        problems.push(
          `${rel} is a new ADR whose Status is "${status ?? ""}"; a new ADR is saved as Proposed, or as Backlog when the user asked to defer it`,
        );
      if (added.includes(rel) && !checkFilename(path.basename(rel)).ok)
        problems.push(`${rel} is not a canonical NNNN-kebab-title filename`);
      // The ADR registers by its file; its category needs only its metadata entry.
      const category = posix(path.relative(state.adrDir, path.dirname(rel)));
      if (
        added.includes(rel) &&
        category &&
        !Object.hasOwn(draftMapping?.categories ?? {}, category) &&
        !Object.hasOwn(currentMapping?.categories ?? {}, category)
      )
        problems.push(
          `${rel}: category "${category}" has no entry in ${mappingRel}; add its feature label and dependsOn (an empty list when it relies on nothing)`,
        );
    }
    writes.push({ target, text, original: liveText });
  }
  if (files.includes(mappingRel) && draftMapping) {
    const { merged, conflicts } = mergeMapping(
      mappingOf(state.baseMapping, "the baseline index"),
      draftMapping,
      currentMapping,
    );
    problems.push(...conflicts);
    problems.push(
      ...validateMappingShape(merged, withDiskAdrs(merged, { adrDir: state.adrDir, root: draft }))
        .filter((i) => i.level === "error")
        .map((i) => `merged index: [${i.code}] ${i.msg}`),
    );
    const target = safeTarget(project, mappingRel);
    writes.push({
      target,
      text: `${JSON.stringify(merged, null, 2)}\n`,
      original: readOrNull(target),
    });
  }
  if (problems.length) throw new Refusal(`nothing was written:\n  - ${problems.join("\n  - ")}`);
  // Every file or none.
  const temps = writes.map((w) => ({ ...w, temp: `${w.target}.adr-draft-${process.pid}.tmp` }));
  try {
    for (const w of temps) {
      mkdirSync(path.dirname(w.target), { recursive: true });
      writeFileSync(w.temp, w.text);
    }
    for (const w of temps) renameSync(w.temp, w.target);
  } catch (error) {
    for (const w of temps) {
      rmSync(w.temp, { force: true });
      if (w.original === null) rmSync(w.target, { force: true });
      else writeFileSync(w.target, w.original);
    }
    throw error;
  }
  return {
    run,
    written: writes.map((w) => posix(path.relative(project, w.target))),
    notWritten: dropped.length
      ? { dropped, reason: "apply never deletes; remove files through their own approval" }
      : null,
    lint: lint(project, state.adrDir),
  };
}

// ── CLI ───────────────────────────────────────────────────────────────────
function render(command, result) {
  if (command === "init")
    return (
      [
        `run: ${result.run}`,
        `draft: ${result.draft}`,
        `next number in ${result.category}: ${result.number}`,
        result.path ? `ADR path: ${result.path} (write it under the draft root)` : null,
        result.note ? `note: ${result.note}` : null,
      ]
        .filter(Boolean)
        .join("\n") + "\n"
    );
  const lines = [];
  if (command === "check") {
    for (const rel of result.added) lines.push(`+ ${rel}`);
    for (const rel of result.changed) lines.push(`~ ${rel}`);
    for (const rel of result.dropped) lines.push(`- ${rel} (apply never deletes it)`);
    if (!lines.length) lines.push("the draft changes nothing yet");
  } else {
    for (const rel of result.written) lines.push(`wrote ${rel}`);
    if (result.notWritten)
      lines.push(
        `not written: ${result.notWritten.dropped.join(", ")} — ${result.notWritten.reason}`,
      );
  }
  lines.push(
    `structure lint: ${result.lint.ok ? "no errors" : "ERRORS"}${result.lint.warnings ? ` (${result.lint.warnings} warning(s))` : ""}`,
    ...result.lint.errors.map((e) => `  ${e}`),
  );
  return lines.join("\n") + "\n";
}

function main(argv) {
  const [command, ...rest] = argv;
  if (!["init", "check", "apply"].includes(command)) usage();
  const options = { project: realpathSync(process.cwd()), related: [] };
  let asJson = false;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === "--json") {
      asJson = true;
      continue;
    }
    const field = {
      "--category": "category",
      "--slug": "slug",
      "--related": "related",
      "--adr-dir": "adrDir",
      "--run": "run",
    }[arg];
    const value = rest[++i];
    if (!field) usage(`unknown argument: ${arg}`);
    if (value === undefined || value.startsWith("--")) usage(`${arg} requires a value`);
    if (field === "related") options.related.push(value);
    else options[field] = value;
  }
  try {
    const result =
      command === "init"
        ? initDraft(options)
        : command === "check"
          ? checkDraft(options)
          : applyDraft(options);
    process.stdout.write(asJson ? `${JSON.stringify(result, null, 2)}\n` : render(command, result));
    process.exit(result.lint && !result.lint.ok ? 1 : 0);
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));
