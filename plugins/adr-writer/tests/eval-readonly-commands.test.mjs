// The eval fixture exposes the shipped read-only ADR commands the guidance names,
// so a live run can follow it instead of improvising around a missing tool.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { makeTools } from "../evals/regression/workspace.mjs";
import { PLUGIN_ROOT, withTmp, write } from "./helpers.mjs";

function seed(dir) {
  const categories = {
    cart: {
      adrs: [{ path: "docs/adr/cart/0001-cart.md", status: "Proposed", summary: "cart" }],
      dependsOn: [],
    },
    checkout: {
      adrs: [{ path: "docs/adr/checkout/0001-checkout.md", status: "Proposed", summary: "co" }],
      dependsOn: ["cart"],
    },
  };
  for (const [key, entry] of Object.entries(categories))
    write(dir, entry.adrs[0].path, `# ADR 0001: ${key}\n\n## Status\n\nProposed\n`);
  write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories }));
  return makeTools({
    root: dir,
    pluginRoot: PLUGIN_ROOT,
    logPath: path.join(dir, "events.jsonl"),
    turn: 1,
  });
}

test("run_check runs the shipped section, prerequisite, list and resolve commands", () => {
  withTmp((dir) => {
    const tools = seed(dir);
    const sections = tools.call("run_check", {
      kind: "rule-sections",
      sections: "concepts.md#Status\nauthoring-rules.md#Conventions",
    });
    assert.equal(sections.exitCode, 0, sections.stderr);
    assert.match(sections.stdout, /### Automatic transition rules/);
    // The document may be named by its path, as models often write it.
    const byPath = tools.call("run_check", {
      kind: "rule-sections",
      sections: "docs/adr/authoring-rules.md#Conventions",
    });
    assert.equal(byPath.exitCode, 0, byPath.stderr);
    // A working set the guidance prints, minus a section the session already holds.
    const authored = tools.call("run_check", {
      kind: "rule-sections",
      set: "author-write",
      skip: "authoring-rules.md#Conventions",
    });
    assert.equal(authored.exitCode, 0, authored.stderr);
    assert.match(authored.stdout, /Conventions — skipped: already printed/);
    assert.match(authored.stdout, /## ADR template/);
    assert.throws(
      () => tools.call("run_check", { kind: "rule-sections", set: "everything" }),
      /set must be one of author, author-draft/,
    );
    const gate = tools.call("run_check", { kind: "prerequisites", categories: "checkout" });
    assert.equal(gate.exitCode, 3);
    assert.match(gate.stdout, /`cart` is Proposed/);
    const list = tools.call("run_check", { kind: "adr-list", status: "Proposed" });
    assert.equal(JSON.parse(list.stdout).total, 2);
    const resolved = tools.call("run_check", { kind: "adr-resolve", target: "checkout" });
    assert.equal(JSON.parse(resolved.stdout).category, "checkout");
    // A projected index is checked without writing it into the fixture.
    const projected = JSON.stringify({
      categories: {
        cart: {
          adrs: [{ path: "docs/adr/cart/0001-cart.md", status: "Proposed", summary: "c" }],
          dependsOn: ["checkout"],
        },
        checkout: {
          adrs: [{ path: "docs/adr/checkout/0001-checkout.md", status: "Proposed", summary: "o" }],
          dependsOn: ["cart"],
        },
      },
    });
    const cyclic = tools.call("run_check", {
      kind: "prerequisites",
      categories: "cart",
      index: projected,
    });
    assert.equal(cyclic.exitCode, 1);
    assert.match(cyclic.stdout, /dependsOn cycle: `cart` ↔ `checkout`/);
  });
});

test("run_check keeps those commands confined to validated arguments", () => {
  withTmp((dir) => {
    const tools = seed(dir);
    const refused = (args) => assert.throws(() => tools.call("run_check", args));
    refused({ kind: "rule-sections", sections: "" });
    refused({ kind: "rule-sections", sections: "/etc/passwd#x" });
    refused({ kind: "rule-sections", sections: "../docs/adr/concepts.md#Status" });
    refused({ kind: "rule-sections", set: "everything" });
    refused({ kind: "rule-sections", set: "author", skip: "../secret.md#x" });
    refused({ kind: "prerequisites", categories: "../escape" });
    refused({ kind: "prerequisites", categories: "cart", index: "{not json" });
    refused({ kind: "adr-list", status: "Done" });
    refused({ kind: "adr-resolve", target: "a;rm -rf" });
  });
});
