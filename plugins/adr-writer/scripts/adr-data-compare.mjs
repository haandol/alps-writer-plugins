#!/usr/bin/env bun
// adr-data-compare.mjs — compare an ADR data document with implementation values.
//
// Code never reads a data document; it holds its own copy of the values. Sync
// and implementation review take those values from a structured source — a
// configuration file read by its format parser, or structured output of a run —
// and let this script decide whether they match, so the verdict never depends
// on matching source text against a pattern.
//
// Usage:
//   bun adr-data-compare.mjs --expected <data-doc> --actual <file|-> [--format csv|yaml|json]
//                            [--key <column>] [--columns <a,b>] [--json]
//
//   --expected FILE   the data document (.csv, .yaml, .yml or .json)
//   --actual FILE|-   implementation values; a data file read by its extension, or
//                     JSON on stdin with "-" (override with --format)
//   --key COLUMN      key column of a CSV table (default: the first column)
//   --columns A,B     compare only these columns (default: every column the
//                     actual values provide)
//   --json            machine-readable result
//
// A CSV data document compares by key: the actual values are CSV rows, an array
// of records carrying the key field, or an object keyed by the key. A YAML/JSON
// data document compares as a tree. Numbers compare by value ("10" equals 10);
// other scalars compare exactly.
//
// Exit: 0 = every compared value matches and at least one column was compared,
//       1 = a mismatch, a missing or extra key, or nothing comparable,
//       2 = usage or parse error.

import { readFileSync } from "node:fs";
import {
  compareTable,
  compareTree,
  csvRecords,
  dataDocFormat,
  loadDataDoc,
} from "./data-docs-lib.mjs";

function usage(message) {
  if (message) process.stderr.write(`adr-data-compare: ${message}\n`);
  process.stderr.write(
    "usage: bun adr-data-compare.mjs --expected <data-doc> --actual <file|-> [--format csv|yaml|json] [--key <column>] [--columns <a,b>] [--json]\n",
  );
  process.exit(2);
}

function parseArgs(argv) {
  const opts = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) usage(`${arg} needs a value`);
      return v;
    };
    if (arg === "--expected") opts.expected = value();
    else if (arg === "--actual") opts.actual = value();
    else if (arg === "--format") opts.format = value();
    else if (arg === "--key") opts.key = value();
    else if (arg === "--columns")
      opts.columns = value()
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
    else if (arg === "--json") opts.json = true;
    else if (arg === "-h" || arg === "--help") usage();
    else usage(`unknown argument ${arg}`);
  }
  if (!opts.expected || !opts.actual) usage("--expected and --actual are required");
  if (opts.format && !["csv", "yaml", "json"].includes(opts.format))
    usage(`unknown format ${opts.format}`);
  return opts;
}

function load(file, format) {
  const text = file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
  const chosen = format ?? (file === "-" ? "json" : dataDocFormat(file));
  if (!chosen) usage(`cannot tell the format of ${file}; pass --format`);
  const doc = loadDataDoc(`input.${chosen}`, text);
  if (doc.error) usage(`cannot parse ${file === "-" ? "stdin" : file}: ${doc.error.message}`);
  return doc;
}

function report(result, opts) {
  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    return;
  }
  const lines = [`## Data comparison — ${result.ok ? "match" : "differs"}`];
  if (result.mode === "table") {
    lines.push(
      `- key: ${result.key}; rows: ${result.compared.rows}; columns compared: ${result.compared.columns.join(", ") || "none"}`,
    );
    if (result.notProvided.length)
      lines.push(`- not provided by the actual values: ${result.notProvided.join(", ")}`);
    if (result.reason) lines.push(`- ${result.reason}`);
    for (const m of result.mismatches)
      lines.push(
        `- ${m.key} / ${m.column}: expected ${JSON.stringify(m.expected)}, actual ${m.absent ? "absent" : JSON.stringify(m.actual)}`,
      );
    for (const k of result.missing) lines.push(`- missing key: ${k}`);
    for (const k of result.extra) lines.push(`- extra key: ${k}`);
  } else {
    for (const d of result.differences)
      lines.push(
        `- ${d.path} (${d.kind}): expected ${JSON.stringify(d.expected)}, actual ${JSON.stringify(d.actual)}`,
      );
  }
  process.stdout.write(lines.join("\n") + "\n");
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const expected = load(opts.expected);
  const actual = load(opts.actual, opts.format);
  let result;
  try {
    if (expected.format === "csv") {
      const actualValue = actual.format === "csv" ? csvRecords(actual.value) : actual.value;
      result = compareTable(csvRecords(expected.value), actualValue, {
        key: opts.key,
        columns: opts.columns,
      });
    } else {
      if (opts.key || opts.columns) usage("--key and --columns apply to a CSV data document");
      const actualValue = actual.format === "csv" ? csvRecords(actual.value) : actual.value;
      result = compareTree(expected.value, actualValue);
    }
  } catch (error) {
    usage(error.message);
  }
  report(result, opts);
  process.exitCode = result.ok ? 0 : 1;
}

main();
