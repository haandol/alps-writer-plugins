// Every reference a shipped guidance file makes must resolve: Markdown links and
// their heading fragments, `${CLAUDE_PLUGIN_ROOT}/…` paths, rule-sections.mjs
// citations, skill names and slash commands. The checks read only syntax — Markdown
// links, code spans, ATX headings, YAML frontmatter and shell arguments — and decide
// against the file system and the shipped parsers, never against the wording around
// a reference. What guidance makes an agent do is judged by the live evals.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHeadings } from "../scripts/adr-lint-lib.mjs";
import { SECTION_SETS, findSection } from "../scripts/rule-sections.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGINS_ROOT = path.resolve(HERE, "..", "..");
const PLUGINS = ["adr-writer", "alps-writer", "ontology-writer"];
const RULE_TEMPLATES = path.join(PLUGINS_ROOT, "adr-writer", "templates", "adr");

// Host built-in commands, not skills of these plugins.
const BUILT_IN_COMMANDS = new Set(["/code-review", "/plugin", "/ship", "/simplify", "/steward"]);

const read = (file) => readFileSync(file, "utf8");
const rel = (file) => path.relative(PLUGINS_ROOT, file);
const isPlaceholder = (value) => /[<>{}*]/.test(value);

function markdownFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".md"))
    .map((file) => path.join(dir, file));
}

/** The shipped guidance of one plugin: skills, agents, references and templates. */
function guidanceFiles(plugin) {
  const root = path.join(PLUGINS_ROOT, plugin);
  const skills = path.join(root, "skills");
  const files = [
    ...markdownFiles(path.join(root, "agents")),
    ...markdownFiles(path.join(root, "references")),
    ...markdownFiles(path.join(root, "templates")),
  ];
  for (const skill of readdirSync(skills)) {
    files.push(path.join(skills, skill, "SKILL.md"));
    files.push(...markdownFiles(path.join(skills, skill, "references")));
  }
  return files.filter(existsSync);
}

const FILES = PLUGINS.flatMap((plugin) =>
  guidanceFiles(plugin).map((file) => ({ plugin, file, source: read(file) })),
);

/**
 * Split Markdown into prose, inline code spans and fenced blocks (CommonMark
 * backtick runs and ``` / ~~~ fences, indented fences in lists included).
 */
function splitMarkdown(source) {
  const prose = [];
  const spans = [];
  const fences = [];
  let fence = null;
  for (const line of source.split("\n")) {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      else fences.push(line);
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    prose.push(line);
  }
  const text = prose.join("\n");
  let outside = "";
  let index = 0;
  while (index < text.length) {
    const open = text.indexOf("`", index);
    if (open < 0) break;
    let end = open;
    while (text[end] === "`") end++;
    const run = end - open;
    let close = end;
    let found = -1;
    while ((close = text.indexOf("`", close)) >= 0) {
      let stop = close;
      while (text[stop] === "`") stop++;
      if (stop - close === run) {
        found = close;
        break;
      }
      close = stop;
    }
    if (found < 0) {
      outside += text.slice(index, end);
      index = end;
      continue;
    }
    outside += text.slice(index, open) + " ";
    spans.push(text.slice(end, found).trim());
    index = found + run;
  }
  outside += text.slice(index);
  return { prose: outside, spans, fences: fences.join("\n") };
}

/** Inline link and image destinations `[text](target)` in prose; template placeholder links are skipped. */
function linkTargets(prose) {
  return [...prose.matchAll(/!?\[([^\]]*)\]\(\s*(<[^>]*>|[^\s)]+)(?:\s+"[^"]*")?\s*\)/g)]
    .filter(([, text]) => !/[<>]/.test(text))
    .map(([, , target]) => target.replace(/^<|>$/g, ""));
}

/** GitHub's heading anchor: lowercase, drop punctuation and symbols, spaces to hyphens. */
export function githubSlug(heading) {
  const text = heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`/g, "")
    .replace(/<[^>]+>/g, "");
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

const anchorCache = new Map();
function anchors(file) {
  if (!anchorCache.has(file)) {
    const counts = new Map();
    const slugs = new Set();
    for (const { text } of parseHeadings(read(file)).heads) {
      const base = githubSlug(text.replace(/\s+#+$/, ""));
      const seen = counts.get(base) ?? 0;
      counts.set(base, seen + 1);
      slugs.add(seen ? `${base}-${seen}` : base);
    }
    anchorCache.set(file, slugs);
  }
  return anchorCache.get(file);
}

test("the GitHub slug reproduces anchors the guidance already links to", () => {
  assert.equal(
    githubSlug("What an ADR covers — the gray zone"),
    "what-an-adr-covers--the-gray-zone",
  );
  assert.equal(githubSlug("`--changed-since` (R12) & scope"), "--changed-since-r12--scope");
  assert.equal(githubSlug("Évaluer l'étape 2"), "évaluer-létape-2");
  assert.equal(githubSlug("검토 단계: 범위"), "검토-단계-범위");
  assert.equal(githubSlug("snake_case [link](x.md)"), "snake_case-link");
});

test("every relative Markdown link and heading fragment in shipped guidance resolves", () => {
  const broken = [];
  let checked = 0;
  for (const { plugin, file, source } of FILES) {
    for (const target of linkTargets(splitMarkdown(source).prose)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || isPlaceholder(target)) continue;
      const [relative, fragment] = target.split("#");
      const destination = relative ? path.resolve(path.dirname(file), decodeURI(relative)) : file;
      checked++;
      if (!destination.startsWith(path.join(PLUGINS_ROOT, plugin) + path.sep))
        broken.push(`${rel(file)}: ${target} leaves the ${plugin} plugin`);
      else if (!existsSync(destination)) broken.push(`${rel(file)}: ${target} does not exist`);
      else if (fragment && destination.endsWith(".md") && !anchors(destination).has(fragment))
        broken.push(`${rel(file)}: ${target} names no heading of ${rel(destination)}`);
    }
  }
  assert.ok(checked > 100, `found only ${checked} links`);
  assert.deepEqual(broken, []);
});

test("every ${CLAUDE_PLUGIN_ROOT} path resolves inside the file's own plugin", () => {
  const broken = [];
  let checked = 0;
  for (const { plugin, file, source } of FILES) {
    for (const [, target] of source.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^\s`"')\]]*)/g)) {
      const relative = target.replace(/[.,:;]+$/, "");
      if (!relative || isPlaceholder(relative)) continue;
      checked++;
      if (!existsSync(path.join(PLUGINS_ROOT, plugin, relative)))
        broken.push(`${rel(file)}: \${CLAUDE_PLUGIN_ROOT}/${relative}`);
    }
  }
  assert.ok(checked > 50, `found only ${checked} plugin paths`);
  assert.deepEqual(broken, []);
});

