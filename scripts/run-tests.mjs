#!/usr/bin/env bun
// Run a named group of test files with Bun's test runner. Each file runs in its own
// `bun test` process; a few workers take files from one queue, longest first, so a
// slow file never holds up a fixed shard of others. Durations from the last run
// (kept in the system temp directory, never in the repository) order the queue;
// without them browser and integration files go first. Each file's output is
// printed in list order, then a summary; the exit code is non-zero if any file fails.
//
// Usage: bun scripts/run-tests.mjs <group>
//   groups: all, unit, unit-mjs, unit-adr, integration, integration-adr-ontology,
//           adr, ontology, alps, deepeval, workspace, report-rendering
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = (dir, { recursive = false } = {}) =>
  readdirSync(path.join(ROOT, dir), { recursive })
    .map(String)
    .filter((name) => /\.test\.(mjs|ts)$/.test(name) && !name.includes("node_modules"))
    .map((name) => "./" + path.posix.join(dir, name.split(path.sep).join("/")))
    .sort();
const integration = (file) => /\.integration\.test\.mjs$/.test(file);
const unit = (list) => list.filter((f) => !integration(f));
const only = (list) => list.filter(integration);

const adrTests = files("plugins/adr-writer/tests", { recursive: true });
const deepeval = files("plugins/adr-writer/evals/deepeval");
const adrBrowser = files("plugins/adr-writer/integration-tests");
const ontologyTests = files("plugins/ontology-writer/tests", { recursive: true });
const ontologyBrowser = files("plugins/ontology-writer/integration-tests");
const alps = files("plugins/alps-writer/tests", { recursive: true });

const GROUPS = {
  all: [...alps, ...adrTests, ...deepeval, ...adrBrowser, ...ontologyTests, ...ontologyBrowser],
  unit: [...alps, ...unit(adrTests), ...unit(deepeval), ...unit(ontologyTests)],
  integration: [
    ...only(adrTests),
    ...only(deepeval),
    ...adrBrowser,
    ...only(ontologyTests),
    ...ontologyBrowser,
  ],
  "unit-mjs": [...unit(adrTests), ...unit(deepeval), ...unit(ontologyTests)],
  "unit-adr": unit(adrTests),
  "integration-adr-ontology": [...only(adrTests), ...ontologyTests],
  adr: adrTests,
  ontology: [...ontologyTests, ...ontologyBrowser],
  alps,
  deepeval,
  workspace: [...alps, ...deepeval, ...adrBrowser, ...ontologyBrowser],
  "report-rendering": ["./plugins/adr-writer/integration-tests/mermaid.test.mjs"],
};

const group = process.argv[2];
if (!GROUPS[group] || process.argv.length > 3) {
  console.error(`Usage: bun scripts/run-tests.mjs <${Object.keys(GROUPS).join("|")}>`);
  process.exit(2);
}
const list = GROUPS[group];
const width = Math.max(
  1,
  Math.min(list.length, Number(process.env.TEST_SHARDS) || availableParallelism()),
);

const TIMINGS = path.join(
  tmpdir(),
  `run-tests-${createHash("sha256").update(ROOT).digest("hex").slice(0, 12)}.json`,
);
let timings = {};
try {
  timings = JSON.parse(readFileSync(TIMINGS, "utf8"));
} catch {
  // First run or an unreadable cache: fall back to the file kind and size.
}
const estimate = (file) => {
  if (Number.isFinite(timings[file])) return timings[file];
  const size = statSync(path.join(ROOT, file)).size;
  if (file.includes("/integration-tests/")) return 1e7 + size;
  if (/\.integration\.test\./.test(file)) return 1e6 + size;
  return size;
};
const queue = [...list].sort((a, b) => estimate(b) - estimate(a));

const runFile = (file) =>
  new Promise((resolve) => {
    const started = performance.now();
    const child = spawn(process.execPath, ["test", "--timeout", "600000", file], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ file, code, out, ms: performance.now() - started }));
  });

const results = new Map();
await Promise.all(
  Array.from({ length: width }, async () => {
    for (let file = queue.shift(); file; file = queue.shift())
      results.set(file, await runFile(file));
  }),
);

let pass = 0,
  fail = 0;
for (const file of list) {
  const { out, ms } = results.get(file);
  process.stdout.write(out);
  pass += Number(/^\s*(\d+) pass$/m.exec(out)?.[1] ?? 0);
  fail += Number(/^\s*(\d+) fail$/m.exec(out)?.[1] ?? 0);
  timings[file] = Math.round(ms);
}
try {
  writeFileSync(TIMINGS, JSON.stringify(timings));
} catch {
  // The cache only orders the next run.
}
const failed = list.filter((file) => results.get(file).code !== 0);
console.log(
  `\n${group}: ${list.length} files, ${pass} pass, ${fail} fail, ${failed.length} failing file(s)`,
);
for (const file of failed) console.log(`  failed: ${file}`);
process.exitCode = failed.length ? 1 : 0;
