import assert from "node:assert/strict";
import { test } from "node:test";
import { rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { treeFingerprint } from "../scripts/review-changes.mjs";
import { commitAll, git, initRepo, withTmp, write } from "./helpers.mjs";

test("the working-tree fingerprint changes only with the selected paths' contents", () => {
  withTmp((dir) => {
    initRepo(dir);
    write(dir, "src/a.mjs", "a\n");
    write(dir, "docs/b.md", "b\n");
    write(dir, ".gitignore", "out/\n");
    commitAll(dir);
    const all = () => treeFingerprint([], dir).fingerprint;
    const src = () => treeFingerprint(["src"], dir).fingerprint;
    const [allBefore, srcBefore] = [all(), src()];
    assert.equal(all(), allBefore);
    write(dir, "out/trace.zip", "ignored output");
    assert.equal(all(), allBefore);
    write(dir, "docs/b.md", "changed\n");
    assert.notEqual(all(), allBefore);
    assert.equal(src(), srcBefore);
    write(dir, "src/new.mjs", "untracked\n");
    const withUntracked = src();
    assert.notEqual(withUntracked, srcBefore);
    git(dir, ["add", "src/new.mjs"]);
    assert.equal(src(), withUntracked, "staging the same content keeps the fingerprint");
    rmSync(path.join(dir, "src/a.mjs"));
    assert.notEqual(src(), withUntracked);
    writeFileSync(path.join(dir, "src/a.mjs"), "a\n");
    assert.equal(src(), withUntracked);
    const objects = () => git(dir, ["count-objects"]).trim();
    const before = objects();
    write(dir, "src/another.mjs", "never written as a Git object\n");
    src();
    assert.equal(objects(), before, "fingerprinting writes no Git objects");
  });
});

test("the fingerprint reads skip-worktree files and symlink targets", () => {
  withTmp((dir) => {
    initRepo(dir);
    write(dir, "src/a.mjs", "a\n");
    symlinkSync("a.mjs", path.join(dir, "src/link.mjs"));
    commitAll(dir);
    const first = treeFingerprint(["src"], dir).fingerprint;
    git(dir, ["update-index", "--skip-worktree", "src/a.mjs"]);
    write(dir, "src/a.mjs", "changed but hidden from git status\n");
    const hidden = treeFingerprint(["src"], dir).fingerprint;
    assert.notEqual(hidden, first);
    rmSync(path.join(dir, "src/link.mjs"));
    symlinkSync("other.mjs", path.join(dir, "src/link.mjs"));
    assert.notEqual(treeFingerprint(["src"], dir).fingerprint, hidden);
  });
});
