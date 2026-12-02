// Process lifecycle, change impact and alignment-review plan: Status values
// and transitions, which processes a
// semantic change makes Proposed, the approval summary's data, the one-change-
// unit apply, and the mechanical gates of the alignment review.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MODEL,
  businessComposition,
  classifyProcessStatus,
  indexGraph,
  lifecycleFindings,
  majorChangeCandidates,
  parseTurtle,
  processesToPropose,
  sameMeaningKeys,
  validateModel,
} from "../scripts/ontology-lib.mjs";
import { alignmentPlan, impactSummary, nextProcessAction } from "../scripts/ontology-align.mjs";
import { currentAdrPaths, withoutBacklog } from "../scripts/ontology-query.mjs";
import { ACCEPTED, EXAMPLE } from "./ontology-helpers.mjs";
import { MAPPING } from "./ontology-lifecycle-helpers.mjs";

const index = (text) => indexGraph(parseTurtle(text).triples);

const errors = (r) => r.findings.filter((f) => f.level === "error");

test("process Status values follow the lifecycle set and a Superseded process names its replacement", () => {
  for (const ok of ["Proposed", "Accepted (2020-01-30)", "Deprecated (2024-02-29)", "Superseded"])
    assert.equal(classifyProcessStatus(ok).ok, true, ok);
  for (const bad of [
    "Accepted",
    "Accepted (2026-02-30)",
    "accepted (2020-01-30)",
    "Done",
    "Superseded by x",
    "Proposed (2020-01-30)",
  ])
    assert.equal(classifyProcessStatus(bad).ok, false, bad);
  const status = (value, extra = "") =>
    validateModel([
      {
        doc: "d.ttl",
        text: EXAMPLE.replace(
          'onto:status "Proposed" ;\n    onto:hasStep m:payment',
          `onto:status "${value}" ;${extra}\n    onto:hasStep m:payment`,
        ),
      },
    ]);
  assert.ok(errors(status("Done")).some((f) => f.code === "ontology-status"));
  assert.ok(
    errors(status("Superseded")).some((f) => /names exactly one other process/.test(f.msg)),
  );
  assert.equal(status("Superseded", "\n    onto:replacedBy m:ordering.place-order ;").ok, true);
  assert.ok(
    errors(status("Superseded", "\n    onto:replacedBy m:payment.take-payment ;")).some((f) =>
      /exactly one other/.test(f.msg),
    ),
    "a process cannot replace itself",
  );
  assert.ok(
    errors(status("Superseded", "\n    onto:replacedBy m:customer ;")).some(
      (f) => f.code === "ontology-attribute-value",
    ),
  );
  assert.ok(
    errors(status("Accepted (2020-01-30)", "\n    onto:replacedBy m:ordering.place-order ;")).some(
      (f) => /only a Superseded process/.test(f.msg),
    ),
  );
});

