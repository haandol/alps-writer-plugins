// The ADR index is derived from disk: an ADR registers by its file, Status and
// summary come from its body, and .mapping.json keeps category metadata only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import {
  bodySummary,
  deriveAdrIndex,
  discoverAdrs,
  hasLegacyAdrs,
  metadataOnly,
  scopeIndex,
  setBodySummary,
  withDiskAdrs,
} from "../scripts/adr-index.mjs";
import { PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

const INDEX = path.join(PLUGIN_ROOT, "scripts/adr-index.mjs");
const adr = (title, status, summary) =>
  `# ADR 0001: ${title}\n\nDate: 2026-12-01\n${summary ? `\nSummary: ${summary}\n` : ""}\n## Status\n\n${status}\n\n## Decision\n\nd\n`;

test("discoverAdrs registers every NNNN file of a category folder with its body Status and summary", () => {
  withTmp((dir) => {
    write(dir, "docs/adr/cart/0001-totals.md", adr("Totals", "Accepted (2026-12-02)", "Sum."));
    write(dir, "docs/adr/cart/checkout/0002-pay.md", adr("Pay", "Proposed"));
    write(dir, "docs/adr/cart/decision-log.md", "# Log\n");
    write(dir, "docs/adr/0001-root-rule.md", adr("Root", "Proposed"));
    write(dir, "docs/adr/.hidden/0001-x.md", adr("Hidden", "Proposed"));
    assert.deepEqual(discoverAdrs("docs/adr", dir), [
      {
        category: "cart",
        path: "docs/adr/cart/0001-totals.md",
        status: "Accepted (2026-12-02)",
        summary: "Sum.",
      },
      {
        category: "cart/checkout",
        path: "docs/adr/cart/checkout/0002-pay.md",
        status: "Proposed",
        summary: null,
      },
    ]);
  });
});

test("a linked ADR file is registered, but its text is read only inside the ADR directory", () => {
  withTmp((dir) => {
    const outside = write(dir, "outside.md", adr("Secret", "Accepted (2026-12-02)", "leak"));
    write(dir, "docs/adr/cart/0001-real.md", adr("Real", "Proposed", "Real."));
    symlinkSync(outside, path.join(dir, "docs/adr/cart/0002-out.md"));
    symlinkSync(
      path.join(dir, "docs/adr/cart/0001-real.md"),
      path.join(dir, "docs/adr/cart/0003-in.md"),
    );
    const found = Object.fromEntries(discoverAdrs("docs/adr", dir).map((a) => [a.path, a]));
    assert.equal(found["docs/adr/cart/0002-out.md"].status, null);
    assert.equal(found["docs/adr/cart/0002-out.md"].summary, null);
    assert.equal(found["docs/adr/cart/0003-in.md"].summary, "Real.");
  });
});

test("deriveAdrIndex overlays disk ADRs on metadata; a legacy record supplies only a missing summary", () => {
  const mapping = {
    categories: {
      cart: {
        feature: "Cart",
        dependsOn: [],
        adrs: [
          { path: "docs/adr/cart/0001-a.md", status: "Accepted (2020-01-01)", summary: "legacy a" },
          { path: "docs/adr/cart/0009-gone.md", status: "Proposed", summary: "gone" },
        ],
      },
      empty: { feature: "Empty" },
    },
  };
  const derived = deriveAdrIndex(mapping, [
    { category: "cart", path: "docs/adr/cart/0001-a.md", status: "Proposed", summary: null },
    { category: "cart", path: "docs/adr/cart/0002-b.md", status: "Proposed", summary: "body b" },
    { category: "loose", path: "docs/adr/loose/0001-c.md", status: "Backlog", summary: null },
  ]);
  assert.deepEqual(derived.categories.cart, {
    feature: "Cart",
    dependsOn: [],
    adrs: [
      { path: "docs/adr/cart/0001-a.md", status: "Proposed", summary: "legacy a" },
      { path: "docs/adr/cart/0002-b.md", status: "Proposed", summary: "body b" },
    ],
  });
  assert.deepEqual(derived.categories.empty, { feature: "Empty", adrs: [] });
  assert.deepEqual(derived.categories.loose, {
    adrs: [{ path: "docs/adr/loose/0001-c.md", status: "Backlog" }],
  });
  assert.deepEqual(mapping.categories.empty, { feature: "Empty" }, "the input is not mutated");
  assert.deepEqual(metadataOnly(derived).categories, {
    cart: { feature: "Cart", dependsOn: [] },
    empty: { feature: "Empty" },
  });
});

test("adding an ADR to a category edits no shared file: the index lists it from disk", () => {
  withTmp((dir) => {
    const meta = `${JSON.stringify({ categories: { cart: { feature: "Cart", dependsOn: [] } } })}\n`;
    const index = write(dir, "docs/adr/.mapping.json", meta);
    write(dir, "docs/adr/cart/0001-a.md", adr("A", "Proposed", "A."));
    write(dir, "docs/adr/cart/0002-b.md", adr("B", "Proposed", "B."));
    const derived = withDiskAdrs(JSON.parse(meta), { adrDir: "docs/adr", root: dir });
    assert.deepEqual(
      derived.categories.cart.adrs.map((r) => r.summary),
      ["A.", "B."],
    );
    assert.equal(readFileSync(index, "utf8"), meta);
  });
});

test("a scoped list reads only the named categories and those nested under them", () => {
  const index = {
    categories: { media: {}, "media/upload": {}, mediation: {}, cart: {} },
  };
  assert.deepEqual(Object.keys(scopeIndex(index, ["media"]).categories), ["media", "media/upload"]);
  assert.equal(scopeIndex(index, []), index, "no keys keep the whole index");
  withTmp((dir) => {
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({ categories: { cart: { feature: "Cart" }, media: { feature: "Media" } } }),
    );
    write(dir, "docs/adr/cart/0001-a.md", adr("A", "Proposed", "A."));
    write(dir, "docs/adr/media/0001-m.md", adr("M", "Proposed", "M."));
    const run = spawnSync("bun", [INDEX, "list", "--category", "cart/"], {
      cwd: dir,
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    const listed = JSON.parse(run.stdout).categories;
    assert.deepEqual(Object.keys(listed), ["cart"]);
    assert.deepEqual(
      listed.cart.adrs.map((r) => [r.path, r.status, r.summary]),
      [["docs/adr/cart/0001-a.md", "Proposed", "A."]],
    );
  });
});

test("the Summary line is read from and written to the header block only", () => {
  assert.equal(bodySummary("# T\n\nSummary: one\n\n## Status\n\nProposed\n"), "one");
  assert.equal(bodySummary("# T\n\n## Decision\n\nSummary: not a header line\n"), null);
  assert.equal(
    setBodySummary("# T\n\nDate: 2026-01-01\n\n## Status\n", "new"),
    "# T\n\nDate: 2026-01-01\n\nSummary: new\n\n## Status\n",
  );
  assert.equal(
    setBodySummary("# T\r\n\r\nSummary: old\r\n\r\n## Status\r\n", "new"),
    "# T\r\n\r\nSummary: new\r\n\r\n## Status\r\n",
  );
  assert.throws(() => setBodySummary("# T\n", "two\nlines"), /one line/);
});

test("migrate moves legacy summaries into the bodies, drops the lists, and is idempotent", () => {
  withTmp((dir) => {
    write(dir, "docs/adr/cart/0001-a.md", adr("A", "Proposed"));
    write(dir, "docs/adr/cart/0002-b.md", adr("B", "Proposed", "body wins"));
    write(
      dir,
      "docs/adr/.mapping.json",
      JSON.stringify({
        categories: {
          cart: {
            feature: "Cart",
            dependsOn: [],
            adrs: [
              { path: "docs/adr/cart/0001-a.md", status: "Proposed", summary: "from index" },
              { path: "docs/adr/cart/0002-b.md", status: "Proposed", summary: "stale" },
            ],
          },
        },
      }),
    );
    const run = (...args) =>
      spawnSync(process.execPath, [INDEX, "migrate", ...args], { cwd: dir, encoding: "utf8" });
    const check = run("--check");
    assert.equal(check.status, 1, check.stdout);
    assert.match(check.stdout, /Migration pending: 1 ADR summary/);
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(hasLegacyAdrs(mapping), false);
    assert.deepEqual(mapping.categories.cart, { feature: "Cart", dependsOn: [] });
    assert.equal(
      bodySummary(readFileSync(path.join(dir, "docs/adr/cart/0001-a.md"), "utf8")),
      "from index",
    );
    assert.equal(
      bodySummary(readFileSync(path.join(dir, "docs/adr/cart/0002-b.md"), "utf8")),
      "body wins",
    );
    const before = readFileSync(path.join(dir, "docs/adr/cart/0001-a.md"), "utf8");
    const second = run();
    assert.equal(second.status, 0);
    assert.match(second.stdout, /nothing to migrate/);
    assert.equal(readFileSync(path.join(dir, "docs/adr/cart/0001-a.md"), "utf8"), before);
    assert.equal(run("--check").status, 0);
  });
});
