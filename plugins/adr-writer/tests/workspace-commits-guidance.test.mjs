// The workspace and commit instructions /adr-impl follows by instruction. Each test
// keeps one short anchor for a rule; what an agent does with it is judged by the
// evals, and git itself enforces nothing here.
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { has } from "./helpers.mjs";

const ADR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ADR, rel), "utf8");
const IMPL = read("skills/adr-impl/SKILL.md");
const COMPLETION = read("skills/adr-impl/references/completion.md");

test("implementation starting on the default branch moves to a new branch worktree before its first write", () => {
  has(IMPL, "before the first write (ADR, index, code or tests)");
});

test("uncommitted changes on the default branch are asked about once and left alone until answered", () => {
  has(
    IMPL,
    "before creating the worktree list them and ask once whether to bring them into it or leave them",
  );
});

test("each verified logical unit is committed locally, without bypassing hooks or publishing", () => {
  has(IMPL, "Commit locally after each verified logical unit");
  has(IMPL, "a refactor pass, the Status transition");
  has(IMPL, "do not start the next unit with verified work uncommitted");
  has(IMPL, "never bypass hooks or rewrite commits");
  has(
    IMPL,
    "Push, pull requests, merges and branch or worktree removal happen only on the user's request.",
  );
  has(IMPL, "These commits are not the change unit");
});

test("the wrap-up names the branch, worktree, commits and next step", () => {
  has(COMPLETION, "Name the branch, the worktree path, this run's commits and the next step");
});