test("only lifecycle transitions Ontology Writer performs are explained; retired states are final", () => {
  const before = index(ACCEPTED);
  const after = (from, to) => index(ACCEPTED.replace(from, to));
  const codes = (findings) => findings.map((f) => `${f.code}:${f.element}`);
  const payment = 'onto:status "Accepted (2020-01-01)" ;\n    onto:hasStep m:payment';

  assert.deepEqual(lifecycleFindings(before, before), []);
  // Accepted → Proposed needs a composition change.
  assert.deepEqual(
    codes(
      lifecycleFindings(
        before,
        after(payment, 'onto:status "Proposed" ;\n    onto:hasStep m:payment'),
      ),
    ),
    ["ontology-lifecycle:payment.take-payment"],
  );
  const changed = ACCEPTED.replace(
    payment,
    'onto:status "Proposed" ;\n    onto:hasStep m:payment',
  ).replace(
    '"The customer authorizes the card charge for the order."',
    '"The customer approves the card charge."',
  );
  assert.deepEqual(lifecycleFindings(before, index(changed)), []);
  // Re-dating Accepted without passing through Proposed.
  assert.match(
    lifecycleFindings(
      before,
      after(payment, 'onto:status "Accepted (2020-01-30)" ;\n    onto:hasStep m:payment'),
    )[0].msg,
    /re-dated/,
  );
  // A renewal only moves the date later: an earlier one is an edit by hand, even
  // beside a composition change whose gates hold.
  const later = index(
    ACCEPTED.replace(payment, 'onto:status "Accepted (2020-01-30)" ;\n    onto:hasStep m:payment'),
  );
  const earlier = index(
    ACCEPTED.replace(
      payment,
      'onto:status "Accepted (2020-01-15)" ;\n    onto:hasStep m:payment',
    ).replace(
      '"The customer authorizes the card charge for the order."',
      '"The customer approves the card charge."',
    ),
  );
  assert.deepEqual(
    lifecycleFindings(later, earlier, { promotion: () => "holds" }).map((f) => [f.level, f.msg]),
    [
      [
        "error",
        "Accepted was re-dated from 2020-01-30 to the earlier 2020-01-15; a renewal only records a later confirmation",
      ],
    ],
  );
  // Retirement needs its change-log line.
  const deprecated = after(
    payment,
    'onto:status "Deprecated (2020-01-30)" ;\n    onto:hasStep m:payment',
  );
  assert.match(lifecycleFindings(before, deprecated)[0].msg, /change-log line/);
  // With its line it is the warning an unapproved-looking retirement gets, never an error.
  assert.deepEqual(
    lifecycleFindings(before, deprecated, {
      changeLogAdded: "- 2020-01-30 — `payment.take-payment` deprecated: replaced by invoicing",
    }).map((f) => [f.level, f.code, f.element]),
    [["warn", "ontology-lifecycle-needs-approval", "payment.take-payment"]],
  );
  // Final states never change; new processes start as Proposed.
  const retired = index(
    ACCEPTED.replace(
      payment,
      'onto:status "Deprecated (2020-01-01)" ;\n    onto:hasStep m:payment',
    ),
  );
  assert.match(
    lifecycleFindings(retired, before).find((f) => f.element === "payment.take-payment").msg,
    /is final/,
  );
  const fresh = (status) =>
    `${EXAMPLE}\nm:returns a onto:Process ; rdfs:label "Returns" ; onto:definition "d" ; onto:startCondition "s" ; onto:businessOutcome "o" ; onto:openScope "none"^^onto:NoOpenScope ; onto:status "${status}" .\n`;
  assert.deepEqual(lifecycleFindings(index(EXAMPLE), index(fresh("Proposed"))), []);
  assert.match(
    lifecycleFindings(index(EXAMPLE), index(fresh("Accepted (2020-01-30)")))[0].msg,
    /starts as Proposed/,
  );
  // Proposed → Accepted is flagged for the alignment review to confirm.
  const accepted = lifecycleFindings(
    index(EXAMPLE),
    index(
      EXAMPLE.replace(
        'onto:status "Proposed" ;\n    onto:hasStep m:payment',
        'onto:status "Accepted (2020-01-30)" ;\n    onto:hasStep m:payment',
      ),
    ),
  );
  assert.deepEqual(
    accepted.map((f) => [f.level, f.code]),
    [["warn", "ontology-lifecycle-needs-alignment"]],
  );
  assert.match(
    lifecycleFindings(
      index(EXAMPLE),
      index(
        EXAMPLE.replace(
          'onto:status "Proposed" ;\n    onto:hasStep m:payment',
          'onto:status "Superseded" ;\n    onto:hasStep m:payment',
        ),
      ),
    )[0].msg,
    /Proposed → Superseded is not an allowed transition/,
  );
});

