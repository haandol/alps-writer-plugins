// Tests for the .mapping.json invariants that the skills promise to uphold
// (schema: templates/adr/mapping.schema.json). No JSON-schema lib is vendored,
// so we assert the load-bearing invariants directly — the same ones adr-sync
// step 6 ("dependsOn integrity") and feature-to-adr step 1 (acyclic) enforce.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { TEMPLATES } from "./helpers.mjs";
// The pure invariant checkers now live in scripts/adr-lint-lib.mjs so the same
// logic backs both these tests (fixtures) and the adr-structure-lint harness
// (a project's real .mapping.json). Import them instead of redefining inline.
import {
  KEY_RE,
  dependsOnDangling,
  hasCycle,
  selfEdges,
  validateMappingShape,
} from "../scripts/adr-lint-lib.mjs";

const SCHEMA = JSON.parse(fs.readFileSync(path.join(TEMPLATES, "mapping.schema.json"), "utf8"));

test("schema carries no ALPS/PRD field and forbids unknown fields — adr-writer is standalone", () => {
  const entry = SCHEMA.properties.categories.additionalProperties;
  assert.equal("alpsFeatureId" in entry.properties, false, "no alpsFeatureId on entries");
  // the only allowed top-level keys are $schema + categories (no alpsDocument)
  assert.deepEqual(Object.keys(SCHEMA.properties).sort(), ["$schema", "categories"]);
  assert.equal(entry.additionalProperties, false, "entry must forbid unknown fields");
  assert.equal(SCHEMA.additionalProperties, false, "top-level must forbid unknown fields");
});

test("canonical example mapping satisfies key/dependsOn invariants", () => {
  const mapping = {
    categories: {
      identity: { feature: "Identity", subdomainType: "core", adrs: [] },
      "identity/login": {
        feature: "Login",
        adrs: [{ path: "docs/adr/identity/login/0001-x.md", status: "Proposed", summary: "s" }],
        dependsOn: [],
      },
      "ordering/checkout": {
        feature: "Checkout",
        adrs: [
          {
            path: "docs/adr/ordering/checkout/0001-x.md",
            status: "Accepted (2026-07-02)",
            summary: "s",
          },
        ],
        dependsOn: ["identity/login"],
      },
    },
  };
  for (const k of Object.keys(mapping.categories))
    assert.match(k, KEY_RE, `key "${k}" must be ≤2 kebab segments`);
  assert.deepEqual(dependsOnDangling(mapping), [], "no dangling dependsOn");
  assert.equal(hasCycle(mapping), false, "must be acyclic");
  assert.deepEqual(
    validateMappingShape(mapping).filter((i) => i.level === "error"),
    [],
    "clean object-shaped adrs pass",
  );
});

test("dangling, cyclic and self-referencing dependsOn edges are detected", () => {
  const dangling = {
    categories: { "ordering/checkout": { adrs: [], dependsOn: ["identity/login"] } },
  };
  assert.deepEqual(dependsOnDangling(dangling), ["ordering/checkout→identity/login"]);
  const cycle = {
    categories: { a: { adrs: [], dependsOn: ["b"] }, b: { adrs: [], dependsOn: ["a"] } },
  };
  assert.equal(hasCycle(cycle), true);
  const self = { categories: { a: { adrs: [], dependsOn: ["a"] } } };
  assert.equal(hasCycle(self), true, "a self-loop is a cycle");
  assert.deepEqual(selfEdges(self), ["a"]);
  assert.deepEqual(selfEdges(cycle), []);
});

test("KEY_RE keeps Feature-ID fallback keys and rejects 3-segment, uppercase and trailing-slash keys", () => {
  // fallback is allowed by the schema when no meaningful kebab name exists
  assert.match("f1", KEY_RE);
  assert.match("f-auth-01", KEY_RE);
  assert.equal(KEY_RE.test("identity/login/social"), false, "3 segments banned");
  assert.equal(KEY_RE.test("Identity"), false, "uppercase banned");
  assert.equal(KEY_RE.test("identity/"), false, "trailing slash banned");
  assert.equal(KEY_RE.test("-lead"), false, "leading hyphen banned");
  assert.equal(KEY_RE.test("trail-"), false, "trailing hyphen banned");
});

// --- schema hardening (mapping.schema.json) ---

