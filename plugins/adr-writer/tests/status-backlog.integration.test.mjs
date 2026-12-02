// status-backlog.integration.test.mjs — deferring a Proposed ADR to Backlog consults
// the committed history of the ADR file, so these cases need git.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { STATUS_TRANSITION, commitAll, git, initRepo, mkTmp, withTmp, write } from "./helpers.mjs";

const CART = "docs/adr/cart/0001-cart.md";

/** A one-ADR project whose body and index agree on `status`, at `file`. */
function seed(dir, status, file = CART) {
  write(dir, file, `# ADR 0001: cart\n\n## Status\n\n${status}\n`);
  const categories = { cart: { adrs: [{ path: file, status, summary: "cart" }], dependsOn: [] } };
  write(dir, "docs/adr/.mapping.json", `${JSON.stringify({ categories }, null, 2)}\n`);
}

const defer = (dir, file = CART) =>
  spawnSync(process.execPath, [STATUS_TRANSITION, file, "Backlog", "--root", dir], {
    cwd: dir,
    encoding: "utf8",
  });

const snapshot = (dir, file = CART) => [
  readFileSync(path.join(dir, file), "utf8"),
  readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"),
];

test("a Proposed ADR that was never Accepted is deferred to Backlog, in git or outside it", () => {
  // Outside version control there is no history to consult.
  withTmp((dir) => {
    seed(dir, "Proposed");
    const result = defer(dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(snapshot(dir)[0], /## Status\n\nBacklog\n/);
  });
  // A committed history of Proposed only, and an ADR not committed yet.
  for (const commit of [true, false])
    withTmp((dir) => {
      initRepo(dir);
      seed(dir, "Proposed");
      if (commit) commitAll(dir);
      const result = defer(dir);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(
        JSON.parse(snapshot(dir)[1]).categories.cart.adrs[0].status,
        "Backlog",
        `committed: ${commit}`,
      );
    });
});

test("a Proposed ADR that was Accepted before is not deferred, even after a rename", () => {
  for (const rename of [false, true])
    withTmp((dir) => {
      initRepo(dir);
      const old = "docs/adr/cart/0001-old-cart.md";
      seed(dir, "Accepted (2026-07-01)", rename ? old : CART);
      commitAll(dir, "accept");
      const accepted = git(dir, ["rev-parse", "--short", "HEAD"]).trim();
      if (rename) renameSync(path.join(dir, old), path.join(dir, CART));
      seed(dir, "Proposed");
      commitAll(dir, "reopen");
      const before = snapshot(dir);
      const result = defer(dir);
      assert.equal(result.status, 1, `rename: ${rename}`);
      assert.match(result.stderr, /refusing Backlog because this ADR was Accepted before/);
      assert.match(result.stderr, new RegExp(`commit ${accepted}`));
      assert.match(result.stderr, /Finish it with \/adr-impl, or deprecate or supersede it/);
      assert.match(result.stderr, /Nothing was written/);
      assert.deepEqual(snapshot(dir), before);
    });
});

test("a shallow clone cannot show the history, so deferral waits for the full history", () => {
  withTmp((source) => {
    initRepo(source);
    seed(source, "Accepted (2026-07-01)");
    commitAll(source, "accept");
    seed(source, "Proposed");
    commitAll(source, "reopen");
    const clone = path.join(mkTmp(), "clone");
    git(source, ["clone", "-q", "--depth", "1", `file://${source}`, clone]);
    const before = snapshot(clone);
    const result = defer(clone);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /this clone is shallow/);
    assert.match(result.stderr, /git fetch --unshallow/);
    assert.deepEqual(snapshot(clone), before);
  });
});

/** A repository whose committed history records Accepted, then Proposed again. */
function reopened(dir) {
  initRepo(dir);
  seed(dir, "Accepted (2026-07-01)");
  commitAll(dir, "accept");
  seed(dir, "Proposed");
  commitAll(dir, "reopen");
}

test("deferral is refused when the repository's history cannot be read", () => {
  // Each case breaks a repository whose history records Accepted; the returned
  // environment is the one the deferral runs with.
  const cases = {
    "a missing object": (dir) => {
      const blob = git(dir, ["rev-parse", `HEAD~1:${CART}`]).trim();
      rmSync(path.join(dir, ".git", "objects", blob.slice(0, 2), blob.slice(2)));
      return {};
    },
    "a repository git cannot open": (dir) => {
      writeFileSync(path.join(dir, ".git", "HEAD"), "garbage\n");
      return {};
    },
    "no git executable": () => ({ PATH: "/nonexistent" }),
  };
  for (const [name, breakIt] of Object.entries(cases))
    withTmp((dir) => {
      reopened(dir);
      const env = { ...process.env, ...breakIt(dir) };
      const before = snapshot(dir);
      const result = spawnSync(
        process.execPath,
        [STATUS_TRANSITION, CART, "Backlog", "--root", dir],
        {
          cwd: dir,
          encoding: "utf8",
          env,
        },
      );
      assert.equal(result.status, 1, `${name}: ${result.stderr}`);
      assert.match(result.stderr, /history could not be read/, name);
      assert.match(result.stderr, /repair the repository and retry\. Nothing was written\./, name);
      assert.deepEqual(snapshot(dir), before, name);
    });
});

test("a staged rename of a once-Accepted ADR is followed to its old path", () => {
  withTmp((dir) => {
    initRepo(dir);
    const old = "docs/adr/cart/0003-cart.md";
    seed(dir, "Accepted (2026-07-01)", old);
    commitAll(dir, "accept");
    const accepted = git(dir, ["rev-parse", "--short", "HEAD"]).trim();
    git(dir, ["mv", old, CART]);
    seed(dir, "Proposed");
    git(dir, ["add", "-A"]);
    const before = snapshot(dir);
    const result = defer(dir);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, new RegExp(`Accepted before \\(commit ${accepted}\\)`));
    assert.deepEqual(snapshot(dir), before);
  });
});