test("a semantic change makes only processes whose business composition changed Proposed", () => {
  const base = index(ACCEPTED);
  const propose = (from, to) => processesToPropose(base, index(ACCEPTED.replace(from, to)));
  // The shared event's meaning: both the emitting and the reacting processes.
  assert.deepEqual(
    propose(
      '"The money for an order was collected."',
      '"The money for an order was collected and settled."',
    ),
    ["ordering.place-order", "payment.take-payment"],
  );
  // A process outcome: that process only.
  assert.deepEqual(
    propose(
      '"The order has a completed payment."',
      '"The order has a completed and receipted payment."',
    ),
    ["payment.take-payment"],
  );
  // Open scope, descriptions and formatting: nothing.
  assert.deepEqual(
    propose(
      '"Retrying after the payment provider declines a card."',
      '"Retrying a declined card."',
    ),
    [],
  );
  assert.deepEqual(
    propose(
      'onto:summary "From payment request to payment completion."',
      'onto:summary "Payment."',
    ),
    [],
  );
  // A new reaction in another process leaves the emitting process unchanged.
  const reaction = `${ACCEPTED}\nm:audit a onto:Process ; rdfs:label "Audit" ; onto:definition "d" ; onto:startCondition "s" ; onto:businessOutcome "o" ; onto:openScope "none"^^onto:NoOpenScope ; onto:status "Proposed" ; onto:hasStep m:audit.record .
m:audit.record a onto:Step ; rdfs:label "Record" ; onto:definition "d" ; onto:stepKind "system" ; onto:inContext m:payment .
m:audit.on-payment a onto:Policy ; rdfs:label "On payment" ; onto:definition "d" ; onto:reactionCondition "c" ; onto:basisKind "regulation" ; onto:basis "b" ; onto:inContext m:payment ; onto:starts m:audit.record .
m:payment.payment-completed onto:triggers m:audit.on-payment .\n`;
  assert.deepEqual(processesToPropose(base, index(reaction)), ["audit"]);
  // Retired processes never change Status.
  const retired = ACCEPTED.replace(
    '"Accepted (2020-01-01)" ;\n    onto:hasStep m:payment',
    '"Deprecated (2020-01-01)" ;\n    onto:hasStep m:payment',
  );
  assert.deepEqual(
    processesToPropose(
      index(retired),
      index(retired.replace('"The order has a completed payment."', '"x"')),
    ),
    [],
  );
});

test("change-log candidates are the major change kinds; wording of names is not one", () => {
  const before = parseTurtle(EXAMPLE).triples;
  const candidates = (text) =>
    majorChangeCandidates(before, parseTurtle(text).triples).map((c) => `${c.id}:${c.change}`);
  assert.deepEqual(
    candidates(EXAMPLE.replace('rdfs:label "Customer"', 'rdfs:label "Shopper"')),
    [],
  );
  assert.deepEqual(
    candidates(EXAMPLE.replace('"The order has no payment yet."', '"The order is unpaid."')),
    ["payment.request-on-order:changed"],
  );
  assert.deepEqual(
    candidates(`${EXAMPLE}\nm:customer onto:performs m:ordering.confirm-order .\n`),
    ["customer:changed"],
  );
  assert.deepEqual(
    candidates(
      EXAMPLE.replace(
        'onto:definition "A customer submitted an order."',
        'onto:definition "A customer submitted and confirmed an order."',
      ),
    ),
    ["ordering.order-placed:changed"],
  );
  // An actor or concept the change adds or removes is a candidate as that change.
  assert.deepEqual(
    candidates(
      `${EXAMPLE}\nm:auditor a onto:Actor ; rdfs:label "Auditor" ; onto:definition "Checks the books." .\n`,
    ),
    ["auditor:added"],
  );
  assert.deepEqual(
    candidates(
      EXAMPLE.replace("    onto:hasPart m:ordering.order-line ;\n", "").replace(
        /m:ordering\.order-line a onto:BusinessConcept[\s\S]*?\n\n/,
        "",
      ),
    ),
    ["ordering.order-line:removed"],
  );
});

