// data-docs-lib.mjs — parsing, checking and comparing ADR data documents.
//
// A data document holds requirement values that repeat per item (for example
// the credits each feature consumes) beside the ADR that owns their meaning.
// Its format follows the data: CSV for a flat table, YAML or JSON only for a
// nested structure. The owning ADR links it; the data document never points
// back at an ADR, so the dependency runs from the abstract decision to the
// concrete values only.
//
// Every judgment here reads parsed values: CSV goes through an RFC 4180 state
// machine, YAML through Bun's parser and JSON through JSON.parse. The checks
// never match the raw text against a pattern, so a formatting change that keeps
// the values cannot change a result.
//
// Dependency-free: Node built-ins and Bun's YAML parser only.

import { readFileSync } from "node:fs";
import path from "node:path";

export const DATA_DOC_EXTENSIONS = [".csv", ".yaml", ".yml", ".json"];

/**
 * Longest field, in code points, that still reads as a value. Anything longer
 * is usually prose — a rule, exception or rationale that belongs in the owning
 * ADR. A tuning value: the warning only asks a reviewer to look.
 */
export const LONG_FIELD_CODE_POINTS = 160;

/** The data format a file name selects, or null when it is not a data document. */
export function dataDocFormat(name) {
  const ext = path.extname(name).toLowerCase();
  if (ext === ".csv") return "csv";
  if (ext === ".yaml" || ext === ".yml") return "yaml";
  if (ext === ".json") return "json";
  return null;
}

/**
 * Parse CSV text (RFC 4180: comma separator, double-quote quoting, "" escape,
 * CRLF or LF records). A leading byte-order mark and one trailing line break
 * are accepted. Returns `{ rows }` or `{ error: { line, message } }`, where a
 * row is an array of field strings and `line` is 1-based.
 */
export function parseCsv(text) {
  const source = text.startsWith("﻿") ? text.slice(1) : text;
  const rows = [];
  const lines = [];
  let row = [];
  let field = "";
  let quoted = false; // inside a quoted field
  let wasQuoted = false; // the current field was quoted and has closed
  let line = 1;
  let rowLine = 1;
  const endField = () => {
    row.push(field);
    field = "";
    wasQuoted = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    lines.push(rowLine);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          wasQuoted = true;
        }
      } else {
        if (ch === "\n") line++;
        field += ch;
      }
      continue;
    }
    if (ch === ",") {
      endField();
    } else if (ch === "\r" && source[i + 1] === "\n") {
      // handled with the following LF
    } else if (ch === "\n") {
      endRow();
      line++;
      rowLine = line;
    } else if (ch === '"') {
      if (field !== "" || wasQuoted)
        return { error: { line, message: "a quote appears inside an unquoted field" } };
      quoted = true;
    } else {
      if (wasQuoted)
        return { error: { line, message: "text follows the closing quote of a field" } };
      field += ch;
    }
  }
  if (quoted) return { error: { line, message: "a quoted field is not closed" } };
  if (field !== "" || wasQuoted || row.length) endRow();
  return { rows, lines };
}

/**
 * Read and parse one data document. Returns `{ format, value }` — for CSV the
 * value is `{ header, rows, lines }` — or `{ format, error: { line?, message } }`.
 */
export function loadDataDoc(file, text = readFileSync(file, "utf8")) {
  const format = dataDocFormat(file);
  if (format === "csv") {
    const parsed = parseCsv(text);
    if (parsed.error) return { format, text, error: parsed.error };
    const [header = [], ...rows] = parsed.rows;
    return { format, text, value: { header, rows, lines: parsed.lines.slice(1) } };
  }
  try {
    const value = format === "yaml" ? Bun.YAML.parse(text) : JSON.parse(text);
    return { format, text, value };
  } catch (error) {
    return { format, text, error: { message: error.message } };
  }
}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isScalar = (v) => v === null || ["string", "number", "boolean"].includes(typeof v);

/** Whether a parsed YAML/JSON value is a flat table that CSV would hold. */
export function isFlatTable(value) {
  const records = Array.isArray(value) ? value : isPlainObject(value) ? Object.values(value) : null;
  if (!records?.length || !records.every(isPlainObject)) return false;
  const keys = Object.keys(records[0]).join("\u0000");
  return records.every(
    (r) => Object.values(r).every(isScalar) && Object.keys(r).join("\u0000") === keys,
  );
}

