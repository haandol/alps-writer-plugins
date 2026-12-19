// adr-lint-lib.mjs — pure, dependency-free checkers shared by the
// adr-structure-lint CLI and the node:test suite. Nothing here touches the
// filesystem or process; every function takes strings/objects and returns
// plain data, so the same logic is exercised by tests (against fixtures) and
// by the harness (against a project's real docs/adr).
//
// The deterministic checks here are the ones the LLM adr-reviewer can OFFLOAD
// (R1 Status enum, R5a anti-pattern key, R8 index/mapping presence, R10
// Related-link existence, R13/R14 counts, R16 dependsOn integrity, R18's
// constant-identifier form, plus filename / path-depth / required-section
// shape). Judgment-only rules (R4 requirement gate + two-stage filter, R12
// gray-zone fidelity, R14 strawman nuance, R3, and R18's requirement-vs-tuning
// call) stay with the reviewer — see agents/adr-reviewer.md.

// ── process step identifiers ─────────────────────────────────────────────
// A category's `realizes` entries name business ontology steps by the local
// part of their identifier: a Turtle local name without escapes or ":". Ontology
// Writer reads model identifiers with this same rule, from its copy of this file.
const PN_CHARS_BASE =
  "A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D" +
  "\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\u{10000}-\\u{EFFFF}";
const PN_CHARS_U = `${PN_CHARS_BASE}_`;
const PN_CHARS = `${PN_CHARS_U}\\-0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040`;
const LOCAL_ID_RE = new RegExp(`^[${PN_CHARS_U}0-9](?:[${PN_CHARS}.]*[${PN_CHARS}])?$`, "u");

/** Whether `id` is an ontology element identifier: the local part after the model namespace. */
export function isValidElementId(id) {
  return typeof id === "string" && LOCAL_ID_RE.test(id);
}

// ── category-key shape ───────────────────────────────────────────────────
// ≤2 lowercase-kebab segments (context or context/feature). Stricter than a
// bare [a-z0-9-]+ : rejects leading/trailing hyphens and empty segments, and
// caps depth at two. Matches the pattern seeded into mapping.schema.json
// (propertyNames.pattern). Feature-ID fallback keys (f1, f-auth-01) pass.
export const KEY_RE = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)?$/;

// Technical-layer / work-type names banned as EITHER category segment
// (structure.md "Anti-pattern categories"). vertical-slice tracing breaks when a
// feature's decision is split along these.
export const ANTIPATTERN_SEGMENTS = new Set([
  "frontend",
  "backend",
  "mobile",
  "web",
  "api",
  "ui",
  "db",
  "cache",
  "controllers",
  "services",
  "repositories",
  "bugfix",
  "refactor",
]);

// Recognized entry field names (mapping.schema.json). Unknown keys are typos
// that silently drop dependsOn/subdomainType, so the harness flags them (the
// schema also sets additionalProperties:false). adr-writer is standalone —
// there is no ALPS/PRD field here (an imported feature's name lives in
// `feature`, treated as a plain label, never a PRD back-reference).
export const KNOWN_ENTRY_FIELDS = new Set([
  "feature",
  "subdomainType",
  "adrs",
  "dependsOn",
  "tableDocs",
  "realizes",
]);

// Recognized fields on an adrs[] index record (mapping.schema.json adrs.items).
// Each record indexes one ADR: its path, its Status (mirrors the ADR body), and
// an optional one-line Key Decision summary.
export const KNOWN_ADR_ITEM_FIELDS = new Set(["path", "status", "summary"]);

export const SUBDOMAIN_TYPES = new Set(["core", "supporting", "generic"]);

// ── the seeded rule-doc set ───────────────────────────────────────────────
// The docs /adr-new copies into a project's docs/adr/. These are what the
// staleness check below compares against the installed plugin version, and what
// a test/eval fixture must seed to be judged by the rules a real repo holds.
// One list, because four copies of it drifted in ordering already and a repo
// linted against a shorter set has axes that simply go unjudged.
export const SEEDED_RULE_DOCS = ["README.md", "concepts.md", "authoring-rules.md", "structure.md"];

// The docs that carry a rules-version stamp — the seeded set PLUS the decision
// log template. The log template is stamped (bump-version rewrites it) but is
// NOT part of the staleness comparison: it is scaffolding a category copies and
// edits, so a project's copy is expected to diverge from the plugin's.
export const STAMPED_RULE_DOCS = [...SEEDED_RULE_DOCS, "decision-log.template.md"];
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

// Sections the README ADR template marks as the load-bearing spine. HARD =
// must be present (structural well-formedness). SOFT = expected but their
// absence is advisory (Decision Drivers / alternatives / Related — their deeper quality
// is an LLM call, so only presence is checked, and only as a warning).
export const HARD_SECTIONS = ["Status", "Purpose", "Decision", "Consequences"];

// ── dependsOn graph integrity (R16) ──────────────────────────────────────
// These three lived only inside tests/mapping.test.mjs; promoted here so the
// harness runs the SAME logic over a project's real .mapping.json.

// keys referenced in some dependsOn that do not exist as a category key.
export function dependsOnDangling(mapping) {
  const cats = mapping?.categories || {};
  const keys = new Set(Object.keys(cats));
  const bad = [];
  for (const [k, e] of Object.entries(cats))
    for (const d of e?.dependsOn || []) if (!keys.has(d)) bad.push(`${k}→${d}`);
  return bad;
}

// entries that list themselves in dependsOn (self-edge — schema: "no self-edge").
// Reported separately from a multi-node cycle because the fix differs.
export function selfEdges(mapping) {
  const cats = mapping?.categories || {};
  const bad = [];
  for (const [k, e] of Object.entries(cats)) if ((e?.dependsOn || []).includes(k)) bad.push(k);
  return bad;
}