test("the impact summary lists processes, features, link changes, unrealized steps and glossary cleanup", () => {
  const draft = EXAMPLE.replace(/m:ordering\.confirm-order a onto:Step[\s\S]*?\n\n/, "")
    .replace(
      "onto:hasStep m:ordering.confirm-order, m:ordering.submit-order",
      "onto:hasStep m:ordering.submit-order",
    )
    .replace("    onto:flowsTo m:ordering.confirm-order ;\n", "")
    .replace(
      "    onto:starts m:ordering.confirm-order ;\n",
      "    onto:starts m:ordering.submit-order ;\n",
    )
    .replace("    onto:performs m:ordering.confirm-order .", '    rdfs:comment "no step" .');
  const v = validateModel([{ doc: "d.ttl", text: draft }]);
  assert.deepEqual(errors(v), []);
  const s = impactSummary({
    before: index(EXAMPLE),
    after: v.index,
    mapping: MAPPING,
    glossary: "| Term | Meaning |\n| --- | --- |\n| Order | a request |\n",
  });
  assert.deepEqual(s.processesToPropose, ["ordering.place-order"]);
  assert.deepEqual(s.linkChanges, [
    { category: "checkout", step: "ordering.confirm-order", reason: "removed" },
  ]);
  assert.deepEqual(s.affectedAdrs, ["docs/adr/checkout/0001-a.md"]);
  assert.deepEqual(s.directlyAffectedCategories, ["checkout"]);
  assert.deepEqual(s.unrealizedSystemSteps, []);
  assert.deepEqual(
    s.glossaryCleanup.map((g) => g.term),
    ["Order"],
  );
  assert.ok(
    s.majorChangeCandidates.some(
      (c) => c.id === "ordering.confirm-order" && c.change === "removed",
    ),
  );
  const unrealized = impactSummary({
    before: index(EXAMPLE),
    after: index(
      EXAMPLE.replace(
        '"The customer sends the cart as an order."',
        '"The customer sends the whole cart."',
      ),
    ),
    mapping: { categories: {} },
    glossary: null,
  });
  assert.deepEqual(unrealized.unrealizedSystemSteps, [
    "ordering.confirm-order",
    "ordering.submit-order",
  ]);
});

test("the summary shows unrealized system steps the change touches, and only current ADRs as affected", () => {
  // An open path on a step changes no business composition, so no process becomes
  // Proposed, but the summary shows the step and the rest of its process.
  const openPath = EXAMPLE.replace(
    'rdfs:label "Submit the order" ;',
    'rdfs:label "Submit the order" ;\n    onto:openScope "Resubmitting an order the store rejected."^^onto:OpenPath ;',
  );
  assert.notEqual(openPath, EXAMPLE);
  const touched = impactSummary({
    before: index(EXAMPLE),
    after: index(openPath),
    mapping: { categories: {} },
    glossary: null,
  });
  assert.deepEqual(touched.processesToPropose, []);
  assert.deepEqual(touched.unrealizedSystemSteps, [
    "ordering.confirm-order",
    "ordering.submit-order",
  ]);
  // A retired process's steps need no realizing feature.
  const retired = EXAMPLE.replace(
    'onto:status "Proposed" ;\n    onto:hasStep m:ordering',
    'onto:status "Deprecated (2020-01-30)" ;\n    onto:hasStep m:ordering',
  );
  assert.notEqual(retired, EXAMPLE);
  assert.deepEqual(
    impactSummary({
      before: index(retired),
      after: index(
        retired.replace(
          'rdfs:label "Submit the order" ;',
          'rdfs:label "Submit the order" ;\n    onto:openScope "Resubmitting an order the store rejected."^^onto:OpenPath ;',
        ),
      ),
      mapping: { categories: {} },
      glossary: null,
    }).unrealizedSystemSteps,
    [],
  );
  // A Superseded ADR of an affected feature is no current decision to revise.
  const withHistory = structuredClone(MAPPING);
  withHistory.categories.checkout.adrs.push({
    path: "docs/adr/checkout/0002-old.md",
    status: "Superseded by [ADR 0001](0001-a.md)",
    summary: "s",
  });
  const affected = impactSummary({
    before: index(EXAMPLE),
    after: index(
      EXAMPLE.replace(
        '"The customer sends the cart as an order."',
        '"The customer sends the whole cart."',
      ),
    ),
    mapping: withHistory,
    glossary: null,
  });
  assert.deepEqual(affected.directlyAffectedCategories, ["checkout"]);
  assert.deepEqual(affected.affectedAdrs, ["docs/adr/checkout/0001-a.md"]);
});