/** Every string a parsed YAML/JSON value holds, keys included, with its path. */
function* treeStrings(value, at = "") {
  if (typeof value === "string") yield { at: at || "/", text: value };
  else if (Array.isArray(value))
    for (const [i, item] of value.entries()) yield* treeStrings(item, `${at}/${i}`);
  else if (isPlainObject(value))
    for (const [key, item] of Object.entries(value)) {
      yield { at: `${at}/${key}`, text: key };
      yield* treeStrings(item, `${at}/${key}`);
    }
}

const WORD_BREAKS = new Set([" ", "\t", "\n", "\r", "(", ")", "[", "]", "<", ">", '"', "'", "`"]);

/** Split text at whitespace and link punctuation into word tokens. */
function words(text) {
  const out = [];
  let current = "";
  for (const ch of text) {
    if (WORD_BREAKS.has(ch)) {
      if (current) out.push(current);
      current = "";
    } else current += ch;
  }
  if (current) out.push(current);
  return out;
}

const isDigit = (ch) => ch >= "0" && ch <= "9";
const startsWithFourDigits = (s) => s.length >= 4 && [...s.slice(0, 4)].every(isDigit);

/**
 * Whether a field points at an ADR or another Markdown document: a `.md`
 * target, or a four-digit ADR number written after the word ADR (with a space,
 * hyphen or underscore, optionally behind a category path).
 * Data documents hold values only; the owning ADR points at them.
 */
export function upwardReference(text) {
  const tokens = words(text);
  for (const [i, raw] of tokens.entries()) {
    const token = raw.split("#")[0].split("?")[0];
    let end = token.length;
    while (end && ".,;:!".includes(token[end - 1])) end--;
    if (token.slice(0, end).toLowerCase().endsWith(".md")) return raw;
    const upper = raw.toUpperCase();
    if (upper.startsWith("ADR-") || upper.startsWith("ADR_")) {
      if (startsWithFourDigits(raw.slice(4))) return raw;
    }
    if (upper === "ADR" && tokens[i + 1]) {
      const next = tokens[i + 1];
      const last = next.split("/").at(-1);
      if (startsWithFourDigits(next) || (next.includes("/") && startsWithFourDigits(last)))
        return `${raw} ${next}`;
    }
  }
  return null;
}

/**
 * YAML comment lines, found by a small lexer: a `#` that starts a line or
 * follows whitespace outside a quoted scalar and outside a block scalar.
 * Returns 1-based line numbers.
 */
export function yamlCommentLines(text) {
  const out = [];
  let block = null; // indentation of the key that opened a block scalar
  for (const [index, raw] of text.split("\n").entries()) {
    const lineText = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const indent = lineText.length - lineText.trimStart().length;
    if (block !== null) {
      if (lineText.trim() === "" || indent > block) continue;
      block = null;
    }
    let quote = null;
    let previous = ""; // previous significant character on this line
    let comment = -1;
    for (let i = 0; i < lineText.length; i++) {
      const ch = lineText[i];
      if (quote) {
        if (quote === '"' && ch === "\\") i++;
        else if (ch === quote) {
          if (quote === "'" && lineText[i + 1] === "'") i++;
          else quote = null;
        }
        continue;
      }
      if (ch === "#" && (i === 0 || lineText[i - 1] === " " || lineText[i - 1] === "\t")) {
        comment = i;
        break;
      }
      if ((ch === '"' || ch === "'") && ["", ":", "-", "[", "{", ","].includes(previous))
        quote = ch;
      if (ch !== " " && ch !== "\t") previous = ch;
    }
    if (comment >= 0) out.push(index + 1);
    const content = (comment >= 0 ? lineText.slice(0, comment) : lineText).trimEnd();
    const lastWord = content.split(" ").at(-1) ?? "";
    if (lastWord && (lastWord[0] === "|" || lastWord[0] === ">")) {
      const indicators = lastWord.slice(1);
      if ([...indicators].every((c) => c === "-" || c === "+" || isDigit(c))) block = indent;
    }
  }
  return out;
}

const codePoints = (s) => [...s].length;

