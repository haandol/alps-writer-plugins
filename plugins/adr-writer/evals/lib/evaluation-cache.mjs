// Evaluation fingerprints and the disposable result cache.
//
// Reuse depends on content, not on the environment that ran it. A behaviour
// fingerprint covers what the model is given: the prompt, the fixture files and
// the tool permissions. Plugin files a run reads, lists or executes through its
// tools are recorded per run and compared again on reuse: editing a file no
// cached run of a case consumed keeps them current, while editing one any of
// them consumed makes the case stale. A seeded rule document counts at the
// granularity a tool consumed it: a whole read, the lines a search matched, the
// sections a section print showed, or the outline the lint checks, so editing
// one section stales only the runs that saw it. A scoring fingerprint covers how a
// captured run is judged: the obligations and the scoring code. The target
// model, client, judge and harness are recorded with each result but are not
// reuse keys; comparing them calls for a fresh run.
//
// A cached result whose fingerprints and dependencies all match is current
// evidence. One whose behaviour matches but whose scoring changed is rejudged
// from its stored artifacts without calling the target again. The cache is
// derived and non-authoritative: deleting it only causes re-execution.
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { confined, listFiles, sha } from "../regression/workspace.mjs";
import { SEEDED_RULE_DOCS, STAMPED_RULE_DOCS } from "../../scripts/adr-lint-lib.mjs";
import { SECTION_SETS, covers, ruleSections, siblingSets } from "../../scripts/rule-sections.mjs";
import { ONTOLOGY_PLUGIN_ROOT } from "./harness.mjs";

const EVALS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = path.resolve(EVALS, "..");
const ROOT = path.resolve(PLUGIN, "../..");

const VERSION = JSON.parse(
  readFileSync(path.join(PLUGIN, ".claude-plugin/plugin.json"), "utf8"),
).version;

/**
 * Values that differ between runs without changing content: the fixture and
 * repository paths, the rules-version stamp equal to the current release (a
 * deliberately older stamp stays distinct) and the reference date.
 */
export function normalize(text, root, date) {
  let local = root ? text.split(root).join("<FIXTURE>") : text;
  local = local.split(ROOT).join("<REPO>");
  if (date) local = local.split(date).join("<DATE>");
  return local.replace(/(adr-writer:rules-version\s+)(\d+\.\d+\.\d+)/g, (all, prefix, version) =>
    version === VERSION ? `${prefix}<CURRENT>` : all,
  );
}

const fileHash = (file) => (existsSync(file) ? sha(normalize(readFileSync(file, "utf8"))) : null);

const TEMPLATES = path.join(PLUGIN, "templates/adr");
const templateName = (file) => STAMPED_RULE_DOCS.find((name) => file.endsWith(`docs/adr/${name}`));
const templateHash = (name, root = PLUGIN) => fileHash(path.join(root, "templates/adr", name));

/**
 * Content of every fixture file, as the model first sees it. A rule document
 * the fixture copied unchanged from the plugin templates is plugin content: it
 * is a behaviour input only when a run reads it (a `template:` dependency), so
 * editing a template does not re-run every case that merely carries a copy. A
 * copy the scenario changed (an old stamp, a legacy layout) keeps its content.
 */
export function fixtureFiles(root, date) {
  if (!root) return null;
  return listFiles(root).map((file) => {
    const text = readFileSync(confined(root, file), "utf8");
    const name = templateCopy(file, text);
    if (name) return [file, `template:${name}`];
    return [file, sha(normalize(text, root, date))];
  });
}

/** The template a fixture file copies unchanged, or null: such a copy is no carried content. */
export function templateCopy(file, text) {
  const name = templateName(file);
  const template = name && path.join(TEMPLATES, name);
  return template &&
    existsSync(template) &&
    normalize(text) === normalize(readFileSync(template, "utf8"))
    ? name
    : null;
}

/**
 * Fingerprint of the content the model is given. `extra` holds kind-specific
 * content such as execution turns or a routing schema; `date` is a value that
 * is neutralised wherever it appears.
 */
