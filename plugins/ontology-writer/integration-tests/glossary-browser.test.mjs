// ADR ontology/0006 C5 and P1: the view's read-only glossary lists the model's actor,
// concept and event terms by BC, searches them and opens an element's detail.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { after, before, test } from "node:test";
import { indexGraph, parseTurtle } from "../scripts/ontology-lib.mjs";
import { CLI, EXAMPLE } from "../tests/ontology-helpers.mjs";
import { commitAll, git, initRepo, write } from "../tests/helpers.mjs";
import { launch, offline } from "./browser.mjs";

let dir, browser, url, snapshot;
const issues = [],
  requests = [];

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "ontology-glossary-browser-"));
  write(dir, "docs/ontology/model.ttl", EXAMPLE);
  write(dir, "docs/adr/.mapping.json", JSON.stringify({ categories: {} }));
  initRepo(dir);
  commitAll(dir);
  const out = execFileSync(process.execPath, [CLI, "view", "--no-open", "--lang", "ko"], {
    cwd: dir,
    encoding: "utf8",
  });
  const file = /NOT_OPENED (.+) — opening was not requested/.exec(out)?.[1];
  assert.ok(file, out);
  url = pathToFileURL(file).href;
  snapshot = git(dir, ["status", "--porcelain"]);
  browser = await launch();
});
after(async () => {
  try {
    await browser?.close();
    if (dir)
      assert.equal(
        git(dir, ["status", "--porcelain"]),
        snapshot,
        "the glossary writes no model, ADR, index or tracked file",
      );
    assert.deepEqual(requests, [], "the glossary needs no network request");
    assert.deepEqual(issues, [], "browser scripts have no uncaught error");
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

async function withGlossary(run) {
  const page = await browser.newPage();
  try {
    page.on("pageerror", (error) => issues.push(error.message));
    await offline(page, requests);
    await page.setViewport({ width: 1440, height: 1040 });
    await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(() => window.ontologyLayered);
    await page.click("#glossary-toggle");
    await page.waitForFunction(() => !document.getElementById("glossary-panel").hidden);
    await run(page);
  } finally {
    await page.close();
  }
}

test("C5: every actor, concept and event appears once, grouped by BC, with the model's values", async () => {
  await withGlossary(async (page) => {
    const shown = await page.evaluate(() =>
      [...document.querySelectorAll("[data-glossary-group]")].map((g) => ({
        group: g.querySelector("h4").textContent,
        entries: [...g.querySelectorAll("[data-glossary-entry]")].map((e) => ({
          id: e.dataset.glossaryEntry,
          text: e.textContent,
        })),
      })),
    );
    const index = indexGraph(parseTurtle(EXAMPLE).triples);
    const expected = ["Actor", "BusinessConcept", "BusinessEvent"]
      .flatMap((t) => index.ofType(t))
      .map((iri) => iri.split(":").pop())
      .sort();
    assert.deepEqual(shown.flatMap((g) => g.entries.map((e) => e.id)).sort(), expected);
    const groupOf = (id) => shown.find((g) => g.entries.some((e) => e.id === id)).group;
    assert.match(groupOf("ordering.order"), /Ordering/);
    assert.match(groupOf("payment.payment-completed"), /Payment/);
    assert.equal(groupOf("customer"), "행위자");
    const entry = (id) => shown.flatMap((g) => g.entries).find((e) => e.id === id).text;
    assert.match(entry("ordering.order"), /동의어\s*Purchase order/);
    assert.match(entry("ordering.order"), /A customer's confirmed request to buy products\./);
    assert.match(entry("ordering.order"), /하위 개념\s*Gift order/);
    assert.match(entry("ordering.gift-order"), /상위 개념\s*Order/);
    assert.match(entry("customer"), /동의어\s*Client/);
  });
});

test("C5: a synonym search narrows the list, and a term opens the element's detail", async () => {
  await withGlossary(async (page) => {
    await page.type("#glossary-search", "purchase");
    const visible = await page.evaluate(() =>
      [...document.querySelectorAll("[data-glossary-entry]")]
        .filter((e) => !e.hidden)
        .map((e) => e.dataset.glossaryEntry),
    );
    assert.deepEqual(visible, ["ordering.order"]);
    const index = indexGraph(parseTurtle(EXAMPLE).triples);
    const total = ["Actor", "BusinessConcept", "BusinessEvent"].flatMap((t) => index.ofType(t));
    assert.equal(await page.$eval("#glossary-status", (s) => s.textContent), `1 / ${total.length}`);
    await page.click('[data-glossary-entry="ordering.order"] dt button');
    await page.waitForFunction(() => window.ontologyLayered.state().detail === "ordering.order");
    await page.waitForFunction(() => !document.getElementById("detail-panel").hidden);
    assert.match(await page.$eval("#detail-body", (d) => d.textContent), /Purchase order/);
  });
});
