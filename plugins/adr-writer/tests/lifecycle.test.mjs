// lifecycle.test.mjs — end-to-end tests of how an ADR is CREATED and evolved.
//
// The /adr-new and /adr-impl skills are LLM prompts, so this suite can't invoke
// them directly. Instead it reproduces their DETERMINISTIC contract via
// authoring.mjs (seed scaffold → author ADR → register in the .mapping.json
// index → promote Status in body + index) and asserts, at each step, that the
// deterministic oracle — scripts/adr-structure-lint.mjs, which itself runs
// adr-invariants.sh — agrees the artifacts are well-formed.
//
// .mapping.json is the single ADR index (the README holds no ADR list), so the
// index-orphan check is disk↔mapping only, and promotion must keep the index
// record's Status in lockstep with the body.
//
// The load-bearing tests (skip one authoring step → harness goes red) prove the
// harness actually gates each part of the contract, not just that a happy path
// passes. That is the real value: it pins WHAT a correct /adr-new must produce.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { withTmp, parseLint } from "./helpers.mjs";
import { seedScaffold, authorAdr, registerMapping, adrNew, promote } from "./authoring.mjs";

// parse the --json report → { code, ok, errors:[{rule,...}], warnings:[...] }
const lint = (dir, args = []) => parseLint(dir, args);

const rules = (r) => r.errors.map((e) => e.rule);

// ── the happy path: a fresh repo, one /adr-new, harness green ─────────────

test("e2e: /adr-new on an empty repo produces a harness-clean Proposed ADR", () => {
  withTmp((dir) => {
    seedScaffold(dir); // step 1: seed rule docs + empty mapping
    adrNew(dir, {
      category: "identity/login",
      slug: "password-policy",
      title: "비밀번호 정책",
      feature: "Login",
      summary: "Proposed. bcrypt 최소 12자.",
    });
    const r = lint(dir);
    assert.equal(r.ok, true, JSON.stringify(r.errors, null, 2));
    assert.deepEqual(r.errors, []);
    // the ADR was actually written as Proposed
    const body = readFileSync(
      path.join(dir, "docs/adr/identity/login/0001-password-policy.md"),
      "utf8",
    );
    assert.match(body, /##\s+Status\s*\n\s*\nProposed\b/);
  });
});

// ── each authoring step is load-bearing: skip it → harness catches it ─────

test("e2e: omitting the index summary → harness warns (not a hard error)", () => {
  withTmp((dir) => {
    seedScaffold(dir);
    const adr = authorAdr(dir, { category: "identity/login", slug: "password-policy" });
    // registered without a one-line summary — advisory, since the summary is
    // the /adr-sync --quick entry point but not load-bearing for correctness.
    registerMapping(dir, { key: "identity/login", feature: "Login", adr });
    const r = lint(dir);
    assert.equal(r.ok, true, "missing summary is advisory, not a hard error");
    assert.ok(r.warnings.some((w) => w.rule === "map-adrs-item-summary-missing"));
  });
});

test("e2e: a stale legacy index Status never overrides the body; the harness asks for migration", () => {
  withTmp((dir) => {
    seedScaffold(dir);
    // body says Proposed; a legacy index record claims Accepted. Status is read
    // from the body only, so the record cannot go stale — it is just legacy.
    const adr = authorAdr(dir, { category: "identity/login", slug: "password-policy" });
    registerMapping(dir, {
      key: "identity/login",
      feature: "Login",
      adr,
      status: "Accepted (2026-07-02)",
      summary: "bcrypt 최소 12자",
    });
    const r = lint(dir);
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    assert.ok(!rules(r).includes("status-index-mismatch"), rules(r).join(","));
    assert.ok(
      r.warnings.some((w) => w.rule === "map-legacy-adrs"),
      r.warnings.map((w) => w.rule).join(","),
    );
  });
});

// ── dependency-aware creation + /adr-impl promotion ───────────────────────

test("e2e: two ADRs with a dependsOn edge author clean, then /adr-impl promotes Proposed→Accepted", () => {
  withTmp((dir) => {
    seedScaffold(dir);
    // prerequisite first (topological order — the queue /feature-to-adr builds)
    const login = adrNew(dir, {
      category: "identity/login",
      slug: "password-policy",
      title: "비밀번호 정책",
      feature: "Login",
    });
    // dependent references the prerequisite via dependsOn AND a Related link
    const checkout = adrNew(dir, {
      category: "ordering/checkout",
      slug: "checkout-flow",
      title: "체크아웃",
      feature: "Checkout",
      dependsOn: ["identity/login"],
      related: [{ label: "login", href: "../../identity/login/0001-password-policy.md" }],
    });
    // authored state is clean and both are Proposed
    assert.equal(lint(dir).ok, true, JSON.stringify(lint(dir).errors));
    assert.match(readFileSync(path.join(dir, checkout), "utf8"), /\nProposed\b/);

    // /adr-impl implements the prerequisite first, tests pass → auto-promote
    promote(dir, login);
    let body = readFileSync(path.join(dir, login), "utf8");
    assert.match(body, /##\s+Status\s*\n\s*\nAccepted \(\d{4}-\d{2}-\d{2}\)/);
    // harness still clean and the promoted Status is a valid enum form
    assert.equal(lint(dir).ok, true);

    // then the dependent
    promote(dir, checkout);
    assert.equal(lint(dir).ok, true);
  });
});

test("e2e: dependsOn pointing at a non-existent category → harness flags dangling", () => {
  withTmp((dir) => {
    seedScaffold(dir);
    const adr = authorAdr(dir, { category: "ordering/checkout", slug: "checkout-flow" });
    // depend on a category that was never created
    registerMapping(dir, {
      key: "ordering/checkout",
      feature: "Checkout",
      adr,
      dependsOn: ["identity/login"],
    });
    const r = lint(dir);
    assert.equal(r.ok, false);
    assert.ok(rules(r).includes("map-dependson-dangling"), rules(r).join(","));
  });
});