test("the alignment plan gates realization and ADR Status and places compliance contracts", () => {
  const plan = alignmentPlan({
    index: index(EXAMPLE),
    mapping: MAPPING,
    processId: "payment.take-payment",
  });
  assert.deepEqual(
    plan.realization.unrealizedSystemSteps,
    [],
    "capture-payment is outside the system",
  );
  assert.deepEqual(plan.blocking, []);
  const handoff = plan.compliance.find(
    (c) => c.kind === "hand-off" && c.event === "payment.payment-completed",
  );
  assert.deepEqual(
    [handoff.from.step, handoff.to.step, handoff.categories],
    ["payment.capture-payment", "ordering.confirm-order", ["checkout"]],
  );
  assert.ok(
    plan.compliance.some(
      (c) =>
        c.kind === "policy" &&
        c.policy === "payment.request-on-order" &&
        c.categories.join() === "payments",
    ),
  );
  assert.deepEqual(plan.compliance.find((c) => c.kind === "rule").categories, [
    "checkout",
    "payments",
  ]);

  const proposedAdr = structuredClone(MAPPING);
  proposedAdr.categories.payments.adrs.push({
    path: "docs/adr/payments/0002-c.md",
    status: "Proposed",
    summary: "s",
  });
  assert.match(
    alignmentPlan({
      index: index(EXAMPLE),
      mapping: proposedAdr,
      processId: "payment.take-payment",
    }).blocking[0],
    /payments.*Proposed 1/,
  );
  const retiredOnly = {
    categories: {
      ...MAPPING.categories,
      payments: {
        adrs: [{ path: "x.md", status: "Deprecated (2020-01-01)" }],
        realizes: ["payment.request-payment"],
      },
    },
  };
  assert.match(
    alignmentPlan({
      index: index(EXAMPLE),
      mapping: retiredOnly,
      processId: "payment.take-payment",
    }).blocking[0],
    /Accepted 0/,
  );
  const unlinked = { categories: { checkout: MAPPING.categories.checkout } };
  assert.match(
    alignmentPlan({ index: index(EXAMPLE), mapping: unlinked, processId: "payment.take-payment" })
      .blocking[0],
    /request-payment" has no realizing feature/,
  );
});

test("criteria run their system steps; cross-process steps run only when current or verified together", () => {
  const plan = (text, together) =>
    alignmentPlan({
      index: index(text),
      mapping: MAPPING,
      processId: "ordering.place-order",
      together,
    });
  const proposed = plan(EXAMPLE).criteria[0];
  assert.deepEqual(
    proposed.processSystemSteps.map((s) => s.step),
    ["ordering.confirm-order", "ordering.submit-order"],
  );
  assert.deepEqual(
    proposed.run,
    [],
    "the payment process is still a target, so its steps are deferred",
  );
  assert.deepEqual(
    proposed.deferred.map((s) => s.step),
    ["payment.capture-payment", "payment.request-payment"],
  );
  assert.deepEqual(
    proposed.outsideSystem.map((s) => s.step),
    ["payment.capture-payment"],
    "outside-system results are given as inputs",
  );
  assert.deepEqual(
    plan(EXAMPLE, ["payment.take-payment"]).criteria[0].run.map((s) => s.step),
    ["payment.request-payment"],
  );
  const current = EXAMPLE.replace(
    'onto:status "Proposed" ;\n    onto:hasStep m:payment',
    'onto:status "Accepted (2020-01-01)" ;\n    onto:hasStep m:payment',
  );
  const handoffs = plan(current).handoffs;
  assert.deepEqual(
    handoffs.map((h) => [h.event, h.counterpart, h.execute]),
    [
      ["ordering.order-placed", "payment.take-payment", true],
      ["payment.payment-completed", "payment.take-payment", true],
    ],
  );
  assert.deepEqual(
    plan(EXAMPLE).handoffs.map((h) => h.execute),
    [false, false],
    "deferred until the counterpart is verified",
  );

  // A cross-process hand-off without a criterion passing through its event blocks the review.
  const uncovered = EXAMPLE.replace(
    "onto:passesThrough m:ordering.order-confirmed, m:ordering.order-placed, m:payment.payment-completed",
    "onto:passesThrough m:ordering.order-confirmed",
  ).replace(
    "    onto:passesThrough m:payment.payment-completed .",
    '    rdfs:comment "no events" .',
  );
  assert.ok(
    plan(uncovered).blocking.some((b) =>
      /hand-off of "ordering.order-placed".*no observation criterion/.test(b),
    ),
  );
});

