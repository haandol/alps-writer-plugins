import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { commitAll, initRepo, PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const DRAFT = path.join(PLUGIN_ROOT, "scripts", "adr-draft.mjs");
const run = (dir, ...args) =>
  spawnSync(process.execPath, [DRAFT, ...args], { cwd: dir, encoding: "utf8" });

const adr = (number, title, status) =>
  `# ADR ${number}: ${title}\n\nDate: 2026-07-01\n\n## Status\n\n${status}\n\n## Purpose\n\np\n\n## Decision Drivers\n\n- a\n- b\n- c\n\n## Decision\n\nd\n\n### 대안 검토\n\n- x\n- y\n\n## Consequences\n\nok\n`;

function seed(dir) {
  initRepo(dir);
  write(
    dir,
    "docs/adr/cart/0001-cart-totals.md",
    adr("0001", "Cart totals", "Accepted (2026-07-02)"),
  );
  write(dir, "docs/adr/cart/0003-cart-limits.md", adr("0003", "Cart limits", "Proposed"));
  write(dir, "docs/tables/carts.md", "# carts\n");
  write(
    dir,
    "docs/adr/.mapping.json",
    JSON.stringify({
      categories: {
        cart: {
          feature: "Cart",
          adrs: [
            {
              path: "docs/adr/cart/0001-cart-totals.md",
              status: "Accepted (2026-07-02)",
              summary: "t",
            },
            { path: "docs/adr/cart/0003-cart-limits.md", status: "Proposed", summary: "l" },
          ],
          dependsOn: [],
        },
      },
    }),
  );
  commitAll(dir);
}

function start(dir, ...extra) {
  const result = run(
    dir,
    "init",
    "--category",
    "cart",
    "--slug",
    "cart-expiry",
    ...extra,
    "--json",
  );
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function draftAdr(init, status = "Proposed") {
  write(init.draft, init.path, adr(init.number, "Cart expiry", status));
  const file = path.join(init.draft, "docs/adr/.mapping.json");
  const mapping = JSON.parse(readFileSync(file, "utf8"));
  mapping.categories.cart.adrs.push({ path: init.path, status, summary: "expire after 30 days" });
  writeFileSync(file, JSON.stringify(mapping));
}

test("init numbers after the highest ADR, keeps gaps and copies the tree into an ignored run", () => {
  withTmp((dir) => {
    seed(dir);
    const init = start(dir, "--related", "docs/tables/carts.md");
    assert.equal(init.number, "0004");
    assert.equal(init.path, "docs/adr/cart/0004-cart-expiry.md");
    assert.ok(init.run.startsWith(path.join(dir, ".adr-review") + path.sep));
    assert.ok(existsSync(path.join(init.draft, "docs/adr/cart/0003-cart-limits.md")));
    assert.ok(existsSync(path.join(init.draft, "docs/tables/carts.md")));
    const ignored = spawnSync("git", ["check-ignore", "-q", path.join(init.run, "draft.json")], {
      cwd: dir,
    });
    assert.equal(ignored.status, 0, "the run directory is ignored");
    assert.equal(run(dir, "init", "--category", "new-area", "--json").status, 0);
    assert.equal(
      JSON.parse(run(dir, "init", "--category", "new-area", "--json").stdout).number,
      "0001",
    );
    assert.equal(run(dir, "init", "--category", "cart", "--slug", "F1-Expiry").status, 1);
    assert.equal(run(dir, "init", "--category", "../escape").status, 1);
  });
});

test("apply writes an approved draft and its index record, then lints the repository", () => {
  withTmp((dir) => {
    seed(dir);
    const init = start(dir);
    draftAdr(init);
    const check = JSON.parse(run(dir, "check", "--run", init.run, "--json").stdout);
    assert.deepEqual(check.added, [init.path]);
    assert.deepEqual(check.changed, ["docs/adr/.mapping.json"]);
    assert.equal(check.lint.ok, true, check.lint.errors.join("\n"));
    const applied = run(dir, "apply", "--run", init.run, "--json");
    assert.equal(applied.status, 0, applied.stderr);
    const result = JSON.parse(applied.stdout);
    assert.deepEqual(result.written.sort(), ["docs/adr/.mapping.json", init.path].sort());
    assert.equal(result.lint.ok, true, result.lint.errors.join("\n"));
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(mapping.categories.cart.adrs.length, 3);
  });
});

test("apply saves a new ADR the user deferred as Backlog, like a Proposed one", () => {
  withTmp((dir) => {
    seed(dir);
    const init = start(dir);
    draftAdr(init, "Backlog");
    const applied = run(dir, "apply", "--run", init.run, "--json");
    assert.equal(applied.status, 0, applied.stderr);
    const result = JSON.parse(applied.stdout);
    assert.equal(result.lint.ok, true, result.lint.errors.join("\n"));
    assert.match(readFileSync(path.join(dir, init.path), "utf8"), /## Status\n\nBacklog\n/);
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(mapping.categories.cart.adrs.find((r) => r.path === init.path)?.status, "Backlog");
  });
});

test("apply writes nothing when a target moved under it or the draft breaks the save rules", () => {
  withTmp((dir) => {
    seed(dir);
    const mappingFile = path.join(dir, "docs/adr/.mapping.json");
    const before = readFileSync(mappingFile, "utf8");

    const accepted = start(dir);
    draftAdr(accepted, "Accepted (2026-07-03)");
    const notProposed = run(dir, "apply", "--run", accepted.run);
    assert.equal(notProposed.status, 1);
    assert.match(
      notProposed.stderr,
      /a new ADR is saved as Proposed, or as Backlog when the user asked to defer it/,
    );

    const occupied = start(dir);
    draftAdr(occupied);
    write(dir, occupied.path, "someone else's ADR\n");
    const taken = run(dir, "apply", "--run", occupied.run);
    assert.equal(taken.status, 1);
    assert.match(taken.stderr, /is occupied in the repository/);
    assert.equal(readFileSync(path.join(dir, occupied.path), "utf8"), "someone else's ADR\n");

    const edited = start(dir, "--related", "docs/tables/carts.md");
    write(edited.draft, "docs/tables/carts.md", "# carts (draft)\n");
    write(dir, "docs/tables/carts.md", "# carts (edited meanwhile)\n");
    const stale = run(dir, "apply", "--run", edited.run);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /changed in the repository since the draft started/);

    const linked = start(dir);
    symlinkSync(
      path.join(dir, "docs/tables/carts.md"),
      path.join(linked.draft, "docs/adr/cart/link.md"),
    );
    assert.match(run(dir, "apply", "--run", linked.run).stderr, /independent copies, never links/);

    assert.match(run(dir, "apply", "--run", start(dir).run).stderr, /the draft changes nothing/);
    assert.equal(readFileSync(mappingFile, "utf8"), before);

    const orphaned = start(dir);
    draftAdr(orphaned);
    rmSync(mappingFile);
    const noIndex = run(dir, "apply", "--run", orphaned.run);
    assert.equal(noIndex.status, 1);
    assert.match(noIndex.stderr, /was removed from the repository since the draft started/);
    assert.equal(existsSync(mappingFile), false);
  });
});
