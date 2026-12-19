#!/usr/bin/env bun
// adr-prerequisites.mjs — the implementation prerequisite gate of /adr-impl step 2
// (skills/adr-impl/references/dependencies.md), computed instead of walked by hand.
//
// It walks dependsOn hop by hop from the target categories, reports dangling
// prerequisites with the path that reached them, names the categories of each cycle,
// checks each visited prerequisite's ADR Status, and prints the implementation order,
// deepest prerequisite first. adr-status-transition.mjs refuses an Accepted promotion
// on the same result.
//
// Usage:
//   bun adr-prerequisites.mjs <category>... [--root DIR] [--adr-dir DIR | --index FILE] [--json]
//
// Exit codes: 0 the targets may be implemented (or no index / dependsOn could be checked,
// which the output says), 3 a prerequisite is still Proposed, 4 a prerequisite holds only
// Backlog ADRs, so the user must schedule it before it is implemented (Proposed ones may
// be listed too), 1 the index needs repair (dangling, cycle, status mismatch, or a
// prerequisite with no current ADR), 2 usage.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { bodyStatus, prerequisiteGate, prerequisiteGateLines } from "./adr-lint-lib.mjs";
import { withDiskAdrs } from "./adr-index.mjs";

function usage(message) {
  if (message) console.error(`Error: ${message}`);
  console.error(
    "Usage: bun adr-prerequisites.mjs <category>... [--root DIR] [--adr-dir DIR | --index FILE] [--json]",
  );
  process.exit(2);
}

function parseArgs(argv) {
  const opts = { targets: [], root: process.cwd(), json: false };
  let adrDir;
  let indexFile;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") opts.json = true;
    else if (arg === "--root" || arg === "--adr-dir" || arg === "--index") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) usage(`${arg} requires a value`);
      if (arg === "--root") opts.root = value;
      else if (arg === "--adr-dir") adrDir = value;
      else indexFile = value;
    } else if (arg === "-h" || arg === "--help") usage();
    else if (arg.startsWith("--")) usage(`unknown option: ${arg}`);
    else opts.targets.push(arg);
  }
  if (!opts.targets.length) usage("give at least one target category");
  if (adrDir && indexFile) usage("give --adr-dir or --index, not both");
  opts.root = path.resolve(opts.root);
  // The same index selection as adr-status-transition.mjs and the session hook.
  opts.indexFile = path.resolve(
    opts.root,
    indexFile ??
      (adrDir ? path.join(adrDir, ".mapping.json") : process.env.ALPS_ADR_MAPPING) ??
      "docs/adr/.mapping.json",
  );
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  let mapping = null;
  if (existsSync(opts.indexFile)) {
    try {
      // ADRs register by their files: each category's list is read from disk.
      mapping = withDiskAdrs(JSON.parse(readFileSync(opts.indexFile, "utf8")), {
        adrDir: path.dirname(opts.indexFile),
        root: opts.root,
      });
    } catch (error) {
      console.error(
        `Error: ${path.relative(opts.root, opts.indexFile)} is not valid JSON (${error.message}); repair the ADR index first.`,
      );
      process.exit(1);
    }
  }
  const inside = (file) => path.join(opts.root, ...file.split("/"));
  const gate = prerequisiteGate(mapping, opts.targets, {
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
  if (opts.json) console.log(JSON.stringify(gate, null, 2));
  else {
    const lines = prerequisiteGateLines(gate);
    if (gate.state === "ready" && gate.targets.every((t) => t.declared === "listed"))
      lines.unshift("Every prerequisite is Accepted.");
    if (gate.state === "blocked")
      lines.push(
        gate.backlog.length
          ? `The downstream ADR stays blocked until its prerequisites are Accepted; once the user schedules ${gate.backlog.join(", ")}, implement in this order: ${gate.toImplement.join(" → ")}.`
          : `The downstream ADR stays blocked until its prerequisites are Accepted; implement in this order: ${gate.toImplement.join(" → ")}.`,
      );
    for (const line of lines) console.log(line);
  }
  process.exit(
    gate.state === "blocked" ? (gate.backlog.length ? 4 : 3) : gate.state === "repair" ? 1 : 0,
  );
}

main();
