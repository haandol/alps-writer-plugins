import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  classifyStatus,
  dependsOnCycles,
  prerequisiteGate,
  prerequisiteGateLines,
  STATUS_KINDS,
  STATUS_TRANSITIONS,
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

test("a prerequisite with an Accepted ADR is still unfinished while it also holds a Proposed one", () => {
  const ledger = {
    adrs: [
      { path: "docs/adr/ledger/0001-ledger.md", status: "Accepted (2026-07-01)", summary: "a" },
      { path: "docs/adr/ledger/0002-ledger.md", status: "Proposed", summary: "b" },
    ],
    dependsOn: [],
  };
  const result = gateOver({ invoice: entry("invoice", "Proposed", ["ledger"]), ledger })([
    "invoice",
  ]);
  assert.equal(result.state, "blocked");
  assert.equal(result.categories.ledger.status, "proposed");
  assert.deepEqual(result.proposed, ["ledger"]);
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
  // One vocabulary: every state the table moves between is a state a Status value names.
  assert.deepEqual(Object.keys(STATUS_TRANSITIONS), [...STATUS_KINDS]);
  for (const targets of Object.values(STATUS_TRANSITIONS))
    for (const target of targets) assert.ok(STATUS_KINDS.includes(target), target);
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

// ── Backlog: a recorded decision that is not a development target ──

test("Backlog is an undated Status that leaves only toward Proposed or retirement", () => {
  assert.equal(classifyStatus("Backlog").ok, true);
  assert.equal(classifyStatus("Backlog (2026-12-02)").reason, "backlog-should-not-carry-date");
  assert.equal(classifyStatus("Backlog — 2027").ok, false);
  assert.equal(statusKind("Backlog"), "Backlog");
  const allowed = [
    ["Backlog", "Proposed"],
    ["Backlog", "Deprecated (2026-08-01)"],
    ["Backlog", "Superseded by [ADR 0002](0002-next.md)"],
    ["Proposed", "Backlog"],
    ["Backlog", "Backlog"],
  ];
  for (const [from, to] of allowed)
    assert.equal(statusTransitionError(from, to), null, `${from} → ${to}`);
  const refused = [
    [
      "Backlog",
      "Accepted (2026-07-01)",
      /not a development target; move it to Proposed when the user schedules it/,
    ],
    ["Accepted (2026-07-01)", "Backlog", /an implemented decision cannot be deferred to Backlog/],
    ["Deprecated (2026-08-01)", "Backlog", /is final/],
  ];
  for (const [from, to, reason] of refused)
    assert.match(statusTransitionError(from, to) ?? "", reason, `${from} → ${to}`);
});

test("prerequisite gate neither completes nor blocks on Backlog beside a current decision", () => {
  const backlog = (key) => ({
    path: `docs/adr/${key}/0002-${key}-later.md`,
    status: "Backlog",
    summary: `${key} later`,
  });
  const withBacklog = (key, status, dependsOn) => {
    const e = entry(key, status, dependsOn);
    return { ...e, adrs: [...e.adrs, backlog(key)] };
  };
  // Accepted + Backlog is complete: the deferred decision is not a current contract.
  const ready = gateOver({
    cart: withBacklog("cart", "Accepted (2026-07-01)", []),
    checkout: entry("checkout", "Proposed", ["cart"]),
  })(["checkout"]);
  assert.equal(ready.state, "ready");
  assert.deepEqual(ready.backlog, []);
  // Proposed + Backlog still blocks as Proposed, not as an unscheduled decision.
  const proposed = gateOver({
    cart: withBacklog("cart", "Proposed", []),
    checkout: entry("checkout", "Proposed", ["cart"]),
  })(["checkout"]);
  assert.equal(proposed.state, "blocked");
  assert.deepEqual(proposed.proposed, ["cart"]);
  assert.deepEqual(proposed.backlog, []);
});

test("a Backlog-only prerequisite blocks downstream work and asks for scheduling, not repair", () => {
  for (const extra of [
    [],
    [{ path: "docs/adr/cart/0003-old.md", status: "Deprecated (2026-05-01)", summary: "old" }],
  ]) {
    const cart = entry("cart", "Backlog", []);
    cart.adrs.push(...extra);
    const gate = gateOver({ cart, checkout: entry("checkout", "Proposed", ["cart"]) })([
      "checkout",
    ]);
    assert.equal(gate.state, "blocked", JSON.stringify(gate));
    assert.deepEqual(gate.backlog, ["cart"]);
    assert.deepEqual(gate.noCurrent, []);
    assert.deepEqual(gate.toImplement, ["cart", "checkout"]);
    const lines = prerequisiteGateLines(gate).join("\n");
    assert.match(lines, /`cart` holds only Backlog ADRs/);
    assert.match(lines, /ask the user whether to schedule it/);
    assert.doesNotMatch(lines, /remove the dependsOn link|repair dependsOn/);
  }
});

// A cart deferred to Backlog under checkout, and a login that is implemented.
function seedBacklogProject(dir) {
  seedProject(dir);
  const file = "docs/adr/cart/0001-cart.md";
  write(dir, file, "# ADR 0001: cart\n\n## Status\n\nBacklog\n");
  const mappingFile = path.join(dir, "docs/adr/.mapping.json");
  const mapping = JSON.parse(readFileSync(mappingFile, "utf8"));
  mapping.categories.cart.adrs[0].status = "Backlog";
  write(dir, "docs/adr/.mapping.json", `${JSON.stringify(mapping, null, 2)}\n`);
}

test("adr-prerequisites exits 4 when a prerequisite waits for the user's scheduling decision", () => {
  withTmp((dir) => {
    seedBacklogProject(dir);
    const blocked = run(dir, PREREQUISITES, ["checkout"]);
    assert.equal(blocked.status, 4, blocked.stderr);
    assert.match(blocked.stdout, /`cart` holds only Backlog ADRs/);
    assert.match(
      blocked.stdout,
      /once the user schedules cart, implement in this order: cart → checkout/,
    );
    const json = run(dir, PREREQUISITES, ["checkout", "--json"]);
    assert.equal(json.status, 4, json.stderr);
    assert.deepEqual(JSON.parse(json.stdout).backlog, ["cart"]);
  });
});

test("status transition schedules a Backlog ADR to Proposed but never straight to Accepted", () => {
  withTmp((dir) => {
    seedBacklogProject(dir);
    const cart = "docs/adr/cart/0001-cart.md";
    const mappingFile = path.join(dir, "docs/adr/.mapping.json");
    const before = [readFileSync(path.join(dir, cart), "utf8"), readFileSync(mappingFile, "utf8")];
    const skip = run(dir, STATUS_TRANSITION, [cart, "Accepted"]);
    assert.equal(skip.status, 1);
    assert.match(skip.stderr, /a Backlog ADR is not a development target/);
    assert.match(skip.stderr, /Nothing was written/);
    assert.deepEqual(
      [readFileSync(path.join(dir, cart), "utf8"), readFileSync(mappingFile, "utf8")],
      before,
    );

    // Promoting the dependent is refused while its prerequisite is unscheduled.
    const checkout = run(dir, STATUS_TRANSITION, [
      "docs/adr/checkout/0001-checkout.md",
      "Accepted",
    ]);
    assert.equal(checkout.status, 1);
    assert.match(
      checkout.stderr,
      /Ask the user to schedule the Backlog prerequisites \(cart\) first/,
    );

    const scheduled = run(dir, STATUS_TRANSITION, [cart, "Proposed"]);
    assert.equal(scheduled.status, 0, scheduled.stderr);
    assert.match(readFileSync(path.join(dir, cart), "utf8"), /## Status\n\nProposed\n/);
    assert.equal(
      JSON.parse(readFileSync(mappingFile, "utf8")).categories.cart.adrs[0].status,
      "Proposed",
    );
  });
});

/** The ADR body and the index, as a refusal must leave them. */
const both = (dir, file) => [
  readFileSync(path.join(dir, file), "utf8"),
  readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"),
];

/** Rewrite one category's ADR to `status` in body and index alike. */
function setStatus(dir, key, file, status) {
  write(dir, file, `# ADR 0001: ${key}\n\n## Status\n\n${status}\n`);
  const mappingFile = path.join(dir, "docs/adr/.mapping.json");
  const mapping = JSON.parse(readFileSync(mappingFile, "utf8"));
  mapping.categories[key].adrs[0].status = status;
  write(dir, "docs/adr/.mapping.json", `${JSON.stringify(mapping, null, 2)}\n`);
}

test("status transition refuses to defer an implemented decision without writing", () => {
  withTmp((dir) => {
    seedProject(dir);
    const login = "docs/adr/identity/login/0001-login.md";
    const before = both(dir, login);
    const refused = run(dir, STATUS_TRANSITION, [login, "Backlog"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /an implemented decision cannot be deferred to Backlog/);
    assert.match(
      refused.stderr,
      /a changed decision returns to Proposed, and a dropped one is Deprecated or Superseded/,
    );
    assert.match(refused.stderr, /Nothing was written/);
    assert.deepEqual(both(dir, login), before);
  });
});

test("status transition refuses to move a retired ADR back to Backlog without writing", () => {
  for (const retired of ["Deprecated (2026-07-01)", "Superseded by [ADR 0002](0002-cart.md)"])
    withTmp((dir) => {
      seedProject(dir);
      const cart = "docs/adr/cart/0001-cart.md";
      setStatus(dir, "cart", cart, retired);
      const before = both(dir, cart);
      const refused = run(dir, STATUS_TRANSITION, [cart, "Backlog"]);
      assert.equal(refused.status, 1, retired);
      assert.match(refused.stderr, /is final; record the new decision with \/adr-new/, retired);
      assert.match(refused.stderr, /Nothing was written/);
      assert.deepEqual(both(dir, cart), before, retired);
    });
});

test("status transition retires a Backlog ADR in body and index together", () => {
  for (const retired of ["Deprecated", "Superseded by [ADR 0002](0002-cart.md)"])
    withTmp((dir) => {
      seedBacklogProject(dir);
      const cart = "docs/adr/cart/0001-cart.md";
      const result = run(dir, STATUS_TRANSITION, [cart, retired]);
      assert.equal(result.status, 0, result.stderr);
      const recorded = retired === "Deprecated" ? `Deprecated (${today()})` : retired;
      const [body, index] = both(dir, cart);
      assert.match(body, new RegExp(`## Status\\n\\n${recorded.replace(/[[\]().]/g, "\\$&")}\\n`));
      assert.equal(JSON.parse(index).categories.cart.adrs[0].status, recorded);
    });
});

test("scheduling a Backlog ADR changes only its Status line, whatever its line endings", () => {
  withTmp((dir) => {
    seedBacklogProject(dir);
    const cart = "docs/adr/cart/0001-cart.md";
    // Mixed terminators: a rewrite with one terminator would change every other line.
    const body =
      "# ADR 0001: cart\r\n\r\n## Status\n\nBacklog\r\n\r\n## Decision\n\nKeep carts.\r\n";
    write(dir, cart, body);
    const result = run(dir, STATUS_TRANSITION, [cart, "Proposed"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path.join(dir, cart), "utf8"), body.replace("Backlog", "Proposed"));
  });
});
