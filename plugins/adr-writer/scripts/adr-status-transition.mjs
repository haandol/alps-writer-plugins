#!/usr/bin/env bun

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  bodyStatus,
  classifyStatus,
  isAdrFile,
  parseHeadings,
  prerequisiteGate,
  prerequisiteGateLines,
  statusDateError,
  statusKind,
  statusTransitionError,
} from "./adr-lint-lib.mjs";
import { setBodySummary, validSummary, withDiskAdrs } from "./adr-index.mjs";

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.error(
    'Usage: bun adr-status-transition.mjs <adr-path> "<status>" [--summary "<text>"] [--root <repo-root>] [--adr-dir DIR | --index FILE]\n' +
      "  <status> is Backlog, Proposed, Accepted (YYYY-MM-DD), Deprecated (YYYY-MM-DD) or\n" +
      "  Superseded by [ADR XXXX](link);\n" +
      "  a bare Accepted or Deprecated records today's local date.",
  );
  process.exit(2);
}

function parseArgs(argv) {
  const positional = [];
  let summary;
  let root = process.cwd();
  let adrDir;
  let indexFile;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--summary") {
      if (i + 1 >= argv.length) usage("--summary requires a value");
      summary = argv[++i];
      continue;
    }
    if (arg === "--root") {
      if (i + 1 >= argv.length) usage("--root requires a value");
      root = argv[++i];
      continue;
    }
    if (arg === "--adr-dir" || arg === "--index") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) usage(`${arg} requires a value`);
      if (arg === "--adr-dir") adrDir = argv[++i];
      else indexFile = argv[++i];
      continue;
    }
    if (arg.startsWith("--")) usage(`unknown option: ${arg}`);
    positional.push(arg);
  }

  if (positional.length !== 2) usage("ADR path and target status are required");
  if (adrDir && indexFile) usage("give --adr-dir or --index, not both");
  return {
    adrArg: positional[0],
    status: positional[1].trim(),
    summary,
    root: path.resolve(root),
    // Explicit selection wins; otherwise use the same index as the session hook.
    indexFile:
      indexFile ??
      (adrDir ? path.join(adrDir, ".mapping.json") : process.env.ALPS_ADR_MAPPING || undefined) ??
      "docs/adr/.mapping.json",
  };
}

function normalizeAdrPath(root, adrArg) {
  const absolute = path.resolve(root, adrArg);
  const relative = path.relative(root, absolute);
  if (relative === "" || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    usage(`ADR path must be a file inside the repository: ${adrArg}`);
  }
  return relative.split(path.sep).join("/");
}

function findStatusLine(source, adrPath) {
  const { lines, heads } = parseHeadings(source);
  const headings = heads.filter(
    (heading) => heading.level === 2 && heading.text.trim() === "Status",
  );
  if (headings.length !== 1) {
    throw new Error(
      `${adrPath}: expected exactly one "## Status" heading, found ${headings.length}`,
    );
  }

  const statusHeading = headings[0];
  const nextHeading = heads.find(
    (heading) => heading.line > statusHeading.line && heading.level <= statusHeading.level,
  );
  const sectionEnd = nextHeading?.line ?? lines.length;
  for (let i = statusHeading.line + 1; i < sectionEnd; i++) {
    if (lines[i].trim() === "") continue;
    return { index: i, value: lines[i].trim() };
  }
  throw new Error(`${adrPath}: Status value is missing before the next heading`);
}

function validateSummary(summary) {
  if (!validSummary(summary)) usage("--summary must be one line and at most 240 characters");
}

/**
 * The category an ADR file belongs to: its folder under the ADR directory. An ADR
 * registers by existing there, so no index record is looked up.
 */
function categoryOf(adrDir, adrFile, adrPath) {
  const folder = path.relative(adrDir, path.dirname(adrFile));
  if (!folder || folder.startsWith("..") || path.isAbsolute(folder))
    throw new Error(
      `${adrPath}: not an ADR of a category folder under ${path.relative(process.cwd(), adrDir) || "."}`,
    );
  return folder.split(path.sep).join("/");
}

/** The records a legacy index still lists for `adrPath` (empty once migrated). */
function legacyRecords(mapping, adrPath) {
  return Object.values(mapping.categories || {}).flatMap((entry) =>
    (Array.isArray(entry?.adrs) ? entry.adrs : []).filter((record) => record?.path === adrPath),
  );
}

