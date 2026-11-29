import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  dependsOnCycles,
  prerequisiteGate,
  prerequisiteGateLines,
  statusDateError,
  statusKind,
  statusTransitionError,
} from "../scripts/adr-lint-lib.mjs";
import { PLUGIN_ROOT, STATUS_TRANSITION, withTmp, write } from "./helpers.mjs";

const PREREQUISITES = path.join(PLUGIN_ROOT, "scripts", "adr-prerequisites.mjs");
const today = () => new Date().toLocaleDateString("sv-SE");

// An index whose ADR files all exist and whose bodies agree with it, unless overridden.
function gateOver(categories, { missing = [], bodies = {} } = {}) {
  const mapping = { categories };
  const statusOfRecord = new Map(
    Object.values(categories).flatMap((entry) =>
      (entry.adrs ?? []).map((record) => [record.path, record.status]),
    ),
  );
  return (targets) =>
    prerequisiteGate(mapping, targets, {
      adrExists: (file) => statusOfRecord.has(file) && !missing.includes(file),
      statusOf: (file) => (file in bodies ? bodies[file] : statusOfRecord.get(file)),
    });
}

const entry = (key, status, dependsOn) => ({
  adrs: [{ path: `docs/adr/${key}/0001-${key.replace(/\//g, "-")}.md`, status, summary: key }],
  ...(dependsOn === undefined ? {} : { dependsOn }),
});

test("prerequisite gate orders the transitive prerequisites deepest first, whatever the input order", () => {
  const gate = gateOver({
    checkout: entry("checkout", "Proposed", ["cart"]),
    cart: entry("cart", "Proposed", ["identity/login"]),
    "identity/login": entry("identity/login", "Accepted (2026-07-01)", []),
  });
  for (const targets of [
    ["checkout", "identity/login", "cart"],
    ["cart", "checkout"],
  ]) {
    const result = gate(targets);
    assert.equal(result.state, "ready");
    assert.deepEqual(result.order.slice(-2), ["cart", "checkout"]);
    assert.deepEqual(result.toImplement, ["cart", "checkout"]);
  }
  const single = gate(["checkout"]);
  assert.equal(single.state, "blocked");
  assert.deepEqual(single.proposed, ["cart"]);
  assert.deepEqual(single.order, ["identity/login", "cart", "checkout"]);
  assert.ok(
    prerequisiteGateLines(single).some((line) => line.includes("`cart` is Proposed")),
    "the blocked prerequisite is named",
  );
});

test("prerequisite gate tells undeclared, empty and missing dependency records apart", () => {
  const gate = gateOver({
    loose: entry("loose", "Proposed"),
    none: entry("none", "Proposed", []),
  });
  assert.deepEqual(
    gate(["loose", "none", "ghost"]).targets.map((t) => t.declared),
    ["undeclared", "empty", "no-entry"],
  );
  assert.equal(gate(["ghost"]).state, "skipped");
  const invalid = gateOver({ odd: { ...entry("odd", "Proposed"), dependsOn: "cart" } })(["odd"]);
  assert.equal(invalid.targets[0].declared, "invalid");
  assert.equal(invalid.state, "repair");
  const noIndex = prerequisiteGate(null, ["cart"], {
    adrExists: () => false,
    statusOf: () => null,
  });
  assert.equal(noIndex.state, "skipped");
  assert.equal(noIndex.targets[0].declared, "no-mapping");
  const lines = prerequisiteGateLines(gate(["loose"]));
  assert.ok(lines.some((line) => line.includes("dependsOn is not declared")));
});

test("prerequisite gate stops at a dangling hop and names the path that reached it", () => {
  const missingFile = "docs/adr/cart/0001-cart.md";
  const gate = gateOver(
    {
      checkout: entry("checkout", "Proposed", ["cart", "payments"]),
      cart: entry("cart", "Accepted (2026-07-01)", ["identity/login"]),
    },
    { missing: [missingFile] },
  );
  const result = gate(["checkout"]);
  assert.equal(result.state, "repair");
  assert.deepEqual(
    result.dangling.map((d) => [d.category, d.reason, d.via]),
    [
      ["cart", "no-adr-file", ["checkout", "cart"]],
      ["payments", "no-entry", ["checkout", "payments"]],
    ],
  );
  // The walk cannot read past a dangling node.
  assert.equal(result.categories["identity/login"], undefined);
});

