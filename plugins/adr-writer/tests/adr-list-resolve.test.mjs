import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { listAdrs, renderAdrList, resolveAdrTarget } from "../scripts/adr-search.mjs";
import { PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const SEARCH = path.join(PLUGIN_ROOT, "scripts", "adr-search.mjs");

function seed(dir) {
  const records = {
    "identity/login": ["0001-email-signup.md", "Proposed", "Email signup"],
    cart: ["0003-cart-totals.md", "Accepted (2026-07-01)", "Cart totals"],
    "billing/login": ["0001-billing-login.md", "Proposed", "Billing login"],
  };
  const categories = {};
  for (const [key, [name, status, title]] of Object.entries(records)) {
    const file = `docs/adr/${key}/${name}`;
    write(dir, file, `# ADR: ${title}\n\n## Status\n\n${status}\n\n## Decision\n\nText.\n`);
    categories[key] = { adrs: [{ path: file, status, summary: title }], dependsOn: [] };
  }
  write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories }, null, 2));
}

test("list returns registered decisions with their body Status, optionally one Status", () => {
  withTmp((dir) => {
    seed(dir);
    const proposed = listAdrs({ root: dir, status: "Proposed" });
    assert.equal(proposed.indexed, true);
    assert.deepEqual(
      proposed.results.map((d) => d.category),
      ["identity/login", "billing/login"],
    );
    assert.equal(listAdrs({ root: dir }).total, 3);
    assert.deepEqual(
      listAdrs({ root: dir, status: "Accepted" }).results.map((d) => d.path),
      ["docs/adr/cart/0003-cart-totals.md"],
    );
    assert.match(renderAdrList(proposed), /1\. identity\/login — ADR: Email signup/);
    assert.throws(() => listAdrs({ root: dir, status: "Done" }), /--status must be one of/);
  });
});

test("without an index, list walks the decision files recursively, two-segment folders included", () => {
  withTmp((dir) => {
    seed(dir);
    unlinkSync(path.join(dir, "docs/adr/.mapping.json"));
    const result = listAdrs({ root: dir, status: "Proposed" });
    assert.equal(result.indexed, false);
    assert.deepEqual(result.results.map((d) => d.category).sort(), [
      "billing/login",
      "identity/login",
    ]);
  });
});

test("resolve takes a category key, an unambiguous last segment, a path or a renumbered title", () => {
  withTmp((dir) => {
    seed(dir);
    const resolve = (target) => resolveAdrTarget({ root: dir, target });
    assert.equal(resolve("cart").category, "cart");
    assert.equal(resolve("identity/login").kind, "category");
    assert.deepEqual(resolve("login"), {
      kind: "ambiguous",
      target: "login",
      candidates: ["identity/login", "billing/login"],
    });
    assert.equal(resolve("docs/adr/cart/0003-cart-totals.md").kind, "path");
    const moved = resolve("docs/adr/cart/0007-cart-totals.md");
    assert.equal(moved.kind, "moved");
    assert.equal(moved.via, "title");
    assert.equal(moved.path, "docs/adr/cart/0003-cart-totals.md");
    assert.equal(resolve("docs/adr/cart/0001-gone.md").kind, "not-found");
    assert.equal(resolve("unknown").kind, "not-found");
  });
});

test("the CLI keeps one mode per call and exits by outcome", () => {
  withTmp((dir) => {
    seed(dir);
    const run = (...args) =>
      spawnSync(process.execPath, [SEARCH, ...args, "--root", dir], { encoding: "utf8" });
    const list = run("--list", "--status", "Proposed", "--json");
    assert.equal(list.status, 0, list.stderr);
    assert.equal(JSON.parse(list.stdout).total, 2);
    assert.equal(run("--resolve", "login").status, 3);
    assert.equal(run("--resolve", "nothing").status, 1);
    assert.equal(run("--resolve", "cart").status, 0);
    assert.equal(run("--list", "--query", "cart").status, 2);
    assert.equal(run("--status", "Proposed", "--query", "cart").status, 2);
  });
});

test("a Backlog decision is listed with its Status and is one Status filter value", () => {
  withTmp((dir) => {
    seed(dir);
    const file = "docs/adr/cart/0004-cart-gift-wrap.md";
    write(dir, file, "# ADR: Gift wrap\n\n## Status\n\nBacklog\n\n## Decision\n\nWrap gifts.\n");
    const { categories } = JSON.parse(
      readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"),
    );
    categories.cart.adrs.push({ path: file, status: "Backlog", summary: "Gift wrap" });
    write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories }, null, 2));

    const all = listAdrs({ root: dir });
    assert.equal(all.total, 4);
    assert.equal(all.results.find((d) => d.path === file)?.status, "Backlog");
    assert.deepEqual(
      listAdrs({ root: dir, status: "Backlog" }).results.map((d) => d.path),
      [file],
    );
    assert.equal(listAdrs({ root: dir, status: "Proposed" }).total, 2);
    const found = spawnSync(
      process.execPath,
      [SEARCH, "--query", "gift wrap", "--json", "--root", dir],
      { encoding: "utf8" },
    );
    assert.equal(found.status, 0, found.stderr);
    assert.match(found.stdout, /"status": ?"Backlog"/);
  });
});