function writeBothOrRollback(files) {
  const temps = files.map(({ target, content }) => ({
    target,
    original: readFileSync(target, "utf8"),
    temp: `${target}.adr-status-${process.pid}.tmp`,
    content,
  }));

  try {
    for (const file of temps) writeFileSync(file.temp, file.content);
    for (const file of temps) renameSync(file.temp, file.target);
  } catch (error) {
    for (const file of temps) {
      rmSync(file.temp, { force: true });
      writeFileSync(file.target, file.original);
    }
    throw error;
  }
}

// The local calendar date, the date a transition records.
const today = () => new Date().toLocaleDateString("sv-SE");

/** Refuse promotion while the gate /adr-impl runs before implementing would still stop. */
function prerequisiteRefusal(root, mapping, category, adrPath) {
  const inside = (file) => path.join(root, ...file.split("/"));
  const gate = prerequisiteGate(mapping, [category], {
    adrExists: (file) => {
      try {
        return statSync(inside(file)).isFile();
      } catch {
        return false;
      }
    },
    statusOf: (file) => {
      try {
        return bodyStatus(readFileSync(inside(file), "utf8")).value;
      } catch {
        return null;
      }
    },
  });
  if (gate.state !== "blocked" && gate.state !== "repair") return null;
  const lines = prerequisiteGateLines(gate).filter(
    (line) => !line.startsWith("Implementation order"),
  );
  const scheduling = gate.backlog.length
    ? `Ask the user to schedule the Backlog prerequisites (${gate.backlog.join(", ")}) first; then implement`
    : "Implement";
  const next =
    gate.state === "blocked"
      ? `${scheduling} and promote the prerequisites first, in this order: ${gate.toImplement.join(" → ")}.`
      : "Repair the ADR index before promoting.";
  return `${adrPath}: refusing Accepted because the implementation prerequisites of \`${category}\` are not complete:\n${lines
    .map((line) => `  - ${line}`)
    .join("\n")}\n${next} Nothing was written.`;
}