test("prerequisite gate names cycle members, mismatched records and retired-only prerequisites", () => {
  const cyclic = gateOver({
    cart: entry("cart", "Proposed", ["checkout"]),
    checkout: entry("checkout", "Proposed", ["cart"]),
    solo: entry("solo", "Proposed", ["solo"]),
  });
  assert.deepEqual(cyclic(["cart"]).cycles, [["cart", "checkout"]]);
  assert.deepEqual(cyclic(["solo"]).cycles, [["solo"]]);
  assert.equal(cyclic(["cart"]).state, "repair");

  const retired = gateOver(
    {
      checkout: entry("checkout", "Proposed", ["legacy", "cart"]),
      legacy: entry("legacy", "Deprecated (2026-01-01)", []),
      cart: entry("cart", "Accepted (2026-07-01)", []),
    },
    { bodies: { "docs/adr/cart/0001-cart.md": "Proposed" } },
  );
  const result = retired(["checkout"]);
  assert.equal(result.state, "repair");
  assert.deepEqual(result.noCurrent, ["legacy"]);
  assert.deepEqual(
    result.mismatches.map((m) => [m.path, m.body, m.index]),
    [["docs/adr/cart/0001-cart.md", "Proposed", "Accepted (2026-07-01)"]],
  );
});

test("dependsOn cycles are reported as their strongly connected groups", () => {
  const mapping = {
    categories: {
      a: { dependsOn: ["b"] },
      b: { dependsOn: ["c"] },
      c: { dependsOn: ["a"] },
      d: { dependsOn: ["a"] },
      e: { dependsOn: ["e"] },
    },
  };
  assert.deepEqual(dependsOnCycles(mapping), [["a", "b", "c"]]);
});

test("the Status lifecycle allows only the transitions of the state diagram", () => {
  const allowed = [
    ["Proposed", "Accepted (2026-07-01)"],
    ["Proposed", "Deprecated (2026-08-01)"],
    ["Proposed", "Superseded by [ADR 0002](0002-next.md)"],
    ["Accepted (2026-07-01)", "Proposed"],
    ["Accepted (2026-07-01)", "Deprecated (2026-08-01)"],
    ["Accepted (2026-07-01)", "Superseded by [ADR 0002](0002-next.md)"],
    ["Proposed", "Proposed"],
    ["Accepted (2026-07-01)", "Accepted (2026-07-01)"],
    ["Implemented", "Proposed"],
  ];
  for (const [from, to] of allowed)
    assert.equal(statusTransitionError(from, to), null, `${from} → ${to}`);
  const refused = [
    ["Accepted (2026-07-01)", "Accepted (2026-07-02)", /re-dating is not a transition/],
    ["Deprecated (2026-08-01)", "Proposed", /is final/],
    ["Superseded by [ADR 0002](0002-next.md)", "Accepted (2026-08-01)", /is final/],
    ["Implemented", "Accepted (2026-08-01)", /transition it to Proposed first/],
  ];
  for (const [from, to, reason] of refused)
    assert.match(statusTransitionError(from, to) ?? "", reason, `${from} → ${to}`);
  assert.equal(statusKind("Superseded by [ADR 0002](0002-next.md)"), "Superseded");
  assert.equal(statusKind("Done"), null);
});

test("a dated Status must be a calendar day no later than tomorrow", () => {
  assert.equal(statusDateError("Accepted (2026-02-28)", "2026-03-01"), null);
  assert.equal(statusDateError("Accepted (2026-03-02)", "2026-03-01"), null);
  assert.match(statusDateError("Accepted (2026-02-30)", "2026-03-01"), /not a calendar date/);
  assert.match(statusDateError("Deprecated (2026-03-03)", "2026-03-01"), /later than today/);
  assert.equal(statusDateError("Proposed", "2026-03-01"), null);
});