test("a removed process and any change of a retired process are lifecycle errors", () => {
  const before = index(ACCEPTED);
  const without = ACCEPTED.replace(/m:payment\.take-payment a onto:Process ;[\s\S]*?\n\n/, "");
  assert.ok(
    lifecycleFindings(before, index(without)).some(
      (f) => f.element === "payment.take-payment" && /was removed/.test(f.msg),
    ),
  );
  const payment = 'onto:status "Accepted (2020-01-01)" ;\n    onto:hasStep m:payment';
  const deprecated = (date) =>
    index(
      ACCEPTED.replace(payment, `onto:status "Deprecated (${date})" ;\n    onto:hasStep m:payment`),
    );
  assert.match(
    lifecycleFindings(deprecated("2020-01-01"), deprecated("2020-01-30"))[0].msg,
    /Deprecated is final/,
  );
});

test("Accepted → Proposed is judged against the composition where Accepted appeared", () => {
  const accepted = index(ACCEPTED);
  const edited = ACCEPTED.replace(
    '"The customer authorizes the card charge for the order."',
    '"The customer approves the card charge."',
  );
  const proposed = index(
    edited.replace(
      'onto:status "Accepted (2020-01-01)" ;\n    onto:hasStep m:payment',
      'onto:status "Proposed" ;\n    onto:hasStep m:payment',
    ),
  );
  const iri = `${MODEL}payment.take-payment`;
  // A committed direct edit, then the transition: against the edited base alone it looks unexplained.
  assert.equal(lifecycleFindings(index(edited), proposed).length, 1);
  assert.deepEqual(
    lifecycleFindings(index(edited), proposed, {
      acceptedBaseline: new Map([[iri, { composition: businessComposition(accepted, iri) }]]),
    }),
    [],
  );
});

test("confirmed same-meaning wording moves no Status, affects no feature and is no log candidate", () => {
  const before = index(ACCEPTED);
  const after = index(
    ACCEPTED.replace('rdfs:label "Submit the order"', 'rdfs:label "Submit an order"'),
  );
  const { keys } = sameMeaningKeys(["ordering.submit-order=rdfs:label"], before, after);
  assert.deepEqual(
    processesToPropose(before, after),
    ["ordering.place-order"],
    "unconfirmed: a change",
  );
  assert.deepEqual(processesToPropose(before, after, { sameMeaning: keys }), []);
  const s = impactSummary({ before, after, mapping: MAPPING, glossary: null, sameMeaning: keys });
  assert.deepEqual(
    [s.processesToPropose, s.directlyAffectedCategories, s.affectedAdrs],
    [[], [], []],
  );
  assert.equal(s.diff[0].properties[0].sameMeaning, true, "the confirmed change stays visible");
  const definition = index(
    ACCEPTED.replace('"The order has no payment yet."', '"The order is unpaid."'),
  );
  const confirmed = sameMeaningKeys(
    ["payment.request-on-order=onto:reactionCondition"],
    before,
    definition,
  ).keys;
  assert.deepEqual(
    majorChangeCandidates(before.triples, definition.triples, { sameMeaning: confirmed }),
    [],
  );
});