/** The arguments of every rule-sections.mjs command in code spans and fenced blocks. */
function ruleSectionCommands(source) {
  const { spans, fences } = splitMarkdown(source);
  const lines = [...spans, ...fences.replace(/\\\n/g, " ").split("\n")];
  return lines
    .filter((line) => line.includes("rule-sections.mjs"))
    .map((line) => {
      const args = [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(
        ([, double, single, bare]) => double ?? single ?? bare,
      );
      return args.slice(args.findIndex((arg) => arg.endsWith("rule-sections.mjs")) + 1);
    });
}

test("every rule-sections.mjs citation names a section and set the templates contain", () => {
  const broken = [];
  let checked = 0;
  for (const { file, source } of FILES) {
    for (const args of ruleSectionCommands(source)) {
      args.forEach((arg, index) => {
        if (args[index - 1] === "--set") {
          checked++;
          if (!isPlaceholder(arg) && !Object.hasOwn(SECTION_SETS, arg))
            broken.push(`${rel(file)}: --set ${arg}`);
          return;
        }
        const [name, heading] = arg.split("#");
        if (!heading || !name.endsWith(".md") || isPlaceholder(arg)) return;
        checked++;
        const template = path.join(RULE_TEMPLATES, name);
        const section = heading.replace(/::own$/, "");
        if (!existsSync(template) || !findSection(read(template), section))
          broken.push(`${rel(file)}: ${name}#${section}`);
      });
    }
  }
  assert.ok(checked >= 20, `found only ${checked} section requests`);
  assert.deepEqual(broken, []);
});

function frontmatter(source) {
  const block = source.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
  return block === undefined ? null : Bun.YAML.parse(block);
}

test("every skill is named by its directory and every agent is read-only", () => {
  for (const plugin of PLUGINS) {
    const skills = path.join(PLUGINS_ROOT, plugin, "skills");
    for (const skill of readdirSync(skills)) {
      const meta = frontmatter(read(path.join(skills, skill, "SKILL.md")));
      assert.equal(meta?.name, skill, `${plugin}/${skill}: frontmatter name`);
    }
    const agents = path.join(PLUGINS_ROOT, plugin, "agents");
    for (const agent of existsSync(agents) ? readdirSync(agents) : []) {
      const meta = frontmatter(read(path.join(agents, agent)));
      assert.equal(meta?.name, path.basename(agent, ".md"), `${plugin}/${agent}: name`);
      const tools = String(meta?.tools ?? "")
        .split(",")
        .map((tool) => tool.trim());
      assert.ok(tools.length && tools[0], `${plugin}/${agent} declares its tools`);
      for (const tool of ["Edit", "Write", "NotebookEdit"])
        assert.ok(!tools.includes(tool), `${plugin}/${agent} must stay read-only (${tool})`);
    }
  }
});

test("every backticked slash command names a skill of the three plugins", () => {
  const skills = new Map(
    PLUGINS.map((plugin) => [
      plugin,
      new Set(readdirSync(path.join(PLUGINS_ROOT, plugin, "skills"))),
    ]),
  );
  const known = new Set([...skills.values()].flatMap((names) => [...names]));
  const broken = [];
  let checked = 0;
  for (const { file, source } of FILES) {
    for (const span of splitMarkdown(source).spans) {
      const command = span.split(/\s+/)[0];
      const match = command.match(/^\/([a-z][a-z0-9-]*)(?::([a-z][a-z0-9-]*))?$/);
      if (!match || BUILT_IN_COMMANDS.has(command)) continue;
      const [, first, second] = match;
      checked++;
      const exists = second ? skills.get(first)?.has(second) : known.has(first);
      if (!exists) broken.push(`${rel(file)}: ${command}`);
    }
  }
  assert.ok(checked > 50, `found only ${checked} slash commands`);
  assert.deepEqual(broken, []);
});