// An Accepted Status line in the file's history, including the malformed forms the
// structure lint reports but a commit can still hold: a bare `Accepted`, a date
// without parentheses, or a date followed by extra text. A prose line that merely
// starts with the word, such as "Accepted alternatives", is not a Status line.
const ACCEPTED_LINE = /^[+-]\s*Accepted(?:\s*|\s*\(?\d{4}-\d{2}-\d{2}\b.*)$/;

/** The nearest version-control marker at or above `dir` (or `GIT_DIR`), or null. */
function versionControlMarker(dir) {
  if (process.env.GIT_DIR) return "GIT_DIR";
  for (let at = path.resolve(dir); ; at = path.dirname(at)) {
    for (const name of [".git", ".hg", ".svn"])
      if (existsSync(path.join(at, name))) return path.join(at, name);
    if (path.dirname(at) === at) return null;
  }
}

/**
 * Why a Proposed ADR may not be deferred to Backlog on its recorded history, or null.
 *
 * An ADR that was ever Accepted has code that followed it, and a Proposed one that
 * was Accepted before is awaiting reimplementation: moving either out of the
 * development targets would leave that code undocumented. The committed history of
 * the ADR file records those Accepted states. A project outside git has no such
 * history to consult; a shallow clone hides part of it, so the deferral waits for the
 * full history instead of guessing. Only a project with no version-control marker
 * at all skips the check: a repository git cannot open, or a git that cannot run,
 * is history that could not be read. Whether uncommitted code already implements
 * the contract is the workflow's judgment, not this check.
 */
function deferralRefusal(root, adrPath) {
  const git = (args) =>
    spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const unreadable = (why) =>
    `${adrPath}: refusing Backlog because its version-control history could not be read (${why}); repair the repository and retry. Nothing was written.`;
  const inside = git(["rev-parse", "--is-inside-work-tree"]);
  if (inside.error || inside.status !== 0 || inside.stdout.trim() !== "true") {
    const marker = versionControlMarker(root);
    if (!marker) return null;
    const why = inside.error?.message ?? (inside.stderr.trim() || "not a git work tree");
    return unreadable(`${marker} is present but ${why}`);
  }
  if (git(["rev-parse", "--is-shallow-repository"]).stdout.trim() === "true")
    return `${adrPath}: refusing Backlog because this clone is shallow and cannot show whether the ADR was ever Accepted; fetch the full history (git fetch --unshallow) and retry. Nothing was written.`;
  // A repository without a commit yet has no history in which the ADR was Accepted.
  if (git(["rev-parse", "--verify", "-q", "HEAD"]).status !== 0) return null;
  // A staged rename has no commit under the new path yet, so read the old path too.
  const staged = git(["diff", "--cached", "-M", "-z", "--name-status", "HEAD"]);
  if (staged.status !== 0) return unreadable(staged.stderr.trim());
  const fields = staged.stdout.split("\0");
  const paths = [adrPath];
  for (let i = 0; i < fields.length; i++)
    if (fields[i].startsWith("R") && fields[i + 2] === adrPath) paths.push(fields[i + 1]);
  // Merges are diffed against their first parent, so an Accepted line a merge
  // resolution recorded shows as an addition in that merge.
  let commit = null;
  let recorded = null;
  let removed = null;
  for (const file of paths) {
    const log = git([
      "log",
      "--follow",
      "-p",
      "--diff-merges=first-parent",
      "--format=commit %h",
      "--",
      file,
    ]);
    if (log.status !== 0) return unreadable(log.stderr.trim());
    // Cite the commit that recorded Accepted; a later commit that only removed the
    // line also proves the state, so it is the fallback when the recording is unseen.
    for (const line of log.stdout.split("\n")) {
      if (line.startsWith("commit ")) commit = line.slice(7);
      else if (ACCEPTED_LINE.test(line)) {
        if (line.startsWith("+")) recorded ??= commit;
        else removed ??= commit;
      }
    }
  }
  const evidence = recorded ?? removed;
  if (evidence)
    return `${adrPath}: refusing Backlog because this ADR was Accepted before (commit ${evidence}); its implementation exists or awaits reimplementation, so it stays a development target. Finish it with /adr-impl, or deprecate or supersede it if the decision is dropped. Nothing was written.`;
  return null;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const { adrArg, summary, root, indexFile } = args;
  // A bare Accepted or Deprecated records today's date instead of one typed by hand.
  const status = /^(Accepted|Deprecated)$/.test(args.status)
    ? `${args.status} (${today()})`
    : args.status;
  if (!classifyStatus(status).ok) {
    usage(`invalid ADR status: ${status}`);
  }
  const dateError = statusDateError(status, today());
  if (dateError) usage(`invalid ADR status date: ${dateError}`);
  if (summary !== undefined) validateSummary(summary);

  const adrPath = normalizeAdrPath(root, adrArg);
  const adrFile = path.join(root, ...adrPath.split("/"));
  const mappingFile = path.resolve(root, indexFile);
  if (!existsSync(adrFile)) throw new Error(`ADR file does not exist: ${adrPath}`);
  if (!isAdrFile(path.basename(adrFile)))
    throw new Error(`${adrPath}: not an ADR file (NNNN-kebab-title.md)`);
  if (!existsSync(mappingFile)) throw new Error(`mapping file does not exist: ${mappingFile}`);

  const adrSource = readFileSync(adrFile, "utf8");
  const statusLine = findStatusLine(adrSource, adrPath);
  const mappingSource = readFileSync(mappingFile, "utf8");
  const mapping = JSON.parse(mappingSource);
  const adrDir = path.dirname(mappingFile);
  const category = categoryOf(adrDir, adrFile, adrPath);

  const transitionError = statusTransitionError(statusLine.value, status);
  if (transitionError)
    throw new Error(`${adrPath}: refusing transition: ${transitionError}. Nothing was written.`);
  if (statusKind(status) === "Backlog" && statusKind(statusLine.value) === "Proposed") {
    const refusal = deferralRefusal(root, adrPath);
    if (refusal) throw new Error(refusal);
  }
  if (statusKind(status) === "Accepted" && statusKind(statusLine.value) !== "Accepted") {
    const index = withDiskAdrs(mapping, { adrDir, root });
    const refusal = prerequisiteRefusal(root, index, category, adrPath);
    if (refusal) throw new Error(refusal);
  }

  // Only the Status line changes: every other line keeps its own terminator, so a
  // file with mixed line endings still shows a one-line diff. The split matches the
  // heading parser's, so line i is part 2i.
  // The summary is the body's `Summary:` line; the index reads both from the body.
  const parts = adrSource.split(/(\r?\n)/);
  parts[statusLine.index * 2] = status;
  const nextAdr = summary === undefined ? parts.join("") : setBodySummary(parts.join(""), summary);

  // A legacy index that still lists the ADR keeps its record coherent until it is
  // migrated; a derived index has nothing to update.
  const records = legacyRecords(mapping, adrPath);
  for (const record of records) {
    record.status = status;
    if (summary !== undefined) record.summary = summary;
  }
  writeBothOrRollback([
    { target: adrFile, content: nextAdr },
    ...(records.length
      ? [{ target: mappingFile, content: `${JSON.stringify(mapping, null, 2)}\n` }]
      : []),
  ]);

  console.log(
    `Updated ${adrPath} (${category}) from "${statusLine.value}" to "${status}"${
      summary === undefined ? "" : " and refreshed its summary"
    }.`,
  );
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
