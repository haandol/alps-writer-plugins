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
  has(IMPL, "before this command's first write (ADR, index, code or tests)");
  has(
    IMPL,
    "On the default branch, create a new branch from the current commit in its own worktree and make every change there",
  );
  has(IMPL, "On any other branch or worktree, continue there.");
  has(IMPL, "An explicit user request to work in place wins.");
});

test("uncommitted changes on the default branch are asked about once and left alone until answered", () => {
  has(IMPL, "list them and ask once whether to bring them into the new worktree or leave them");
  has(IMPL, "Until answered, do not move, discard or commit them.");
});

test("each verified logical unit is committed locally, without bypassing hooks or publishing", () => {
  has(IMPL, "Commit locally after each verified logical unit");
  has(IMPL, "do not start the next unit with verified work uncommitted");
  has(IMPL, "never bypass hooks or rewrite commits");
  has(
    IMPL,
    "Push, pull requests, merges and branch or worktree removal happen only on the user's request.",
  );
  has(IMPL, "These commits are not the change unit");
});

test("work continues in place, with the reason and fix, when git cannot isolate or commit", () => {
  has(
    IMPL,
    "Outside git, or when a worktree or commit is impossible, say why and how to fix it, and continue in place.",
  );
});

test("the wrap-up commits the Status transition and names the branch, worktree, commits and next step", () => {
  has(COMPLETION, "Commit the transition as its own logical unit");
  has(COMPLETION, "Name the branch, the worktree path, this run's commits and the next step");
});