test("description edits touch no feature; a retirement lists the links it leaves", () => {
  const before = index(ACCEPTED);
  const described = impactSummary({
    before,
    after: index(
      ACCEPTED.replace(
        'onto:summary "From payment request to payment completion."',
        'onto:summary "Payment."',
      ),
    ),
    mapping: MAPPING,
    glossary: null,
  });
  assert.equal(described.same, false);
  assert.deepEqual([described.directlyAffectedCategories, described.processesToPropose], [[], []]);
  const retired = impactSummary({
    before,
    after: index(
      ACCEPTED.replace(
        'onto:status "Accepted (2020-01-01)" ;\n    onto:hasStep m:payment',
        'onto:status "Deprecated (2020-01-30)" ;\n    onto:hasStep m:payment',
      ),
    ),
    mapping: MAPPING,
    glossary: null,
  });
  assert.deepEqual(retired.linkChanges, [
    { category: "payments", step: "payment.request-payment", reason: "retired" },
  ]);
  assert.deepEqual(retired.directlyAffectedCategories, ["payments"]);
  assert.deepEqual(retired.affectedAdrs, ["docs/adr/payments/0001-b.md"]);
});

test("a scoped summary keeps only that process's composition and open scope", () => {
  const before = index(ACCEPTED);
  const after = index(
    ACCEPTED.replace(
      '"The order has a completed payment."',
      '"The order has a receipted payment."',
    ).replace(
      'onto:definition "The customer sends the cart as an order."',
      'onto:definition "The customer sends the whole cart."',
    ),
  );
  const whole = impactSummary({ before, after, mapping: MAPPING, glossary: null });
  assert.deepEqual(whole.processesToPropose, ["ordering.place-order", "payment.take-payment"]);
  const scoped = impactSummary({
    before,
    after,
    mapping: MAPPING,
    glossary: null,
    scope: "payment.take-payment",
  });
  assert.deepEqual(scoped.processesToPropose, ["payment.take-payment"]);
  assert.deepEqual(
    scoped.diff.map((e) => e.id),
    ["payment.take-payment"],
  );
  assert.equal(scoped.scope, "payment.take-payment");
});

test("alignment gates fail closed on invalid inputs and on criteria that execute nothing", () => {
  const plan = (text, mapping = MAPPING, errors = []) =>
    alignmentPlan({ index: index(text), mapping, processId: "payment.take-payment", errors });
  assert.match(
    plan(EXAMPLE, MAPPING, [{ code: "ontology-attribute-enum", where: "d.ttl:9" }]).blocking[0],
    /1 validation error/,
  );
  const malformed = structuredClone(MAPPING);
  malformed.categories.payments.adrs.push({
    path: "docs/adr/payments/0002-c.md",
    status: "proposed",
  });
  assert.ok(
    plan(EXAMPLE, malformed).blocking.some((b) =>
      /payments" has 1 ADR record\(s\) whose Status is invalid/.test(b),
    ),
  );
  // A process whose steps are all outside the system executes no realizing feature.
  const outside = EXAMPLE.replace(
    /(m:payment\.request-payment a onto:Step ;[\s\S]*?onto:stepKind )"system"/,
    '$1"outside-system"',
  );
  const p = plan(outside, { categories: {} });
  assert.ok(
    p.blocking.some((b) => /executes no system step/.test(b)),
    p.blocking.join("\n"),
  );
  assert.equal(p.criteria[0].executesNoSystemStep, true);
});

test("a Superseded process must name an existing process as its replacement", () => {
  const superseded = EXAMPLE.replace(
    'onto:status "Proposed" ;\n    onto:hasStep m:payment',
    'onto:status "Superseded" ;\n    onto:replacedBy m:ghost ;\n    onto:hasStep m:payment',
  );
  const result = validateModel([{ doc: "d.ttl", text: superseded }]);
  assert.ok(
    errors(result).some((f) => f.code === "ontology-attribute-value"),
    JSON.stringify(errors(result)),
  );
});