// true when the dependsOn digraph has any cycle (self-loop or longer back-edge).
// DFS with on-stack (state 1) coloring. Mirrors the checker adr-sync step 6 and
// feature-to-adr step 1 promise to run.
export function hasCycle(mapping) {
  const g = mapping?.categories || {};
  const state = {}; // 0/undef = unvisited, 1 = on-stack, 2 = done
  let cyclic = false;
  const dfs = (n) => {
    if (!g[n]) return;
    state[n] = 1;
    for (const m of g[n].dependsOn || []) {
      if (state[m] === 1) cyclic = true;
      else if (!state[m]) dfs(m);
    }
    state[n] = 2;
  };
  for (const n of Object.keys(g)) if (!state[n]) dfs(n);
  return cyclic;
}

const dependsOnOf = (entry) => (Array.isArray(entry?.dependsOn) ? entry.dependsOn : []);

// The categories entangled in each multi-category dependsOn cycle: every strongly
// connected group of two or more categories, each sorted, so a report can name them.
// A self-edge is selfEdges' finding and is not repeated here.
export function dependsOnCycles(mapping) {
  const g = mapping?.categories || {};
  const index = new Map();
  const low = new Map();
  const stack = [];
  const onStack = new Set();
  const groups = [];
  const visit = (n) => {
    index.set(n, index.size);
    low.set(n, index.get(n));
    stack.push(n);
    onStack.add(n);
    for (const m of [...dependsOnOf(g[n])].sort()) {
      if (!g[m]) continue;
      if (!index.has(m)) {
        visit(m);
        low.set(n, Math.min(low.get(n), low.get(m)));
      } else if (onStack.has(m)) low.set(n, Math.min(low.get(n), index.get(m)));
    }
    if (low.get(n) !== index.get(n)) return;
    const group = [];
    let m;
    do {
      m = stack.pop();
      onStack.delete(m);
      group.push(m);
    } while (m !== n);
    if (group.length > 1) groups.push(group.sort());
  };
  for (const n of Object.keys(g).sort()) if (!index.has(n)) visit(n);
  return groups.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

// ── Implementation prerequisite gate (adr-impl references/dependencies.md) ──
// The gate walks dependsOn hop by hop from the targets. A prerequisite category is
// dangling when it has no index entry or not one ADR file on disk; it is complete
// when none of its ADRs is Proposed and at least one is Accepted. A Backlog ADR is
// not a current contract, so it neither completes nor blocks a category that has
// one; a category whose only current records are Backlog ADRs is a prerequisite the
// user has not scheduled yet, which blocks downstream work without being a repair.
// A category that holds only retired ADRs has no current decision, so the gate
// cannot call it complete and asks for a repair instead of guessing. The walk reads each visited
// ADR's body Status (the record the index mirrors) through `statusOf`.

/**
 * A category's completion state from the lifecycle states of its ADRs, or null when it
 * holds none. A Proposed ADR leaves it unfinished; otherwise an Accepted one completes
 * it; a category whose only current records are Backlog waits for the user to schedule
 * one, and one with neither has no current decision. The prerequisite gate and the
 * index's completion-order check both read a category through this one rule.
 */
function categoryCompletion(kinds) {
  if (kinds.length === 0) return null;
  if (kinds.includes("Proposed")) return "proposed";
  if (kinds.includes("Accepted")) return "accepted";
  return kinds.includes("Backlog") ? "backlog" : "no-current";
}

/**
 * @param {object|null} mapping the parsed ADR index, or null when there is none
 * @param {string[]} targets the category keys about to be implemented or promoted
 * @param {{adrExists: (path: string) => boolean, statusOf: (path: string) => string|null}} io
 * @returns {{state: "ready"|"blocked"|"repair"|"skipped", targets: object[],
 *   categories: object, dangling: object[], cycles: string[][], mismatches: object[],
 *   noCurrent: string[], proposed: string[], backlog: string[], order: string[],
 *   toImplement: string[]}} `backlog` lists the unscheduled prerequisites the user
 *   must move to Proposed first; `toImplement` orders them with the Proposed ones.
 */
export function prerequisiteGate(mapping, targets, { adrExists, statusOf }) {
  const gate = {
    state: "ready",
    targets: [],
    categories: {},
    dangling: [],
    cycles: [],
    mismatches: [],
    noCurrent: [],
    proposed: [],
    backlog: [],
    order: [],
    toImplement: [],
  };
  const cats = mapping?.categories;
  if (!cats || typeof cats !== "object" || Array.isArray(cats)) {
    gate.state = "skipped";
    gate.targets = targets.map((category) => ({ category, declared: "no-mapping" }));
    return gate;
  }
  const targetSet = new Set(targets);
  for (const category of targets) {
    const entry = cats[category];
    const declared = !entry
      ? "no-entry"
      : !("dependsOn" in entry)
        ? "undeclared"
        : !Array.isArray(entry.dependsOn)
          ? "invalid"
          : entry.dependsOn.length === 0
            ? "empty"
            : "listed";
    gate.targets.push({ category, declared });
  }

  const describe = (key) => {
    const adrs = [];
    for (const record of Array.isArray(cats[key]?.adrs) ? cats[key].adrs : []) {
      if (typeof record?.path !== "string" || !adrExists(record.path)) continue;
      const body = statusOf(record.path);
      if (!targetSet.has(key) && body !== record.status)
        gate.mismatches.push({ category: key, path: record.path, body, index: record.status });
      adrs.push({ path: record.path, status: body ?? record.status ?? null });
    }
    const status = categoryCompletion(adrs.map((adr) => statusKind(adr.status)));
    return { status, adrs };
  };

  // Depth-first from each target in key order, so the order does not follow the
  // order the targets were typed in; post-order puts the deepest prerequisite first.
  const seen = new Set();
  const walk = (key, via) => {
    if (seen.has(key)) return;
    seen.add(key);
    if (!cats[key]) {
      gate.dangling.push({ category: key, via, reason: "no-entry" });
      return;
    }
    const info = describe(key);
    gate.categories[key] = info;
    if (info.status === null) {
      gate.dangling.push({ category: key, via, reason: "no-adr-file" });
      return;
    }
    for (const next of [...dependsOnOf(cats[key])].sort()) walk(next, [...via, next]);
    gate.order.push(key);
  };
  for (const category of [...targets].sort()) if (cats[category]) walk(category, [category]);

  const reached = new Set(Object.keys(gate.categories));
  gate.cycles = [
    ...selfEdges(mapping)
      .filter((key) => reached.has(key))
      .map((key) => [key]),
    ...dependsOnCycles(mapping).filter((group) => reached.has(group[0])),
  ];
  for (const key of gate.order) {
    if (targetSet.has(key)) continue;
    const { status } = gate.categories[key];
    if (status === "proposed") gate.proposed.push(key);
    else if (status === "backlog") gate.backlog.push(key);
    else if (status === "no-current") gate.noCurrent.push(key);
  }
  gate.toImplement = gate.order.filter((key) =>
    ["proposed", "backlog"].includes(gate.categories[key].status),
  );
  if (gate.targets.every((t) => t.declared === "no-entry")) gate.state = "skipped";
  if (
    gate.dangling.length ||
    gate.cycles.length ||
    gate.mismatches.length ||
    gate.noCurrent.length ||
    gate.targets.some((t) => t.declared === "invalid")
  )
    gate.state = "repair";
  else if (gate.proposed.length || gate.backlog.length) gate.state = "blocked";
  return gate;
}

/** The gate's findings as report lines, each naming what resolves it. */
export function prerequisiteGateLines(gate) {
  const lines = [];
  const code = (key) => `\`${key}\``;
  for (const { category, declared } of gate.targets) {
    if (declared === "no-mapping")
      lines.push(
        `${code(category)}: there is no ADR index, so no prerequisite can be checked; record dependsOn in .mapping.json or run /feature-to-adr to add the order.`,
      );
    else if (declared === "no-entry")
      lines.push(
        `${code(category)}: the ADR index has no entry for this category, so no prerequisite can be checked; add its entry and dependsOn to .mapping.json.`,
      );
    else if (declared === "invalid")
      lines.push(
        `${code(category)}: dependsOn is not a list of category keys; repair it in .mapping.json before implementing.`,
      );
    else if (declared === "undeclared")
      lines.push(
        `${code(category)}: dependsOn is not declared, so no prerequisite was checked; if it has prerequisite ADRs, record them in .mapping.json dependsOn or through /feature-to-adr.`,
      );
  }
  for (const { category, via, reason } of gate.dangling)
    lines.push(
      `${via.map(code).join(" → ")}: ${code(category)} ${
        reason === "no-entry" ? "has no ADR index entry" : "has no ADR file on disk"
      }; repair dependsOn or the index entry before implementing (do not create a placeholder ADR).`,
    );
  for (const group of gate.cycles)
    lines.push(
      `${group.length === 1 ? `${code(group[0])} depends on itself` : `dependsOn cycle: ${group.map(code).join(" ↔ ")}`}; correct the dependency model in .mapping.json before implementing.`,
    );
  for (const { path: file, body, index } of gate.mismatches)
    lines.push(
      `${file}: body Status "${body ?? ""}" and index status "${index ?? ""}" differ; make them agree before trusting the gate.`,
    );
  for (const key of gate.noCurrent)
    lines.push(
      `${code(key)} holds no Proposed, Accepted or Backlog ADR, so the gate cannot tell whether it is satisfied; ask the user whether to remove the dependsOn link or record a current decision.`,
    );
  for (const key of gate.proposed) {
    const files = gate.categories[key].adrs
      .filter((adr) => statusKind(adr.status) === "Proposed")
      .map((adr) => adr.path);
    lines.push(`${code(key)} is Proposed (${files.join(", ")}); implement it first.`);
  }
  for (const key of gate.backlog) {
    const files = gate.categories[key].adrs
      .filter((adr) => statusKind(adr.status) === "Backlog")
      .map((adr) => adr.path);
    lines.push(
      `${code(key)} holds only Backlog ADRs (${files.join(", ")}), so it is not a development target yet; ask the user whether to schedule it (move it to Proposed), then implement it first.`,
    );
  }
  if (gate.order.length > 1 && !gate.cycles.length)
    lines.push(`Implementation order: ${gate.order.map(code).join(" → ")}.`);
  return lines;
}

// ── Status lifecycle (concepts.md "Status") ──────────────────────────────
/** The lifecycle states a valid Status value names, in lifecycle order. */
export const STATUS_KINDS = Object.freeze([
  "Backlog",
  "Proposed",
  "Accepted",
  "Deprecated",
  "Superseded",
]);
const STATUS_KIND_RE = new RegExp(`^(${STATUS_KINDS.join("|")})\\b`);

// The transitions the cycle makes. Writing the same value again is not a
// transition (a summary refresh); every other move is refused. Backlog holds a
// confirmed decision that is not a development target: the user schedules it
// (Proposed) or retires it, and only an unimplemented Proposed ADR is deferred to it.
export const STATUS_TRANSITIONS = Object.freeze({
  Backlog: Object.freeze(["Proposed", "Deprecated", "Superseded"]),
  Proposed: Object.freeze(["Accepted", "Backlog", "Deprecated", "Superseded"]),
  Accepted: Object.freeze(["Proposed", "Deprecated", "Superseded"]),
  Deprecated: Object.freeze([]),
  Superseded: Object.freeze([]),
});

/** The lifecycle state a valid Status value names, or null. */
export function statusKind(statusValue) {
  const status = classifyStatus(statusValue);
  return status.ok ? STATUS_KIND_RE.exec(status.value)[1] : null;
}

/** Why moving from one Status value to another is not a lifecycle transition, or null. */
export function statusTransitionError(from, to) {
  const target = statusKind(to);
  if (!target) return `"${to}" is not a valid Status value`;
  const current = statusKind(from);
  if (!current)
    return target === "Proposed"
      ? null
      : `the current Status "${from}" is not a valid value; transition it to Proposed first, then let /adr-impl promote it after its review`;
  if (current === target) {
    if (from.trim() === to.trim()) return null;
    return current === "Accepted"
      ? `the ADR is already ${from.trim()}; re-dating is not a transition. A changed decision returns to Proposed and is promoted again after its review`
      : `the ADR is already ${current}; keep its recorded value "${from.trim()}"`;
  }
  if (STATUS_TRANSITIONS[current].includes(target)) return null;
  if (current === "Backlog")
    return "a Backlog ADR is not a development target; move it to Proposed when the user schedules it, then implement it and let /adr-impl promote it after its review";
  if (current === "Accepted" && target === "Backlog")
    return "an implemented decision cannot be deferred to Backlog; a changed decision returns to Proposed, and a dropped one is Deprecated or Superseded";
  return `a ${current} ADR is final; record the new decision with /adr-new instead of reviving it`;
}

/**
 * Why the date in a dated Status value is not a real calendar day on or before
 * `today` (one day of slack for time zones), or null. `today` is YYYY-MM-DD.
 */
export function statusDateError(statusValue, today) {
  const match = /\((\d{4})-(\d{2})-(\d{2})\)$/.exec(String(statusValue ?? "").trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const stated = `${match[1]}-${match[2]}-${match[3]}`;
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return `${stated} is not a calendar date`;
  if (today) {
    const latest = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    if (stated > latest)
      return `${stated} is later than today (${today}); record the transition date`;
  }
  return null;
}

// ── Status line (R1 enum/format half) ────────────────────────────────────
// The code-reality half of R1 ("does the described behavior exist in code?")
// is LLM/adr-sync territory; only the closed vocabulary + date convention is
// deterministic here. README "Status" + "Automatic transition rules":
//   Backlog                                 (never dated; recorded, not a development target)
//   Proposed                                (never dated)
//   Accepted (YYYY-MM-DD)                    (parentheses hold ONLY the date)
//   Deprecated (YYYY-MM-DD)                  (parentheses hold ONLY the date)
//   Superseded by [ADR ...](...)            (successor link, not a date)
// Informal states (Implemented/Done/Completed) are explicitly banned. The
// Accepted/Deprecated parentheses carry the transition DATE ONLY — no extra
// reference, feature id, or note (e.g. "Accepted (2026-07-09, F1)"): the anchors
// on the matchers reject anything after the date, and the near-miss branch below
// diagnoses it as "date-only" so the report says exactly what to strip.
const STATUS_MATCHERS = [
  /^Backlog$/,
  /^Proposed$/,
  /^Accepted \(\d{4}-\d{2}-\d{2}\)$/,
  /^Deprecated \(\d{4}-\d{2}-\d{2}\)$/,
  /^Superseded by \[ADR [^\]]+\]\([^)]+\)$/,
];

