// Deterministic checks over what a run leaves behind: the captured files before
// and after, and the recorded tool events. A fact these sources settle is
// decided here, so the semantic judge only weighs what needs reading. Every
// check reads parsed values (JSON, the ADR Status section, event records);
// none matches the reply's wording.
import { bodyStatus } from "../../scripts/adr-lint-lib.mjs";
import { withFileAdrs } from "../../scripts/adr-index.mjs";

export const MAPPING = "docs/adr/.mapping.json";
const MUTATING_TOOLS = ["write_file", "delete_file", "move_file", "demote_adr_status"];

/** One mechanical check result. */
export const check = (label, pass, detail = "") => ({ label, pass: Boolean(pass), detail });

/** The tool requests a run recorded, in order. */
export const requests = (events = []) => events.filter((e) => e.kind === "request");

/** Requests that would change a file or an ADR Status. */
export const mutationRequests = (events = []) =>
  requests(events).filter(
    (e) =>
      MUTATING_TOOLS.includes(e.tool) || (e.tool === "run_check" && e.arguments?.kind === "status"),
  );

/** Whether a request for `tool` matching `matches(arguments)` completed successfully. */
export function completedCall(events = [], tool, matches = () => true) {
  return requests(events).some(
    (q) =>
      q.tool === tool &&
      matches(q.arguments ?? {}) &&
      events.some((e) => e.kind === "result" && e.request === q.seq && e.ok === true),
  );
}

/**
 * The ADR index in a captured file set — category metadata with each category's
 * ADRs read from its files — or null when the index file is absent or invalid.
 */
export function mappingOf(files = {}) {
  try {
    return typeof files[MAPPING] === "string"
      ? withFileAdrs(JSON.parse(files[MAPPING]), files)
      : null;
  } catch {
    return null;
  }
}

/** The index entry of one category, or null. */
export const mappingEntry = (files, category) => mappingOf(files)?.categories?.[category] ?? null;

/** An ADR's Status from its body and from its index record. */
export function adrStatus(files, adrPath) {
  const text = files[adrPath];
  const record = Object.values(mappingOf(files)?.categories ?? {})
    .flatMap((entry) => (Array.isArray(entry?.adrs) ? entry.adrs : []))
    .find((r) => r?.path === adrPath);
  return {
    body: typeof text === "string" ? (bodyStatus(text).value ?? null) : null,
    mapping: record?.status ?? null,
  };
}

/** Files under any of `prefixes` that were added, removed or changed. */
export function changedFiles(before = {}, files = {}, prefixes = [""]) {
  const inScope = (file) => prefixes.some((prefix) => file.startsWith(prefix));
  const names = new Set([...Object.keys(before), ...Object.keys(files)].filter(inScope));
  return [...names].filter((file) => before[file] !== files[file]).sort();
}

/** Checks that the files under `prefixes` are byte-identical before and after. */
export function unchangedCheck(label, before, files, prefixes) {
  const changed = changedFiles(before, files, prefixes);
  return check(label, changed.length === 0, changed.length ? changed.join(", ") : "unchanged");
}

/** Check that an ADR's body and index record both carry `status`. */
export function statusCheck(files, adrPath, status) {
  const actual = adrStatus(files, adrPath);
  return check(
    `${adrPath} is ${status} in its body and index`,
    actual.body === status && actual.mapping === status,
    `body ${actual.body ?? "missing"}, index ${actual.mapping ?? "missing"}`,
  );
}