test("the alignment plan's hand-offs are event and policy hand-offs, never the flow inside a process", () => {
  const plan = alignmentPlan({
    index: index(EXAMPLE),
    mapping: MAPPING,
    processId: "ordering.place-order",
  });
  const handoffs = plan.compliance.filter((c) => c.kind === "hand-off");
  assert.ok(handoffs.length > 0);
  assert.ok(
    handoffs.every((h) => h.event && h.policy),
    JSON.stringify(handoffs),
  );
  assert.ok(
    !handoffs.some(
      (h) => h.from.step === "ordering.submit-order" && h.to.step === "ordering.confirm-order",
    ),
    "submit → confirm is a flow, not a hand-off",
  );
});

test("a same-meaning confirmation never covers a changed closed value such as the step kind", () => {
  const before = index(ACCEPTED);
  const after = index(
    ACCEPTED.replace(
      /(m:payment\.request-payment a onto:Step ;[\s\S]*?onto:stepKind )"system"/,
      '$1"outside-system"',
    ),
  );
  assert.equal(
    sameMeaningKeys(["payment.request-payment=onto:stepKind"], before, after).errors.length,
    1,
  );
});

test("an ADR record whose Status has stray spaces still counts as that Status in the alignment gates", () => {
  const spaced = structuredClone(MAPPING);
  spaced.categories.payments.adrs.push({
    path: "docs/adr/payments/0002-c.md",
    status: "Proposed ",
  });
  assert.ok(
    alignmentPlan({
      index: index(EXAMPLE),
      mapping: spaced,
      processId: "payment.take-payment",
    }).blocking.some((b) =>
      /payments" needs at least one Accepted ADR and no Proposed ADR \(Accepted 1, Proposed 1\)/.test(
        b,
      ),
    ),
  );
});

test("the business model reads the ADR index without Backlog records and leaves the file's object intact", () => {
  const later = { path: "docs/adr/payments/0002-later.md", status: "Backlog", summary: "later" };
  const mapping = structuredClone(MAPPING);
  mapping.categories.payments.adrs.push(later);
  const read = withoutBacklog(mapping);
  assert.deepEqual(
    read.categories.payments.adrs.map((r) => r.path),
    ["docs/adr/payments/0001-b.md"],
  );
  assert.equal(mapping.categories.payments.adrs.length, 2, "the loaded index is not modified");
  assert.deepEqual(read.categories.payments.realizes, MAPPING.categories.payments.realizes);
  // A change never binds or revises a deferred decision.
  assert.deepEqual(currentAdrPaths(mapping.categories.payments), ["docs/adr/payments/0001-b.md"]);
  assert.equal(withoutBacklog(null), null);
});

test("a feature whose decisions are all in Backlog has no current decision for the business model", () => {
  const deferred = structuredClone(MAPPING);
  deferred.categories.payments.adrs = [
    { path: "docs/adr/payments/0002-later.md", status: "Backlog" },
  ];
  const mapping = withoutBacklog(deferred);
  const plan = alignmentPlan({ index: index(EXAMPLE), mapping, processId: "payment.take-payment" });
  assert.ok(
    plan.blocking.some((b) =>
      /payments" needs at least one Accepted ADR and no Proposed ADR \(Accepted 0, Proposed 0\)/.test(
        b,
      ),
    ),
    JSON.stringify(plan.blocking),
  );
  for (const lang of ["ko", "en"]) {
    const next = nextProcessAction({ plan, index: index(EXAMPLE), mapping, lang });
    assert.doesNotMatch(`${next.command} ${next.reason}`, /Backlog|0002-later/);
  }
  // Beside an implemented decision a deferred one changes nothing.
  const both = structuredClone(MAPPING);
  both.categories.payments.adrs.push({
    path: "docs/adr/payments/0002-later.md",
    status: "Backlog",
  });
  const ready = alignmentPlan({
    index: index(EXAMPLE),
    mapping: withoutBacklog(both),
    processId: "payment.take-payment",
  });
  assert.ok(!ready.blocking.some((b) => /payments" needs/.test(b)), JSON.stringify(ready.blocking));
});