/** Issues for one field: prose that would replace the ADR, or a pointer back up. */
function fieldIssues(text, where) {
  const issues = [];
  const reference = upwardReference(text);
  if (reference)
    issues.push({
      level: "error",
      code: "data-doc-upward-reference",
      where,
      msg: `a field refers to a document (${reference}); a data document holds values only — the owning ADR links the data, never the reverse`,
    });
  if (text.includes("\n") || codePoints(text) > LONG_FIELD_CODE_POINTS)
    issues.push({
      level: "warn",
      code: "data-doc-long-field",
      where,
      msg: `a ${text.includes("\n") ? "multi-line" : `${codePoints(text)}-character`} field reads as prose; keep rules, conditions and rationale in the owning ADR and only values here`,
    });
  return issues;
}

/**
 * Check one loaded data document. Returns `[{ level, code, where, msg }]`,
 * where `where` is `<rel>` or `<rel>:<line>` / `<rel>#<path>`.
 */
export function checkDataDoc(doc, rel) {
  if (doc.error)
    return [
      {
        level: "error",
        code: "data-doc-parse",
        where: doc.error.line ? `${rel}:${doc.error.line}` : rel,
        msg: `cannot parse the ${doc.format.toUpperCase()} data document: ${doc.error.message}`,
      },
    ];
  const issues = [];
  if (doc.format === "csv") {
    const { header, rows, lines } = doc.value;
    if (!header.length || !rows.length)
      issues.push({
        level: "error",
        code: "data-doc-shape",
        where: rel,
        msg: "a CSV data document needs a header row and at least one value row",
      });
    const seen = new Set();
    for (const [i, name] of header.entries()) {
      if (name.trim() === "")
        issues.push({
          level: "error",
          code: "data-doc-shape",
          where: `${rel}:1`,
          msg: `header column ${i + 1} has no name`,
        });
      else if (seen.has(name))
        issues.push({
          level: "error",
          code: "data-doc-shape",
          where: `${rel}:1`,
          msg: `header column "${name}" appears twice`,
        });
      seen.add(name);
      issues.push(...fieldIssues(name, `${rel}:1`));
    }
    const keys = new Map();
    for (const [i, row] of rows.entries()) {
      const where = `${rel}:${lines[i]}`;
      if (row.length !== header.length) {
        issues.push({
          level: "error",
          code: "data-doc-shape",
          where,
          msg: `row has ${row.length} field(s) but the header has ${header.length}`,
        });
        continue;
      }
      for (const [c, cell] of row.entries()) {
        if (cell.trim() === "")
          issues.push({
            level: "error",
            code: "data-doc-empty-cell",
            where,
            msg: `"${header[c]}" is empty; every value, unit and basis is written out`,
          });
        issues.push(...fieldIssues(cell, where));
      }
      const key = row[0];
      if (key.trim() !== "" && keys.has(key))
        issues.push({
          level: "error",
          code: "data-doc-duplicate-key",
          where,
          msg: `key "${key}" in the first column repeats line ${keys.get(key)}`,
        });
      else keys.set(key, lines[i]);
    }
    return issues;
  }
  if (isFlatTable(doc.value))
    issues.push({
      level: "warn",
      code: "data-doc-prefer-csv",
      where: rel,
      msg: `this ${doc.format.toUpperCase()} data is a flat table; a flat table is stored as CSV, and YAML or JSON only holds nested data`,
    });
  if (doc.format === "yaml")
    for (const line of yamlCommentLines(doc.text))
      issues.push({
        level: "warn",
        code: "data-doc-comment",
        where: `${rel}:${line}`,
        msg: "a comment in a data document carries prose; keep rules, conditions and rationale in the owning ADR",
      });
  for (const { at, text } of treeStrings(doc.value))
    issues.push(...fieldIssues(text, `${rel}#${at}`));
  return issues;
}

// ── comparison ─────────────────────────────────────────────────────────────

/**
 * The canonical text of a scalar for comparison: numbers, including strings
 * that are JSON number literals ("10", "1e3"), compare by numeric value;
 * booleans and null by their JSON spelling; other strings exactly.
 */
export function canonicalScalar(value) {
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (typeof value === "boolean" || value === null) return JSON.stringify(value);
  if (typeof value === "string") {
    if (value !== "" && value.trim() === value) {
      try {
        const parsed = JSON.parse(value);
        if (typeof parsed === "number" && Number.isFinite(parsed)) return String(parsed);
      } catch {
        // not a number literal
      }
    }
    return JSON.stringify(value);
  }
  return undefined; // not a scalar
}

/** CSV rows as `[{ column: value }]` in file order. */
export function csvRecords({ header, rows }) {
  return rows.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i]])));
}