export function behaviourFingerprint({ prompt, root, item, extra = null, date }) {
  return sha({
    kind: item.type,
    prompt: prompt == null ? null : normalize(prompt, root, date),
    fixture: fixtureFiles(root, date),
    tools: {
      guidance: !item.directiveOnly,
      artifactPaths: item.artifactPaths ?? [],
      draftRoot: item.draftRoot ?? null,
      businessContext: Boolean(item.businessContext),
      // Present only on a model-change case, so every other fingerprint stays as it was.
      ...(item.modelChange === undefined ? {} : { modelChange: item.modelChange }),
    },
    extra,
  });
}

// The plugin programs behind run_check and status transitions, and the
// business-context query, are plugin content a run consumes when it calls them.
const CHECKERS = [
  "scripts/adr-structure-lint.mjs",
  "scripts/adr-lint-lib.mjs",
  "scripts/adr-invariants.sh",
  "scripts/adr-status-transition.mjs",
  "scripts/rule-sections.mjs",
  "scripts/adr-prerequisites.mjs",
  "scripts/adr-search.mjs",
  "scripts/search/search-text.mjs",
];

// The plugin programs each fixture tool runs. A run depends only on the programs it
// ran, with their imports, so editing one checker leaves runs of the others current.
// An unlisted check kind falls back to every checker.
const CHECK_PROGRAMS = {
  structure: ["scripts/adr-structure-lint.mjs", "scripts/adr-invariants.sh"],
  invariants: ["scripts/adr-invariants.sh"],
  "rollup-references": ["scripts/adr-invariants.sh"],
  "policy-tests": [],
  "rule-sections": ["scripts/rule-sections.mjs"],
  prerequisites: ["scripts/adr-prerequisites.mjs"],
  "adr-list": ["scripts/adr-search.mjs"],
  "adr-resolve": ["scripts/adr-search.mjs"],
  status: ["scripts/adr-status-transition.mjs"],
};

/** The programs one fixture-tool request ran, as dependency subjects. */
export function checkPrograms(event) {
  if (event.tool === "demote_adr_status") return ["scripts/adr-status-transition.mjs"];
  return CHECK_PROGRAMS[event.arguments?.kind] ?? ["checkers"];
}