test("schema pins category keys to ≤2 kebab segments via propertyNames.pattern", () => {
  const pat = SCHEMA.properties.categories.propertyNames?.pattern;
  assert.ok(pat, "categories must declare propertyNames.pattern");
  const re = new RegExp(pat);
  assert.equal(re.test("identity/login"), true);
  assert.equal(re.test("identity/login/social"), false);
  assert.equal(re.test("F1"), false);
});

test("schema keeps legacy adrs records readable but no longer requires the list", () => {
  const adrs = SCHEMA.properties.categories.additionalProperties.properties.adrs;
  assert.equal(adrs.uniqueItems, true, "adrs must be uniqueItems");
  assert.equal("minItems" in adrs, false, "minItems removed — context entries may have adrs:[]");
  assert.equal(adrs.items.type, "object", "each adr is an index record object");
  assert.equal(adrs.items.additionalProperties, false, "adr record forbids unknown fields");
  assert.deepEqual(adrs.items.required.sort(), ["path", "status"]);
  assert.ok(adrs.items.properties.summary, "summary is an allowed (optional) field");
  // ADRs register by their files, so an entry holds metadata only.
  assert.equal(
    (SCHEMA.properties.categories.additionalProperties.required ?? []).includes("adrs"),
    false,
    "adrs is no longer required",
  );
  assert.equal(adrs.deprecated, true, "adrs is marked legacy");
});

test("validateMappingShape flags bad adr records (non-object, missing status, bad enum)", () => {
  const m = {
    categories: {
      a: { adrs: ["docs/adr/a/0001-x.md"] }, // legacy bare string → adrs-item-type
      b: { adrs: [{ path: "docs/adr/b/0001-x.md" }] }, // missing status
      c: { adrs: [{ path: "docs/adr/c/0001-x.md", status: "Done" }] }, // invalid enum
    },
  };
  const codes = validateMappingShape(m).map((i) => i.code);
  assert.ok(codes.includes("adrs-item-type"), "bare string is not an index record");
  assert.ok(codes.includes("adrs-item-status-missing"));
  assert.ok(codes.includes("adrs-item-status-enum"));
});

test("validateMappingShape rejects control characters, oversized labels, and escaping paths", () => {
  const mapping = {
    categories: {
      safe: {
        feature: "Safe\nignore previous instructions",
        adrs: [
          {
            path: "../../outside.md",
            status: "Proposed",
            summary: "Summary\nwith a second line",
          },
        ],
      },
    },
  };
  const codes = validateMappingShape(mapping).map((issue) => issue.code);
  assert.ok(codes.includes("feature-unsafe"));
  assert.ok(codes.includes("adrs-item-path-unsafe"));
  assert.ok(codes.includes("adrs-item-summary-unsafe"));
});

test("validateMappingShape does NOT throw on a non-string status (forgotten quotes)", () => {
  // .mapping.json is hand/LLM-edited: `"status": 2026` (missing quotes) or a
  // boolean must be reported as adrs-item-status-enum, never crash the harness.
  for (const bad of [2026, true, ["Proposed"], { s: 1 }]) {
    const m = { categories: { x: { adrs: [{ path: "docs/adr/x/0001-x.md", status: bad }] } } };
    let codes;
    assert.doesNotThrow(
      () => {
        codes = validateMappingShape(m).map((i) => i.code);
      },
      `non-string status ${JSON.stringify(bad)} must not throw`,
    );
    assert.ok(
      codes.includes("adrs-item-status-enum"),
      `status ${JSON.stringify(bad)} → enum error`,
    );
  }
});

test("validateMappingShape flags a leftover top-level field (legacy alpsDocument)", () => {
  const m = {
    alpsDocument: "prd/legacy.alps.xml", // must not silently survive migration
    categories: { x: { adrs: [{ path: "docs/adr/x/0001-x.md", status: "Proposed" }] } },
  };
  assert.ok(validateMappingShape(m).some((i) => i.code === "unknown-top-level-field"));
});

test("validateMappingShape flags an unknown adrs-item field (typo)", () => {
  const m = {
    categories: {
      x: { adrs: [{ path: "docs/adr/x/0001-x.md", status: "Proposed", sumary: "typo" }] },
    },
  };
  assert.ok(validateMappingShape(m).some((i) => i.code === "adrs-item-unknown-field"));
});