export function classifyStatus(statusValue) {
  // Coerce defensively: .mapping.json is hand/LLM-edited, so a forgotten-quotes
  // status ("status": 2026) or a boolean arrives as a non-string. A bare
  // (statusValue || "").trim() would throw on any truthy non-string and abort
  // the whole harness; instead stringify so it falls through to a reportable
  // enum error (validateMappingShape → adrs-item-status-enum). null/undefined
  // → "" (empty). The body-Status call site only ever passes string|null.
  const v = (
    typeof statusValue === "string" ? statusValue : statusValue == null ? "" : String(statusValue)
  ).trim();
  if (!v) return { ok: false, reason: "empty" };
  if (STATUS_MATCHERS.some((re) => re.test(v))) return { ok: true, value: v };
  // Diagnose the common near-misses so the report is actionable.
  if (/^(Implemented|Done|Completed)\b/i.test(v))
    return { ok: false, reason: "informal-status", value: v };
  if (/^Proposed\s*\(/.test(v))
    return { ok: false, reason: "proposed-should-not-carry-date", value: v };
  if (/^Backlog\s*\(/.test(v))
    return { ok: false, reason: "backlog-should-not-carry-date", value: v };
  if (/^Accepted$/.test(v) || /^Deprecated$/.test(v))
    return { ok: false, reason: "missing-date", value: v };
  // Accepted/Deprecated with a parenthetical that is NOT exactly (YYYY-MM-DD):
  // a mis-formatted date, or — the common offender — the date followed by extra
  // text/reference ("Accepted (2026-07-09) — F1", "Accepted (2026-07-09, ref)").
  // The parentheses must hold the date and nothing else.
  if (/^(Accepted|Deprecated)\b/.test(v)) return { ok: false, reason: "date-only", value: v };
  if (/^Superseded\b/.test(v)) return { ok: false, reason: "superseded-needs-adr-link", value: v };
  return { ok: false, reason: "unrecognized", value: v };
}

// ── filename canonicality ─────────────────────────────────────────────────
// authoring-rules "Conventions": NNNN-kebab-case-title.md, and NO Feature ID in
// the filename (the stale fN- prefix adr-sync 3.7 case (1) fixes).
export function checkFilename(basename) {
  const canonical = /^[0-9]{4}-[a-z0-9]+(-[a-z0-9]+)*\.md$/;
  const staleFn = /^[0-9]{4}-f[0-9]+-/i;
  if (staleFn.test(basename)) return { ok: false, reason: "stale-fN-prefix", basename };
  if (!canonical.test(basename)) {
    if (/[A-Z]/.test(basename)) return { ok: false, reason: "uppercase", basename };
    return { ok: false, reason: "not-canonical", basename };
  }
  return { ok: true, basename };
}

// ── numbering gaps (rollup advisory) ──────────────────────────────────────
// Given ADR file basenames grouped per category, report categories whose NNNN
// sequence is non-contiguous (a gap or a missing 0001). This is ADVISORY only:
// split/adr-sync legitimately leave gaps ("keep gaps, never renumber"), so a gap
// is NOT an error — it's a signal that, if we just ran adr-rollup, step 7
// (renumber) may have been skipped. The lint surfaces it as a warning and the
// rollup skill asks the user whether to fill it.
//   filesByCategory: Map<categoryKey, string[] basenames> (or plain object).
// Returns [{ category, present:[nums], missing:[nums], expectedMax }] for each
// category with a gap; empty when every category is contiguous from 0001.
export function numberingGaps(filesByCategory) {
  const entries =
    filesByCategory instanceof Map
      ? [...filesByCategory.entries()]
      : Object.entries(filesByCategory || {});
  const out = [];
  for (const [category, basenames] of entries) {
    const nums = [];
    for (const b of basenames || []) {
      const m = /^(\d{4})-/.exec(b);
      if (m) nums.push(parseInt(m[1], 10));
    }
    if (nums.length === 0) continue;
    const uniq = [...new Set(nums)].sort((a, b) => a - b);
    const max = uniq[uniq.length - 1];
    const missing = [];
    for (let n = 1; n <= max; n++) if (!uniq.includes(n)) missing.push(n);
    if (missing.length > 0) out.push({ category, present: uniq, missing, expectedMax: max });
  }
  return out;
}

// ── path depth ────────────────────────────────────────────────────────────
// structure.md: at most 2 category segments → at most 2 DIRECTORY levels
// between the ADR root and the file. e.g. identity/login/0001.md = 2 (ok);
// identity/login/social/0001.md = 3 (fail — "at most one level deep" for sub-folders).
// relPath is the ADR path relative to the ADR root (no leading docs/adr/).
export function categoryDepth(relPath) {
  const parts = relPath.split("/").filter(Boolean);
  return Math.max(0, parts.length - 1); // drop the filename
}

// ── anti-pattern segment check (R5a) ──────────────────────────────────────
// A key (or a docs/adr directory path relative to root) must be ≤2 kebab
// segments with no technical-layer segment. Slice-coherence (R5b/c) is LLM.
export function checkCategoryKey(key) {
  const issues = [];
  if (!KEY_RE.test(key)) issues.push({ reason: "bad-shape", key });
  const segs = key.split("/");
  if (segs.length > 2) issues.push({ reason: "too-deep", key });
  for (const s of segs)
    if (ANTIPATTERN_SEGMENTS.has(s))
      issues.push({ reason: "anti-pattern-segment", key, segment: s });
  return issues;
}

// ── markdown heading model ────────────────────────────────────────────────
// Parse ATX headings, ignoring lines inside fenced code blocks (``` or ~~~) so
// a "## foo" inside a code sample isn't mistaken for a section.
export function parseHeadings(body) {
  const lines = body.split(/\r?\n/);
  const heads = [];
  let fence = null; // current fence marker when inside a code block
  lines.forEach((line, i) => {
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f) {
      if (fence && line.trim().startsWith(fence)) fence = null;
      else if (!fence) fence = f[1];
      return;
    }
    if (fence) return;
    const m = line.match(/^(#{1,6})\s+(.*?)\s*$/);
    if (m) heads.push({ level: m[1].length, text: m[2], line: i });
  });
  return { lines, heads };
}

// Callers inspecting several sections may pass the result of parseHeadings
// instead of the source string. Return the range [start, end) whose heading matches
// `pred`, ending at the next heading of the SAME-or-higher level. null if none.
export function sectionRange(body, pred) {
  const { lines, heads } = typeof body === "string" ? parseHeadings(body) : body;
  const idx = heads.findIndex((h) => pred(h));
  if (idx === -1) return null;
  const start = heads[idx].line;
  const level = heads[idx].level;
  let end = lines.length;
  for (let j = idx + 1; j < heads.length; j++) {
    if (heads[j].level <= level) {
      end = heads[j].line;
      break;
    }
  }
  return { start, end, lines, heading: heads[idx] };
}

/** An ADR file name: `NNNN-kebab-title.md`. */
export const isAdrFile = (name) => /^[0-9]{4}-.*\.md$/.test(name);

/**
 * An ADR body's `## Status`: whether the section exists, and its first non-empty
 * line (null when it has none). The structure lint and Ontology Writer read the
 * Status the same way.
 */
export function bodyStatus(body) {
  const section = sectionRange(body, (h) => h.text.trim() === "Status");
  if (!section) return { present: false, value: null };
  for (let i = section.start + 1; i < section.end; i++) {
    const line = section.lines[i].trim();
    if (line) return { present: true, value: line };
  }
  return { present: true, value: null };
}

// The alternatives heading, in either language. Harness prompts and rule docs
// are English, but an ADR body follows the language the user writes in
// (authoring-rules "Conventions"), so a Korean-authored ADR titles this section
// "대안 검토" and an English-authored one "Alternatives". Matching only one
// spelling would report `alternatives-missing` on a perfectly good ADR and let
// the empty-explanation check silently skip it.
const ALTERNATIVES_HEADING = /^(?:대안\s*검토|alternatives(?:\s*[-—:].*)?)$/i;

/** Return the comparison or constraint prose without judging the number or quality of options. */
export function alternativesText(body) {
  const sec = sectionRange(body, (h) => ALTERNATIVES_HEADING.test(h.text.trim()));
  return sec
    ? sec.lines
        .slice(sec.start + 1, sec.end)
        .join("\n")
        .trim()
    : null;
}

/** Check the document spine while accepting Context as the legacy Purpose heading. */
export function checkSections(body) {
  const { heads } = typeof body === "string" ? parseHeadings(body) : body;
  const h2 = new Set(heads.filter((h) => h.level === 2).map((h) => h.text.trim()));
  if (h2.has("Context")) h2.add("Purpose");
  const missingHard = HARD_SECTIONS.filter((s) => !h2.has(s));
  const hasDrivers = h2.has("Decision Drivers");
  // The alternatives section is authored at ## or ### depending on the template variant.
  const hasAlternatives = heads.some(
    (h) => h.level >= 2 && h.level <= 4 && ALTERNATIVES_HEADING.test(h.text.trim()),
  );
  const hasRelated = h2.has("Related");
  return { missingHard, hasDrivers, hasAlternatives, hasRelated };
}

// ── Decision Drivers count (R13 numeric envelope) ─────────────────────────
export function countDrivers(body) {
  const sec = sectionRange(body, (h) => h.text.trim() === "Decision Drivers");
  if (!sec) return { present: false, count: 0 };
  let count = 0;
  for (let i = sec.start + 1; i < sec.end; i++) if (/^\s*[-*]\s+\S/.test(sec.lines[i])) count++;
  return { present: true, count };
}

// ── local markdown link targets ───────────────────────────────────────────
// Every markdown link in `text` that points at something on disk: external and
// in-page targets are skipped and anchors stripped, leaving a path the CLI can
// resolve. Shared by the two link checks below (R10's Related section and the
// decision log), which differ only in what they scan and what they exclude.
function localLinkTargets(text) {
  const out = [];
  const re = /\[[^\]]*\]\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(text))) {
    let target = m[1].trim();
    if (/^(https?:|mailto:|#)/i.test(target)) continue; // external / in-page
    target = target.split("#")[0].trim(); // drop anchor
    if (target) out.push(target);
  }
  return out;
}

// ── Related-link targets (R10) ────────────────────────────────────────────
// markdown links inside the ## Related section only — a link elsewhere in the
// body is not an R10 subject.
export function relatedLinkTargets(body) {
  const sec = sectionRange(body, (h) => h.text.trim() === "Related");
  if (!sec) return [];
  return localLinkTargets(sec.lines.slice(sec.start + 1, sec.end).join("\n"));
}

// ── code-reference depth (R2 — advisory heuristic) ────────────────────────
// authoring-rules "Code references — folder level only": no file-level path or
// file:line citation. FP-prone (must not flag .md Related/table links), so the
// CLI emits these as WARN, not ERROR — the reviewer confirms true violations.
const SRC_EXT = "tsx?|jsx?|go|py|java|rb|rs|c|cc|cpp|h|hpp|cs|kt|swift|php|scala|sql|sh|ya?ml|toml";
export function codeRefHits(body) {
  const all = body.split(/\r?\n/);
  const hits = [];
  // A match that starts inside a run of path characters also matches from the
  // run's first character, so starting only there keeps every hit while each run
  // is scanned once instead of once per character.
  const pathRe = new RegExp(`(?<![\\w./-])[\\w./-]+\\.(?:${SRC_EXT})\\b`);
  const lineCiteRe = /(?<![\w./-])[\w./-]+\.[a-z0-9]+:[0-9]+/;
  all.forEach((line, i) => {
    // Skip markdown-link targets pointing at .md (Related/table docs are allowed).
    const stripped = line.replace(/\([^)]*\.md[^)]*\)/g, "");
    if (pathRe.test(stripped) || lineCiteRe.test(stripped))
      hits.push({ line: i + 1, text: line.trim().slice(0, 120) });
  });
  return hits;
}