function programHash(name, checkerRoot) {
  if (name === "checkers")
    return sha(CHECKERS.map((file) => fileHash(path.join(checkerRoot, file))));
  if (name.startsWith("scripts/")) {
    const entry = path.join(checkerRoot, name);
    if (!name.endsWith(".mjs")) return fileHash(entry);
    // Read afresh: a checker can change between two checks in one process.
    const hashes = new Map();
    const walk = (file) => {
      if (hashes.has(file) || !existsSync(file)) return;
      const source = readFileSync(file, "utf8");
      hashes.set(file, sha(source));
      for (const [, spec] of source.matchAll(/(?:from|import\()\s*["'](\.{1,2}\/[^"']+)["']/g))
        walk(path.resolve(path.dirname(file), spec));
    };
    walk(entry);
    if (!hashes.has(entry)) return null;
    return sha([...hashes].map(([file, hash]) => [path.relative(checkerRoot, file), hash]).sort());
  }
  if (name === "ontology") {
    const seen = moduleClosure(path.join(ONTOLOGY_PLUGIN_ROOT, "scripts/ontology.mjs"));
    return sha(
      [...seen].sort().map((file) => [path.relative(ROOT, file), closures.get(file).hash]),
    );
  }
  return undefined;
}

// A fresh fixture copies the current templates, so any rules-version stamp in a
// copy equals the release it ran under: template-derived values neutralise it.
const templateView = (text) =>
  text == null
    ? null
    : normalize(text).replace(/(adr-writer:rules-version\s+)\d+\.\d+\.\d+/g, "$1<STAMP>");
const templateText = (root, name) => {
  const file = path.join(root, "templates/adr", name);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
};
const requestLines = (text) =>
  String(text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * What one fixture-tool request read from the seeded rule documents, as
 * dependency keys at the granularity the tool consumes. A search sees the
 * matching lines, a section print its sections and table of contents, the
 * structure lint each seeded document's stamp, headings and fences (staleness
 * and layout), and the rollup citation scan the lines that cite the ids it was
 * given. The invariant scan skips the ADR directory; the prerequisite, list and
 * resolve commands and the Status transition read only numbered ADRs and the
 * index, and a fixture's policy suite runs only its own code. Any other check
 * depends on every rule document. tests/evaluation-cache.test.mjs checks this
 * model against the shipped checkers and the execution fixtures.
 */
export function ruleDocumentReads(event) {
  const args = event.arguments ?? {};
  if (event.tool === "search")
    return [`template-search:${JSON.stringify({ text: String(args.text ?? "") })}`];
  if (event.tool !== "run_check") return [];
  if (args.kind === "structure") return SEEDED_RULE_DOCS.map((name) => `template-outline:${name}`);
  const none = ["invariants", "prerequisites", "adr-list", "adr-resolve", "policy-tests"];
  if (none.includes(args.kind)) return [];
  if (args.kind === "rollup-references")
    return [
      `template-citations:${JSON.stringify({
        removed: String(args.removed ?? ""),
        renumbered: String(args.renumbered ?? ""),
      })}`,
    ];
  if (args.kind === "rule-sections")
    return [
      `template-sections:${JSON.stringify({
        sections: requestLines(args.sections),
        set: args.set ?? null,
        skip: requestLines(args.skip),
      })}`,
    ];
  return ["template:*"];
}

/** The template lines a literal search matches, with the line numbers it reports. */
function searchValue(subject, root) {
  const needle = String(JSON.parse(subject).text).toLowerCase();
  return sha(
    STAMPED_RULE_DOCS.map((name) => {
      const text = templateView(templateText(root, name));
      return [
        name,
        text == null
          ? null
          : text
              .split("\n")
              .flatMap((line, index) =>
                line.toLowerCase().includes(needle) ? [[index + 1, line]] : [],
              ),
      ];
    }),
  );
}

/**
 * The template lines the rollup citation scan can report for its ids: each
 * citation and each relative link names the id or its four-digit number.
 */
function citationsValue(subject, root) {
  const { removed, renumbered } = JSON.parse(subject);
  const ids = [
    ...removed.split(/\s+/),
    ...renumbered.split(/\s+/).map((pair) => pair.split(":")[0]),
  ].filter(Boolean);
  const needles = [...new Set(ids.flatMap((id) => [id, ...(id.match(/\d{4}/) ?? [])]))];
  return sha(
    STAMPED_RULE_DOCS.map((name) => {
      const text = templateView(templateText(root, name));
      return [
        name,
        text == null
          ? null
          : text
              .split("\n")
              .flatMap((line, index) =>
                needles.some((needle) => line.includes(needle)) ? [[index + 1, line]] : [],
              ),
      ];
    }),
  );
}

/** The lines the structure lint reads from one seeded document: stamp, headings and fences. */
function outlineValue(name, root) {
  const text = templateView(templateText(root, name));
  if (text == null) return null;
  return sha(
    text
      .split("\n")
      .filter((line) => /^\s*(#{1,6}\s|```|~~~)/.test(line) || line.includes("rules-version")),
  );
}

/** A section request as rule-sections.mjs parses it, or null where it would refuse it. */
function sectionRequest(arg) {
  const at = arg.indexOf("#");
  const name = arg.slice(0, at).split(/[\\/]/).pop();
  const target = arg.slice(at + 1).trim();
  if (at < 1 || !SEEDED_RULE_DOCS.includes(name) || !target) return null;
  const own = target.endsWith("::own");
  return { name, heading: own ? target.slice(0, -5).trim() : target, own };
}

/**
 * What one rule-sections request printed from the templates at `root`: each
 * section's text and the copy it came from (a skipped one prints only a
 * marker), and the table of contents of the documents it read.
 */
function sectionsValue(subject, root) {
  const { sections, set, skip } = JSON.parse(subject);
  if (set != null && !Object.hasOwn(SECTION_SETS, set)) return sha("usage");
  const sets = set == null ? [] : [set];
  // The shipped command expands a set where it appears, before the named sections.
  const requests = [...(sets.length ? SECTION_SETS[set] : []), ...sections].map(sectionRequest);
  const skips = skip.map(sectionRequest);
  if (!requests.length || [...requests, ...skips].some((request) => !request)) return sha("usage");
  const covered = [...new Set(sets.flatMap(siblingSets))]
    .filter((name) => !sets.includes(name))
    .flatMap((name) => SECTION_SETS[name].map(sectionRequest));
  const { results, toc } = ruleSections(requests, {
    adrDir: path.join(root, "templates/adr"),
    covered,
  });
  return sha({
    results: results.map((result, index) =>
      result.text && skips.some((s) => covers(s, requests[index]))
        ? [result.doc, result.heading, "skipped"]
        : [
            result.doc,
            result.heading,
            result.source == null
              ? "missing"
              : result.source.startsWith("template ")
                ? "template"
                : "repository",
            templateView(result.text),
          ],
    ),
    toc: toc.map(({ doc, source, headings }) => [doc, source, headings]),
  });
}

/**
 * Current value of one recorded dependency. `pluginRoot` is the tree the model
 * read through `plugin/`, `checkerRoot` the tree whose checkers ran, and
 * `skills` the shipped skill bodies a routing trial was shown. Ontology
 * Writer's guidance read through `ontology-plugin/` is its own plugin's. An
 * unknown kind never matches, so a stale cache format re-runs instead of failing.
 */
function dependencyValue(key, { pluginRoot, checkerRoot = pluginRoot, skills }) {
  const [kind, subject] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  try {
    if (kind === "read") return fileHash(confined(pluginRoot, subject));
    if (kind === "list") return sha(listFiles(pluginRoot, subject));
    if (kind === "ontology-read") return fileHash(confined(ONTOLOGY_PLUGIN_ROOT, subject));
    if (kind === "ontology-list")
      return sha(
        listFiles(ONTOLOGY_PLUGIN_ROOT, subject).filter((file) =>
          /^(skills|references|templates)\//.test(file),
        ),
      );
    if (kind === "program") return programHash(subject, checkerRoot);
    if (kind === "skill") return skills?.has(subject) ? sha(skills.get(subject)) : null;
    if (kind === "template")
      return subject === "*"
        ? sha(STAMPED_RULE_DOCS.map((name) => templateHash(name, checkerRoot)))
        : templateHash(subject, checkerRoot);
    if (kind === "template-search") return searchValue(subject, checkerRoot);
    if (kind === "template-outline") return outlineValue(subject, checkerRoot);
    if (kind === "template-citations") return citationsValue(subject, checkerRoot);
    if (kind === "template-sections") return sectionsValue(subject, checkerRoot);
  } catch {
    return null;
  }
  return undefined;
}

/**
 * Plugin content a run actually consumed through its tools: each plugin file it
 * read or listed, the checkers it ran, the rule-document content its reads,
 * searches and checks saw, and the business-context query or model change
 * program. `skills` names the skill bodies a routing trial was shown.
 */
export function recordDependencies(events, context, { guidance = true, skills = [] } = {}) {
  const keys = new Set(skills.map((name) => `skill:${name}`));
  for (const event of events) {
    if (event.kind !== "request") continue;
    const target = event.arguments?.path ?? event.arguments?.prefix;
    if (["read_file", "list_files"].includes(event.tool) && target?.startsWith("plugin/")) {
      if (guidance) keys.add(`${event.tool === "read_file" ? "read" : "list"}:${target.slice(7)}`);
    } else if (
      ["read_file", "list_files"].includes(event.tool) &&
      target?.startsWith("ontology-plugin/")
    ) {
      const subject = target.slice("ontology-plugin/".length).replace(/\/+$/, "");
      if (guidance) keys.add(`ontology-${event.tool === "read_file" ? "read" : "list"}:${subject}`);
    } else if (event.tool === "read_file" && templateName(target ?? ""))
      // A seeded rule document read from the fixture is the template's content.
      keys.add(`template:${templateName(target)}`);
    else if (["search", "run_check", "demote_adr_status"].includes(event.tool)) {
      if (event.tool !== "search")
        for (const program of checkPrograms(event)) keys.add(`program:${program}`);
      for (const key of ruleDocumentReads(event)) keys.add(key);
    } else if (["query_business_context", "change_business_model"].includes(event.tool))
      keys.add("program:ontology");
  }
  return Object.fromEntries([...keys].sort().map((key) => [key, dependencyValue(key, context)]));
}

/** Whether every dependency a cached run consumed still has the content it saw. */
export function dependenciesMatch(dependencies, context) {
  return Object.entries(dependencies ?? {}).every(([key, value]) => {
    const current = dependencyValue(key, context);
    return current !== undefined && current === value;
  });
}

const TEMPLATE_DIR = "plugins/adr-writer/templates/adr";
let templateRevisions;
let revisionRoot;

/** Blob contents for `<rev>:<path>` specs through two batch reads; a missing spec is null. */
function gitBlobs(specs) {
  const run = (args, input) => spawnSync("git", args, { cwd: ROOT, input, maxBuffer: 1 << 28 });
  const check = run(["cat-file", "--batch-check=%(objectname) %(objecttype)"], specs.join("\n"));
  if (check.status !== 0) return specs.map(() => null);
  const ids = check.stdout
    .toString("utf8")
    .split("\n")
    .slice(0, specs.length)
    .map((line) => (/ blob$/.test(line) ? line.split(" ")[0] : null));
  const unique = [...new Set(ids.filter(Boolean))];
  const contents = new Map();
  const batch = run(["cat-file", "--batch"], unique.join("\n"));
  if (batch.status === 0) {
    let offset = 0;
    const out = batch.stdout;
    for (const id of unique) {
      const end = out.indexOf(10, offset);
      const size = Number(out.toString("utf8", offset, end).split(" ")[2]);
      contents.set(id, out.toString("utf8", end + 1, end + 1 + size));
      offset = end + 1 + size + 1;
    }
  }
  return ids.map((id) => (id ? (contents.get(id) ?? null) : null));
}

/**
 * The `template:*` value of the rule templates `texts` (in STAMPED_RULE_DOCS
 * order, null when absent) as a process of release `version` records it.
 */
export function templateSetValue(texts, version = VERSION) {
  return sha(
    texts.map((text) =>
      text == null
        ? null
        : sha(
            text
              .split(ROOT)
              .join("<REPO>")
              .replace(/(adr-writer:rules-version\s+)(\d+\.\d+\.\d+)/g, (all, prefix, v) =>
                v === version ? `${prefix}<CURRENT>` : all,
              ),
          ),
    ),
  );
}

/**
 * A checker root holding the rule templates a run that recorded `template:*` as
 * `value` saw, found among this repository's revisions (each normalised with its
 * own release, as the run's process did), or null when no revision matches.
 */
export function templatesAt(value) {
  if (!templateRevisions) {
    templateRevisions = new Map();
    const log = spawnSync("git", ["log", "--all", "--format=%H", "--", TEMPLATE_DIR], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 1 << 26,
    });
    const commits = log.status === 0 ? log.stdout.split("\n").filter(Boolean) : [];
    const files = [
      ".claude-plugin/plugin.json",
      ...STAMPED_RULE_DOCS.map((n) => `templates/adr/${n}`),
    ];
    const blobs = gitBlobs(
      commits.flatMap((c) => files.map((f) => `${c}:plugins/adr-writer/${f}`)),
    );
    commits.forEach((_, index) => {
      const [manifest, ...texts] = blobs.slice(index * files.length, (index + 1) * files.length);
      let version;
      try {
        version = JSON.parse(manifest).version;
      } catch {
        return;
      }
      const hash = templateSetValue(texts, version);
      if (!templateRevisions.has(hash)) templateRevisions.set(hash, texts);
    });
  }
  const texts = templateRevisions.get(value);
  if (!texts) return null;
  // The revision's templates as a checker root, written once per process.
  revisionRoot ??= (() => {
    const dir = mkdtempSync(path.join(tmpdir(), "eval-template-revisions-"));
    process.once("exit", () => rmSync(dir, { recursive: true, force: true }));
    return dir;
  })();
  const root = path.join(revisionRoot, sha(value).slice(0, 16));
  if (!existsSync(root)) {
    mkdirSync(path.join(root, "templates/adr"), { recursive: true });
    STAMPED_RULE_DOCS.forEach((name, index) => {
      if (texts[index] != null) writeFileSync(path.join(root, "templates/adr", name), texts[index]);
    });
  }
  return root;
}

/**
 * Earlier runs recorded every search and check as a dependency on all rule
 * documents (`template:*`). When that value has changed, the run's stored tool
 * requests and the template revision it ran under, found in Git history by the
 * recorded value, give the finer dependencies a new run records: the entry is
 * current when every other dependency matches and none of the rule-document
 * content those requests consumed changed. Without the requests or the
 * revision, or with a request still modelled as reading every rule document,
 * the entry stays stale.
 */
export function legacyTemplatesCurrent(cache, entry, context) {
  const { "template:*": recorded, ...others } = entry.dependencies ?? {};
  if (recorded === undefined || !dependenciesMatch(others, context)) return false;
  const events = cache.events?.(entry);
  if (!events) return false;
  const keys = new Set(
    events.filter((event) => event.kind === "request").flatMap(ruleDocumentReads),
  );
  if (keys.has("template:*")) return false;
  if (!keys.size) return true;
  let root;
  try {
    root = templatesAt(recorded);
  } catch {
    return false;
  }
  if (!root) return false;
  return [...keys].every((key) => {
    const current = dependencyValue(key, context);
    return current !== undefined && current === dependencyValue(key, { checkerRoot: root });
  });
}

// Module sources do not change during one evaluation process.
const closures = new Map();

/** Local modules a file imports, recursively, so a scorer helper change is not missed. */
function moduleClosure(file, seen = new Set()) {
  if (!file || seen.has(file) || !existsSync(file)) return seen;
  seen.add(file);
  if (!closures.has(file)) {
    const source = readFileSync(file, "utf8");
    closures.set(file, {
      hash: sha(source),
      imports: [...source.matchAll(/(?:from|import\()\s*["'](\.{1,2}\/[^"']+)["']/g)].map(
        ([, spec]) => path.resolve(path.dirname(file), spec),
      ),
    });
  }
  for (const child of closures.get(file).imports) moduleClosure(child, seen);
  return seen;
}

// Shared checks by kind: classification runs the artifact/action checks (and
// the plugin lint when the case's own scorer calls it); execution adds its final
// checks and lint; routing is scored by its own code alone.
const LINT = CHECKERS.filter((file) => !file.includes("status-transition"));
/** Checkers in the scoring fingerprint of a case with its own scorer; editing one rejudges it. */
export const OWN_SCORER_PROGRAMS = LINT;
/**
 * The semantic judge's scoring rules: its evaluation steps, the evidence input it
 * is given, and the judgment schema and validation. Editing one rejudges every
 * judged case. The judge's model, provider and transport are recorded settings,
 * not scoring content.
 */
export const JUDGE_PROGRAMS = [
  "evals/deepeval/engine.mjs",
  "evals/deepeval/input.mjs",
  "evals/regression/judge.mjs",
  "evals/skills/report-evaluation.mjs",
];
const sharedChecks = (item) =>
  item.type === "routing"
    ? []
    : item.type === "execution"
      ? [
          "evals/skills/mechanical-checks.mjs",
          "evals/lib/execution-checks.mjs",
          ...LINT,
          ...JUDGE_PROGRAMS,
        ]
      : ["evals/skills/mechanical-checks.mjs", ...(item.score ? LINT : []), ...JUDGE_PROGRAMS];

/**
 * Fingerprint of the scoring content: the obligations (or routing
 * expectations), the case's own scoring code with its local helpers, the shared
 * checks and the semantic judge's rules, read under `root`. The judge's model
 * and transport are recorded, not part of the key.
 */
export function scoringFingerprint({ item, code = [], root = PLUGIN }) {
  const own = item.score || item.verifyEvidence;
  const modules = new Set();
  if (own)
    for (const file of [
      item.file && path.join(EVALS, "scenarios", item.file),
      item.module && path.join(EVALS, item.module),
    ])
      moduleClosure(file, modules);
  return sha({
    // The rubric is scoring content: a changed scale, gate or level descriptor rejudges.
    obligations: (item.semanticObligations ?? item.obligations ?? []).map(
      ({ id, text, scale = "binary", gate = false, levels = null }) => [
        id,
        text,
        scale,
        gate,
        levels,
      ],
    ),
    routing: item.type === "routing" ? { required: item.required, allowed: item.allowed } : null,
    functions: [item.score, item.verifyEvidence, ...code].map((fn) => (fn ? String(fn) : null)),
    modules: [...modules]
      .sort()
      .map((file) => [path.relative(EVALS, file), closures.get(file).hash]),
    shared: sharedChecks(item).map((file) => [file, fileHash(path.join(root, file))]),
  });
}

/**
 * The default cache folder: `.codex/evals/cache` in the main checkout of the
 * repository at `root`. Results are keyed by content, so every linked worktree
 * of one repository shares them; a worktree with its own empty cache would pay
 * again for evidence another checkout already holds. Outside Git, `root` itself.
 */
export function defaultCacheDir(root = ROOT) {
  const common = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd: root,
    encoding: "utf8",
  });
  const gitDir = common.status === 0 ? common.stdout.trim() : "";
  const main = path.basename(gitDir) === ".git" ? path.dirname(gitDir) : root;
  return path.join(main, ".codex/evals/cache");
}

/** The result cache at `dir` (default {@link defaultCacheDir}, or `ADR_EVAL_CACHE`). */
export function openCache(dir = process.env.ADR_EVAL_CACHE ?? defaultCacheDir()) {
  const caseFolder = (caseId) => confined(dir, caseId);
  return {
    root: dir,
    /** Cached results for one case, oldest first; an unreadable entry is skipped, never fatal. */
    entries(caseId) {
      if (!/^[a-z0-9-]+$/.test(caseId) || !existsSync(path.join(dir, caseId))) return [];
      return readdirSync(caseFolder(caseId))
        .map((id) => path.join(caseFolder(caseId), id, "meta.json"))
        .filter((file) => existsSync(file))
        .flatMap((file) => {
          try {
            const entry = JSON.parse(readFileSync(file, "utf8"));
            return entry?.id && entry.createdAt ? [entry] : [];
          } catch {
            process.stderr.write(`Ignoring unreadable cache entry ${file}\n`);
            return [];
          }
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    },
    /** Copy one completed run folder into the cache; the metadata is written last and atomically. */
    store(caseId, meta, folder) {
      const id = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`;
      mkdirSync(dir, { recursive: true });
      const entry = confined(dir, `${caseId}/${id}`);
      mkdirSync(entry, { recursive: true });
      cpSync(folder, path.join(entry, "artifacts"), { recursive: true });
      const stored = { ...meta, id, caseId, createdAt: new Date().toISOString() };
      const temporary = path.join(entry, `meta.${randomUUID()}.tmp`);
      writeFileSync(temporary, JSON.stringify(stored, null, 2));
      renameSync(temporary, path.join(entry, "meta.json"));
      return stored;
    },
    /** The tool requests and results a cached run recorded, or null when none were kept. */
    events(entry) {
      try {
        const artifacts = confined(caseFolder(entry.caseId), `${entry.id}/artifacts`);
        const result = JSON.parse(readFileSync(path.join(artifacts, "result.json"), "utf8"));
        const file = confined(
          artifacts,
          result.captureDirectory ? `${result.captureDirectory}/evidence.json` : "evidence.json",
        );
        const { events } = JSON.parse(readFileSync(file, "utf8"));
        if (Array.isArray(events)) return events;
        if (typeof events !== "string") return null;
        return events
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => JSON.parse(line));
      } catch {
        return null;
      }
    },
    /** Restore a cached run's artifacts into a new run folder. */
    restore(entry, folder) {
      const source = path.join(caseFolder(entry.caseId), entry.id, "artifacts");
      if (!existsSync(path.join(source, "result.json")))
        throw new Error(`cached artifacts of ${entry.id} are incomplete`);
      cpSync(source, folder, { recursive: true });
    },
  };
}

const SCORED = new Set(["PASS", "NOT_PROVEN"]);

/**
 * The cached runs of one case with the same behaviour, one per original target
 * run, newest first. Each is reusable when its scoring is current and it was
 * scored; otherwise its captured reply can be rejudged. `stale` marks a case
 * whose consumed plugin files changed since one of its runs.
 */
export function cachedSamples(cache, caseId, { behaviour, scoring, context }) {
  if (!cache) return { reusable: [], rejudgeable: [] };
  const same = cache
    .entries(caseId)
    .filter((e) => e.behaviour === behaviour)
    .reverse();
  // When any cached run of the case consumed a plugin file that has since
  // changed, the case's inputs changed: keeping only the runs that happened not
  // to read it would bias the sample, so none is current.
  if (
    same.some(
      (e) =>
        !dependenciesMatch(e.dependencies, context) && !legacyTemplatesCurrent(cache, e, context),
    )
  )
    return { reusable: [], rejudgeable: [], stale: true };
  // A rejudge copies the original target evidence, so one original is one sample.
  const used = new Set();
  const reusable = [];
  const rejudgeable = [];
  for (const e of same) {
    const origin = e.source ?? e.id;
    if (used.has(origin)) continue;
    used.add(origin);
    (e.scoring === scoring && SCORED.has(e.verdict) ? reusable : rejudgeable).push(e);
  }
  return { reusable, rejudgeable };
}