test("an Accepted Status recorded only by a merge resolution names that merge", () => {
  withTmp((dir) => {
    initRepo(dir);
    seed(dir, "Proposed");
    commitAll(dir, "propose");
    const main = git(dir, ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
    git(dir, ["checkout", "-q", "-b", "side"]);
    seed(dir, "Deprecated (2026-06-01)");
    commitAll(dir, "side");
    git(dir, ["checkout", "-q", main]);
    seed(dir, "Superseded by [ADR 0002](0002-cart.md)");
    commitAll(dir, "main");
    // Both branches changed the Status line; the merge resolves it to Accepted.
    spawnSync("git", ["merge", "-q", "side"], { cwd: dir, encoding: "utf8" });
    seed(dir, "Accepted (2026-07-01)");
    commitAll(dir, "merge");
    const merge = git(dir, ["rev-parse", "--short", "HEAD"]).trim();
    seed(dir, "Proposed");
    commitAll(dir, "reopen");
    const result = defer(dir);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, new RegExp(`Accepted before \\(commit ${merge}\\)`));
  });
});

test("a malformed Accepted Status in the history still refuses deferral; prose that starts with the word does not", () => {
  for (const accepted of ["Accepted", "Accepted 2026-07-01", "Accepted (2026-07-01) — F1"])
    withTmp((dir) => {
      initRepo(dir);
      seed(dir, accepted);
      commitAll(dir, "accept");
      seed(dir, "Proposed");
      commitAll(dir, "reopen");
      const before = snapshot(dir);
      const result = defer(dir);
      assert.equal(result.status, 1, accepted);
      assert.match(
        result.stderr,
        /refusing Backlog because this ADR was Accepted before \(commit [0-9a-f]+\)/,
      );
      assert.deepEqual(snapshot(dir), before, `${accepted}: nothing is written`);
    });
  withTmp((dir) => {
    initRepo(dir);
    seed(dir, "Proposed");
    write(
      dir,
      CART,
      `${readFileSync(path.join(dir, CART), "utf8")}\n## Decision\n\nAccepted alternatives are listed below.\n`,
    );
    commitAll(dir);
    const result = defer(dir);
    assert.equal(result.status, 0, result.stderr);
  });
});
