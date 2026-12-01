#!/usr/bin/env bun
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = {
  "report-writer": '\nargument-hint: "[report-topic-or-source] [format]"\n---\n',
};
/** Operating-system metadata that is never part of the skill on either side. */
const IGNORED = new Set([".DS_Store"]);
if (process.argv.slice(2).some((arg) => !["--check", "--global"].includes(arg)))
  throw new Error("Usage: sync-report-skill.mjs [--check] [--global]");
const check = process.argv.includes("--check");
const global = process.argv.includes("--global");
const pluginsRoot = path.join(ROOT, "plugins");
const roots = [
  path.join(pluginsRoot, "adr-writer/skills"),
  path.join(pluginsRoot, "ontology-writer/skills"),
];
if (global) roots.push(path.join(os.homedir(), ".agents/skills"));
function files(folder, prefix = "") {
  return readdirSync(path.join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    if (IGNORED.has(entry.name)) return [];
    const name = path.join(prefix, entry.name);
    return entry.isDirectory() ? files(folder, name) : [name];
  });
}
/** Remove directories left empty under `target` after stale files were deleted. */
function pruneEmpty(target, relative) {
  for (let dir = path.dirname(relative); dir !== "."; dir = path.dirname(dir)) {
    const absolute = path.join(target, dir);
    if (readdirSync(absolute).length) return;
    rmSync(absolute, { recursive: true });
  }
}
let mismatch = false;
for (const [skill, hint] of Object.entries(SKILLS)) {
  const source = path.join(ROOT, "shared", skill);
  const entries = files(source).map((relative) => [
    relative,
    readFileSync(path.join(source, relative)),
  ]);
  const known = new Set(entries.map(([relative]) => relative));
  for (const root of roots) {
    const target = path.join(root, skill);
    const generated = target.startsWith(pluginsRoot + path.sep);
    for (const [relative, baseContent] of entries) {
      const content =
        relative === "SKILL.md" && generated
          ? Buffer.from(baseContent.toString().replace("\n---\n", hint))
          : baseContent;
      const dest = path.join(target, relative);
      if (check) {
        if (!existsSync(dest) || !readFileSync(dest).equals(content)) {
          console.error(`Report skill drift: ${dest}`);
          mismatch = true;
        }
      } else {
        mkdirSync(path.dirname(dest), { recursive: true });
        writeFileSync(dest, content);
      }
    }
    // A copy is the shared source exactly: a file the source no longer has is drift.
    // Synchronizing removes it from the repository's plugin copies; a global install
    // under the user's home is reported, never deleted.
    const stale = existsSync(target)
      ? files(target).filter((relative) => !known.has(relative))
      : [];
    for (const relative of stale) {
      const dest = path.join(target, relative);
      if (check) {
        console.error(`Report skill drift: ${dest} is not in shared/${skill}`);
        mismatch = true;
      } else if (generated) {
        rmSync(dest);
        pruneEmpty(target, relative);
      } else console.warn(`Not in shared/${skill}, left in place: ${dest}`);
    }
  }
}
if (mismatch) process.exitCode = 1;
else
  console.log(
    `${check ? "Verified" : "Synchronized"} report-writer in ${roots.length} location${roots.length === 1 ? "" : "s"}.`,
  );
