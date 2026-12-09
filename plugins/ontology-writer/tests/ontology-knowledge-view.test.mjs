// The BC knowledge the shipped view carries: the authored upper layer, BC membership and
// identities, read from the same model as the details.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTurtle, serializeTurtle, validateModel } from "../scripts/ontology-lib.mjs";
import { renderLayeredView } from "../scripts/ontology-layered-view.mjs";
import { EXAMPLE } from "./ontology-helpers.mjs";
import { layeredData } from "./ontology-layered-helpers.mjs";
import { MAPPING } from "./ontology-query-helpers.mjs";

function view(text = EXAMPLE) {
  const v = validateModel([{ doc: "model.ttl", text }]);
  return layeredData(renderLayeredView({ index: v.index, findings: v.findings, mapping: MAPPING }));
}

test("the top layer holds the authored BC knowledge and collaborations", () => {
  const data = view();
  assert.deepEqual(
    data.contexts.map((c) => c.id),
    ["ordering", "payment"],
  );
  assert.deepEqual(data.collaborations, [["ordering", "payment"]]);
  assert.match(data.contexts[0].coreLogic, /matching payment completes/);
});

test("BC membership keeps internal work apart and shared knowledge shared", () => {
  const data = view();
  assert.deepEqual(data.elements["payment.request-payment"].contexts, ["payment"]);
  assert.deepEqual(data.elements["payment.amount-matches-order"].contexts, ["ordering", "payment"]);
  assert.equal(data.elements["payment.amount-matches-order"].shared, true);
  assert.equal(data.elements["ordering.confirm-order"].shared, false);
});

test("missing authored core logic stays missing and visible as incomplete knowledge", () => {
  const text = serializeTurtle(
    parseTurtle(EXAMPLE).triples.filter((t) => !t.p.endsWith("coreLogic")),
  );
  assert.ok(view(text).contexts.every((c) => !c.complete && c.coreLogic === null));
});

test("prototype-like identifiers remain separate BC identities", () => {
  const text =
    EXAMPLE +
    `
m:constructor a onto:BoundedContext ; rdfs:label "Ordering" ; onto:definition "Another business." ; onto:coreLogic "A request receives a response." .
m:__proto__ a onto:BoundedContext ; rdfs:label "Prototype work" ; onto:definition "A distinct context." ; onto:coreLogic "A request receives a result." .
`;
  const data = view(text);
  assert.equal(data.contexts.filter((c) => c.name === "Ordering").length, 2);
  const proto = data.contexts.find((c) => c.id === "__proto__");
  assert.ok(proto && data.contexts.some((c) => c.id === "constructor"));
  assert.deepEqual(proto.containers, []);
});