/**
 * Normalize actual table values to `Map<key, record>`. Accepts an array of
 * records carrying the key field, or an object keyed by the key whose values
 * are records.
 */
function actualTable(actual, key) {
  const table = new Map();
  if (Array.isArray(actual)) {
    for (const record of actual) {
      if (!isPlainObject(record) || !(key in record))
        throw new Error(`every actual record must be an object with a "${key}" field`);
      table.set(canonicalScalar(record[key]), record);
    }
    return table;
  }
  if (isPlainObject(actual)) {
    for (const [k, record] of Object.entries(actual)) {
      if (!isPlainObject(record)) throw new Error(`actual value for "${k}" must be an object`);
      table.set(canonicalScalar(k), { [key]: k, ...record });
    }
    return table;
  }
  throw new Error("actual values must be an array of records or an object of records");
}

/**
 * Compare expected table records with actual values by key. Columns the
 * actual values never provide are reported, not compared.
 */
export function compareTable(expectedRecords, actual, { key, columns } = {}) {
  const header = expectedRecords.length ? Object.keys(expectedRecords[0]) : [];
  const keyColumn = key ?? header[0];
  if (!header.includes(keyColumn)) throw new Error(`key column "${keyColumn}" is not in the data`);
  const wanted = (columns ?? header).filter((c) => c !== keyColumn);
  for (const c of wanted)
    if (!header.includes(c)) throw new Error(`column "${c}" is not in the data`);
  const actualRows = actualTable(actual, keyColumn);
  const provided = wanted.filter((c) => [...actualRows.values()].some((r) => c in r));
  const notProvided = wanted.filter((c) => !provided.includes(c));
  const mismatches = [];
  const missing = [];
  const expectedKeys = new Set();
  for (const record of expectedRecords) {
    const k = canonicalScalar(record[keyColumn]);
    expectedKeys.add(k);
    const row = actualRows.get(k);
    if (!row) {
      missing.push(record[keyColumn]);
      continue;
    }
    for (const c of provided) {
      if (!(c in row)) {
        mismatches.push({
          key: record[keyColumn],
          column: c,
          expected: record[c],
          actual: null,
          absent: true,
        });
        continue;
      }
      if (canonicalScalar(record[c]) !== canonicalScalar(row[c]))
        mismatches.push({ key: record[keyColumn], column: c, expected: record[c], actual: row[c] });
    }
  }
  const extra = [...actualRows.entries()]
    .filter(([k]) => !expectedKeys.has(k))
    .map(([, r]) => r[keyColumn]);
  const ok = !mismatches.length && !missing.length && !extra.length && provided.length > 0;
  return {
    ok,
    mode: "table",
    key: keyColumn,
    compared: { rows: expectedRecords.length, columns: provided },
    notProvided,
    mismatches,
    missing,
    extra,
    ...(provided.length ? {} : { reason: "no data column was provided by the actual values" }),
  };
}

/** Compare two parsed trees; arrays by index, objects by key, scalars canonically. */
export function compareTree(expected, actual) {
  const differences = [];
  const walk = (e, a, at) => {
    const ce = canonicalScalar(e);
    const ca = canonicalScalar(a);
    if (ce !== undefined || ca !== undefined) {
      if (ce !== ca) differences.push({ path: at || "/", kind: "value", expected: e, actual: a });
      return;
    }
    if (Array.isArray(e) !== Array.isArray(a)) {
      differences.push({ path: at || "/", kind: "shape", expected: e, actual: a });
      return;
    }
    if (Array.isArray(e)) {
      for (let i = 0; i < Math.max(e.length, a.length); i++) {
        if (i >= a.length)
          differences.push({ path: `${at}/${i}`, kind: "missing", expected: e[i] });
        else if (i >= e.length)
          differences.push({ path: `${at}/${i}`, kind: "extra", actual: a[i] });
        else walk(e[i], a[i], `${at}/${i}`);
      }
      return;
    }
    for (const k of Object.keys(e))
      if (!(k in a)) differences.push({ path: `${at}/${k}`, kind: "missing", expected: e[k] });
      else walk(e[k], a[k], `${at}/${k}`);
    for (const k of Object.keys(a))
      if (!(k in e)) differences.push({ path: `${at}/${k}`, kind: "extra", actual: a[k] });
  };
  walk(expected, actual, "");
  return { ok: !differences.length, mode: "tree", differences };
}