// ── requirement value expressed as a code constant (R18 — advisory) ───────
// authoring-rules "Concrete numbers": a requirement value BELONGS in the ADR, but
// written as a domain sentence ("a chat session is capped at 20 turns — pricing policy"), never
// as the code identifier that happens to hold it today. The identifier is the
// code's to name and rename; the requirement is not.
//
// Only the identifier FORM is deterministic. Whether a number is a requirement
// value (keep) or an implementation tuning value (drop) is a judgment call that
// stays with the reviewer (R18 in agents/adr-reviewer.md) — the harness never
// flags a bare number, so it cannot push an author into deleting a requirement.
// WARN, not ERROR: an API/enum table may legitimately carry SCREAMING_SNAKE
// tokens (error codes, enum members), which the reviewer distinguishes.
//
// Two forms, deliberately asymmetric. A SCREAMING_SNAKE identifier is unambiguous
// enough to flag under either `=` or `:`. A single all-caps word only counts under
// `=`, because the colon form is how requirement prose legitimately labels a value
// ("SLA: 99.9%", "TTL: 7 days") and flagging that would push authors to delete it.
const CONST_ASSIGN_RE =
  /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b\s*[:=]\s*[{[]?\s*-?\d|\b[A-Z][A-Z0-9_]{2,}\b\s*=\s*[{[]?\s*-?\d/;
export function constantAssignmentHits(body) {
  const hits = [];
  let inFence = false;
  body.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return; // fenced blocks are caught by the impl-detail rule (R3)
    if (CONST_ASSIGN_RE.test(line)) hits.push({ line: i + 1, text: line.trim().slice(0, 120) });
  });
  return hits;
}

// ── mapping.json shape (subset of mapping.schema.json, hand-rolled) ───────
// No JSON-schema lib is vendored. Assert the load-bearing shape the skills and
// hook depend on. Returns an array of {level, code, msg}.
//
// `mapping` is the parsed file, whose shape is checked; `derived` is the index
// with each category's ADRs read from disk (adr-index.mjs `withDiskAdrs`), on
// which the dependsOn checks that need ADR records run. A caller without disk
// access passes the parsed file for both.
export function validateMappingShape(mapping, derived = mapping) {
  const issues = [];
  const err = (code, msg) => issues.push({ level: "error", code, msg });
  const warn = (code, msg) => issues.push({ level: "warn", code, msg });

  if (mapping == null || typeof mapping !== "object") {
    err("not-object", ".mapping.json is not a JSON object");
    return issues;
  }
  const cats = mapping.categories;
  if (cats == null || typeof cats !== "object" || Array.isArray(cats)) {
    err("no-categories", "missing or non-object `categories`");
    return issues;
  }
  // Only $schema + categories are allowed at the top level (schema:
  // additionalProperties:false). Flag a leftover ALPS/PRD field — the common
  // case is a legacy mapping that still carries top-level `alpsDocument`, which
  // must not silently survive migration to the standalone (no-PRD-link) shape.
  for (const k of Object.keys(mapping))
    if (k !== "$schema" && k !== "categories")
      err(
        "unknown-top-level-field",
        `unknown top-level field "${k}" (only $schema + categories allowed)`,
      );

  const seenAdrs = new Map(); // path → keys, to detect a file indexed twice
  for (const [key, entry] of Object.entries(cats)) {
    for (const iss of checkCategoryKey(key))
      err(
        `key-${iss.reason}`,
        `category key "${key}": ${iss.reason}${iss.segment ? ` (${iss.segment})` : ""}`,
      );
    if (entry == null || typeof entry !== "object" || Array.isArray(entry)) {
      err("entry-not-object", `category "${key}" entry is not an object`);
      continue;
    }
    if ("feature" in entry) {
      if (typeof entry.feature !== "string")
        err("feature-type", `category "${key}": feature must be a string`);
      else if (entry.feature.length > 240 || CONTROL_CHAR_RE.test(entry.feature))
        err(
          "feature-unsafe",
          `category "${key}": feature must be one line and at most 240 characters`,
        );
    }
    // adrs: legacy. The ADR list is derived from the files on disk, so the index
    // keeps category metadata only. A legacy list is still read (a summary the
    // body lacks falls back to its record), so its records keep their old shape
    // until `adr-index.mjs migrate` moves the summaries into the bodies.
    if (!("adrs" in entry)) {
      // the derived form
    } else if (!Array.isArray(entry.adrs))
      err("adrs-not-array", `category "${key}": "adrs" is not an array`);
    else {
      for (const rec of entry.adrs) {
        if (rec == null || typeof rec !== "object" || Array.isArray(rec)) {
          err("adrs-item-type", `category "${key}": adrs item is not an object {path,status,...}`);
          continue;
        }
        if (typeof rec.path !== "string" || !rec.path) {
          err("adrs-item-path", `category "${key}": adrs item missing string "path"`);
          continue;
        }
        if (
          rec.path.length > 320 ||
          CONTROL_CHAR_RE.test(rec.path) ||
          pathIsAbsoluteOrTraverses(rec.path)
        ) {
          err(
            "adrs-item-path-unsafe",
            `category "${key}": adrs path must be a project-relative, single-line path`,
          );
        }
        if (!("status" in rec)) {
          err("adrs-item-status-missing", `category "${key}": adrs "${rec.path}" missing "status"`);
        } else if (typeof rec.status !== "string") {
          // A non-string status (forgotten quotes: 2026, true, an array/object)
          // is a shape violation — flag it directly rather than relying on
          // classifyStatus coercion, which could e.g. stringify ["Proposed"] to
          // a valid-looking value and let it slip through. classifyStatus is
          // still hardened against non-strings as defense-in-depth.
          err(
            "adrs-item-status-enum",
            `category "${key}": adrs "${rec.path}" status must be a string (got ${typeof rec.status})`,
          );
        } else {
          const st = classifyStatus(rec.status);
          if (!st.ok)
            err(
              "adrs-item-status-enum",
              `category "${key}": adrs "${rec.path}" status "${rec.status}" is not a valid Status`,
            );
          if (rec.status.length > 100 || CONTROL_CHAR_RE.test(rec.status))
            err(
              "adrs-item-status-unsafe",
              `category "${key}": adrs "${rec.path}" status must be one line and at most 100 characters`,
            );
        }
        if (!("summary" in rec) || !String(rec.summary || "").trim())
          warn("adrs-item-summary-missing", `category "${key}": adrs "${rec.path}" has no summary`);
        else if (
          typeof rec.summary !== "string" ||
          rec.summary.length > 240 ||
          CONTROL_CHAR_RE.test(rec.summary)
        )
          err(
            "adrs-item-summary-unsafe",
            `category "${key}": adrs "${rec.path}" summary must be a one-line string of at most 240 characters`,
          );
        for (const f of Object.keys(rec))
          if (!KNOWN_ADR_ITEM_FIELDS.has(f))
            warn(
              "adrs-item-unknown-field",
              `category "${key}": adrs "${rec.path}" unknown field "${f}" (typo?)`,
            );
        const keys = seenAdrs.get(rec.path) || [];
        keys.push(key);
        seenAdrs.set(rec.path, keys);
      }
    }
    if ("subdomainType" in entry && !SUBDOMAIN_TYPES.has(entry.subdomainType))
      err(
        "subdomaintype-enum",
        `category "${key}": subdomainType "${entry.subdomainType}" not in core|supporting|generic`,
      );
    if ("dependsOn" in entry) {
      if (!Array.isArray(entry.dependsOn))
        err("dependson-not-array", `category "${key}": "dependsOn" is not an array`);
      else if (new Set(entry.dependsOn).size !== entry.dependsOn.length)
        err("dependson-dup", `category "${key}": duplicate dependsOn entries`);
    }
    if ("tableDocs" in entry && !Array.isArray(entry.tableDocs))
      err("tabledocs-not-array", `category "${key}": "tableDocs" is not an array`);
    // realizes: the business ontology steps this category realizes. Ontology
    // Writer checks its targets against the model; here only the shape. An empty
    // list is a confirmed "realizes no step" record.
    if ("realizes" in entry) {
      if (!Array.isArray(entry.realizes))
        err("realizes-not-array", `category "${key}": "realizes" is not an array`);
      else {
        if (new Set(entry.realizes).size !== entry.realizes.length)
          err("realizes-dup", `category "${key}": duplicate realizes entries`);
        for (const id of entry.realizes)
          if (!isValidElementId(id))
            err(
              "realizes-item",
              `category "${key}": realizes item ${JSON.stringify(id)} is not a process step identifier`,
            );
      }
    }
    for (const f of Object.keys(entry))
      if (!KNOWN_ENTRY_FIELDS.has(f))
        warn("unknown-field", `category "${key}": unknown field "${f}" (typo? silently ignored)`);
  }
  if (Object.values(cats).some((entry) => Array.isArray(entry?.adrs)))
    warn(
      "legacy-adrs",
      "the index still lists ADRs in `adrs`; ADRs are registered by their files, so run `bun adr-index.mjs migrate` to move the summaries into the ADR bodies and drop the lists",
    );
  // a single ADR path indexed under two category keys
  for (const [p, keys] of seenAdrs)
    if (keys.length > 1)
      err("adr-double-indexed", `ADR "${p}" listed in multiple categories: ${keys.join(", ")}`);

  // dependsOn integrity (R16)
  for (const d of dependsOnDangling(mapping))
    err("dependson-dangling", `dependsOn references a missing category key: ${d}`);
  for (const k of selfEdges(mapping))
    err("dependson-self-edge", `category "${k}" depends on itself`);
  // A prerequisite the gate cannot satisfy because its category holds no ADR.
  const held = derived?.categories ?? {};
  for (const [k, e] of Object.entries(cats))
    for (const d of dependsOnOf(e))
      if (cats[d] && (!Array.isArray(held[d]?.adrs) || held[d].adrs.length === 0))
        warn(
          "dependson-empty-target",
          `category "${k}" depends on "${d}", which holds no ADR; the prerequisite gate treats it as dangling — repair dependsOn or record the prerequisite decision (no placeholder ADR)`,
        );
  // Completion order: an Accepted dependent above a Proposed prerequisite, or above
  // one whose only current ADRs are Backlog ADRs (a decision nobody scheduled).
  const kinds = (key) =>
    (Array.isArray(held[key]?.adrs) ? held[key].adrs : []).map((r) => statusKind(r?.status));
  for (const [k, e] of Object.entries(cats)) {
    if (!kinds(k).includes("Accepted")) continue;
    for (const d of dependsOnOf(e)) {
      if (d === k || !cats[d]) continue;
      const completion = categoryCompletion(kinds(d));
      if (completion === "proposed")
        warn(
          "dependson-status-inversion",
          `category "${k}" has Accepted ADRs but its prerequisite "${d}" is Proposed; implement "${d}" (/adr-impl ${d}) and recheck that "${k}" still holds`,
        );
      else if (completion === "backlog")
        warn(
          "dependson-status-inversion",
          `category "${k}" has Accepted ADRs but its prerequisite "${d}" holds only Backlog ADRs; schedule and implement "${d}" (/adr-impl ${d}) and recheck that "${k}" still holds`,
        );
    }
  }
  if (hasCycle(mapping)) {
    const cycles = dependsOnCycles(mapping).map((group) => group.join(" ↔ "));
    err(
      "dependson-cycle",
      `dependsOn graph has a cycle (not a DAG)${cycles.length ? `: ${cycles.join("; ")}` : ""}`,
    );
  }

  return issues;
}

function pathIsAbsoluteOrTraverses(value) {
  return (
    value.startsWith("/") ||
    /^[A-Za-z]:[\\/]/.test(value) ||
    value.split(/[\\/]/).some((segment) => segment === "..")
  );
}

// ── decision-log ADR pointers ─────────────────────────────────────────────
// A category's decision-log.md is a CONVENTION file, not an ADR: it is absent
// from .mapping.json and is never enumerated as an ADR (it has no NNNN- name),
// so none of the per-ADR checks see it. That leaves one hole worth closing
// deterministically — its "current ADR" pointer.
//
// authoring-rules "Decision log": each entry carries exactly one ADR reference, a
// link to the ADR that is currently live. adr-rollup step 7 renumbers files and
// step 9 writes the log, so a rollup that renumbers a survivor must repoint that
// link. Nothing caught a miss: adr-invariants' stale-citation finder matches the
// "<cat>/NNNN" token form, while the log links relatively ("./0001-token.md"),
// and R10 related-broken only reads NNNN-*.md bodies. The result was a log
// pointing at a deleted path with a green harness.
//
// Returns every local link target in the file (anchors stripped, URLs skipped)
// so the CLI can resolve them against disk. Scans the WHOLE body, not one
// section: a log should only ever link to live ADRs, so any dangling local link
// in it is the same defect.
export function decisionLogLinkTargets(body) {
  // Skip the seed's placeholder so an unedited copy of
  // decision-log.template.md does not read as a broken link.
  return localLinkTargets(body).filter((target) => !target.includes("NNNN"));
}

// ── seeded rule-doc version ────────────────────────────────────────────────
// /adr-new copies the rule docs into docs/adr/ only when they are ABSENT, so a
// project seeded once never sees a later rule again. That is not cosmetic: the
// docs are the source of truth every reviewer reads, so a rule added upstream
// (R20 prose style, non-numeric requirements) is simply not enforceable in that
// repo — a reviewer either misses the axis or silently reaches for the plugin's
// own copy, judging by a rule the repo does not contain. The stamp gives the
// harness something to compare, since a rule doc otherwise carries no version.
export const RULES_VERSION_RE = /<!--\s*adr-writer:rules-version\s+([0-9]+\.[0-9]+\.[0-9]+)/;

export function rulesVersion(body) {
  const m = RULES_VERSION_RE.exec(body ?? "");
  return m ? m[1] : null;
}

// Semver compare limited to the numeric triples the stamp regex admits.
// Returns negative when a < b, 0 when equal, positive when a > b.
export function compareVersions(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}
