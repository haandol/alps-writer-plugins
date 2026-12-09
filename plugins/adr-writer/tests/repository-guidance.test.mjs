import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT } from "./helpers.mjs";

const REPO_ROOT = path.resolve(PLUGIN_ROOT, "..", "..");

function read(relativePath) {
  return readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

test("repository guidance and CI agree on the Bun runtime floor", () => {
  const agents = read("AGENTS.md");
  const workflow = read(".github/workflows/ci.yaml");
  const { engines } = JSON.parse(read("package.json"));

  assert.deepEqual(engines, { bun: ">=1.4.2" });
  assert.match(agents, /Bun 1\.4\.2/);
  assert.doesNotMatch(workflow, /setup-node|node-version/);
  const versions = [...workflow.matchAll(/bun-version:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(versions.length >= 3);
  assert.ok(versions.every((version) => version === "1.4.2"));
});