function seedProject(dir) {
  const adrs = {
    cart: ["docs/adr/cart/0001-cart.md", "Proposed", ["identity/login"]],
    checkout: ["docs/adr/checkout/0001-checkout.md", "Proposed", ["cart"]],
    "identity/login": ["docs/adr/identity/login/0001-login.md", "Accepted (2026-07-01)", []],
  };
  const categories = {};
  for (const [key, [file, status, dependsOn]] of Object.entries(adrs)) {
    write(dir, file, `# ADR 0001: ${key}\n\n## Status\n\n${status}\n`);
    categories[key] = { adrs: [{ path: file, status, summary: key }], dependsOn };
  }
  write(dir, "docs/adr/.mapping.json", `${JSON.stringify({ categories }, null, 2)}\n`);
}

const run = (dir, script, args) =>
  spawnSync(process.execPath, [script, ...args, "--root", dir], { cwd: dir, encoding: "utf8" });

test("adr-prerequisites reports the gate with exit codes the workflow can branch on", () => {
  withTmp((dir) => {
    seedProject(dir);
    const blocked = run(dir, PREREQUISITES, ["checkout"]);
    assert.equal(blocked.status, 3, blocked.stderr);
    assert.match(blocked.stdout, /`cart` is Proposed/);
    assert.match(blocked.stdout, /implement in this order: cart → checkout/);
    const ready = run(dir, PREREQUISITES, ["checkout", "cart", "--json"]);
    assert.equal(ready.status, 0, ready.stderr);
    assert.deepEqual(JSON.parse(ready.stdout).toImplement, ["cart", "checkout"]);
    const usage = run(dir, PREREQUISITES, []);
    assert.equal(usage.status, 2);
  });
});

test("status transition refuses a promotion over a Proposed prerequisite and records today's date", () => {
  withTmp((dir) => {
    seedProject(dir);
    const checkout = "docs/adr/checkout/0001-checkout.md";
    const before = readFileSync(path.join(dir, checkout), "utf8");
    const refused = run(dir, STATUS_TRANSITION, [checkout, "Accepted"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /refusing Accepted because the implementation prerequisites/);
    assert.match(refused.stderr, /in this order: cart → checkout/);
    assert.equal(readFileSync(path.join(dir, checkout), "utf8"), before);

    const cart = run(dir, STATUS_TRANSITION, ["docs/adr/cart/0001-cart.md", "Accepted"]);
    assert.equal(cart.status, 0, cart.stderr);
    assert.match(
      readFileSync(path.join(dir, "docs/adr/cart/0001-cart.md"), "utf8"),
      new RegExp(`Accepted \\(${today()}\\)`),
    );
    const promoted = run(dir, STATUS_TRANSITION, [checkout, "Accepted"]);
    assert.equal(promoted.status, 0, promoted.stderr);
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(mapping.categories.checkout.adrs[0].status, `Accepted (${today()})`);
  });
});

test("status transition refuses moves outside the lifecycle and impossible dates without writing", () => {
  withTmp((dir) => {
    seedProject(dir);
    const login = "docs/adr/identity/login/0001-login.md";
    const checkout = "docs/adr/checkout/0001-checkout.md";
    const original = readFileSync(path.join(dir, login), "utf8");
    const redate = run(dir, STATUS_TRANSITION, [login, "Accepted (2026-07-02)"]);
    assert.equal(redate.status, 1);
    assert.match(redate.stderr, /re-dating is not a transition/);
    assert.equal(readFileSync(path.join(dir, login), "utf8"), original);
    for (const date of ["2026-02-30", "2999-01-01"]) {
      const bad = run(dir, STATUS_TRANSITION, [login, `Deprecated (${date})`]);
      assert.equal(bad.status, 2, date);
      assert.match(bad.stderr, /invalid ADR status date/);
    }
    const refresh = run(dir, STATUS_TRANSITION, [checkout, "Proposed", "--summary", "Refreshed"]);
    assert.equal(refresh.status, 0, refresh.stderr);
    // An unimplemented decision can be dropped; a dropped one is final.
    const drop = run(dir, STATUS_TRANSITION, [checkout, "Deprecated"]);
    assert.equal(drop.status, 0, drop.stderr);
    assert.match(
      readFileSync(path.join(dir, checkout), "utf8"),
      new RegExp(`Deprecated \\(${today()}\\)`),
    );
    const revive = run(dir, STATUS_TRANSITION, [checkout, "Proposed"]);
    assert.equal(revive.status, 1);
    assert.match(revive.stderr, /is final/);
  });
});
