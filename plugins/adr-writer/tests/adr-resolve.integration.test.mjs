import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAdrTarget } from "../scripts/adr-search.mjs";
import { commitAll, git, initRepo, withTmp, write } from "./helpers.mjs";

test("resolve follows git rename history when a renumber also changed the title", () => {
  withTmp((dir) => {
    initRepo(dir);
    write(dir, "docs/adr/cart/0003-cart-totals.md", "# Cart totals\n\n## Status\n\nProposed\n");
    commitAll(dir, "add");
    git(dir, ["mv", "docs/adr/cart/0003-cart-totals.md", "docs/adr/cart/0001-cart-totals.md"]);
    commitAll(dir, "renumber");
    git(dir, ["mv", "docs/adr/cart/0001-cart-totals.md", "docs/adr/cart/0001-basket-totals.md"]);
    commitAll(dir, "retitle");
    const moved = resolveAdrTarget({ root: dir, target: "docs/adr/cart/0003-cart-totals.md" });
    // The title no longer matches on disk, so only git's renames can find it.
    assert.equal(moved.kind, "moved");
    assert.equal(moved.via, "git");
    assert.equal(moved.path, "docs/adr/cart/0001-basket-totals.md");
  });
});
