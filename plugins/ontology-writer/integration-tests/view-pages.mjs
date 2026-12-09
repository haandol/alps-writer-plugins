// What the EventStorming browser tests share: model-derived board pages and a browser that
// keeps them offline. The board renderer and client are the ones the shipped view's process
// frames and the candidate board CLI use.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { MODEL, ONTO, RDFS, validateModel } from "../scripts/ontology-lib.mjs";
import { eventBoardPage, modelEventBoard } from "../scripts/eventstorming-board.mjs";

export { launch, offline, rendered } from "./browser.mjs";

const EXAMPLE = readFileSync(new URL("../templates/ontology/example.ttl", import.meta.url), "utf8");
// A model with no hand-offs between processes, so no signal moves on its board.
const PLAIN = `@prefix m: <${MODEL}> .
@prefix onto: <${ONTO}> .
@prefix rdfs: <${RDFS}> .
m:customer a onto:Actor ; rdfs:label "Customer" ; onto:definition "A buyer." ;
    onto:performs m:sales.ask, m:sales.sell-it .
m:sales a onto:BoundedContext ; rdfs:label "Sales" ; onto:definition "Selling." ; onto:coreLogic "A buyer asks for a thing and the store sells it." .
m:sales.sell a onto:Process ; rdfs:label "Sell" ; onto:definition "Selling a thing." ;
    onto:startCondition "A buyer asks." ; onto:businessOutcome "It is sold." ;
    onto:openScope "none"^^onto:NoOpenScope ; onto:status "Proposed" ;
    onto:hasStep m:sales.ask, m:sales.sell-it .
m:sales.ask a onto:Step ; rdfs:label "Ask" ; onto:definition "The buyer asks." ;
    onto:stepKind "system" ; onto:flowsTo m:sales.sell-it ; onto:inContext m:sales .
m:sales.sell-it a onto:Step ; rdfs:label "Sell it" ; onto:definition "The store sells." ;
    onto:stepKind "system" ; onto:inContext m:sales .
m:sales.sell.done a onto:ObservationCriterion ; rdfs:label "A sale ends sold" ;
    onto:startCondition "A buyer asks." ; onto:observedResult "The thing is sold." ;
    onto:criterionOf m:sales.sell .
`;

/** The EventStorming board page of a model made of `documents`, with no ADR index. */
function render(documents) {
  const model = validateModel(documents);
  const input = { index: model.index, mapping: { categories: {} }, findings: model.findings };
  return { findings: model.findings, html: eventBoardPage(modelEventBoard(input)) };
}

/**
 * Write the board pages the tests open into a fresh directory, since the default browser opens
 * a page from a file: the example model and one with no hand-offs. Returns the directory and
 * the files.
 */
export function writeViews() {
  const dir = mkdtempSync(path.join(tmpdir(), "ontology-board-browser-"));
  const plain = render([{ doc: "docs/ontology/plain.ttl", text: PLAIN }]);
  assert.deepEqual(plain.findings, []);
  const views = {
    dir,
    example: path.join(dir, "example-board.html"),
    plain: path.join(dir, "plain-board.html"),
  };
  writeFileSync(views.example, render([{ doc: "docs/ontology/example.ttl", text: EXAMPLE }]).html);
  writeFileSync(views.plain, plain.html);
  return views;
}
