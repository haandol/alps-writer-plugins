import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeMapping } from "../scripts/adr-draft.mjs";

const record = (path, status = "Proposed", summary = path) => ({ path, status, summary });
const base = {
  categories: {
    cart: { feature: "Cart", adrs: [record("docs/adr/cart/0001-cart.md")], dependsOn: [] },
    billing: { feature: "Billing", adrs: [], dependsOn: [] },
  },
};

test("index edits land record by record and keep edits made since the draft started", () => {
  const draft = structuredClone(base);
  draft.categories.cart.adrs.push(record("docs/adr/cart/0002-totals.md"));
  draft.categories.cart.dependsOn = ["billing"];
  draft.categories.orders = { feature: "Orders", adrs: [record("docs/adr/orders/0001-x.md")] };
  const current = structuredClone(base);
  current.categories.billing.feature = "Billing v2";
  current.categories.cart.adrs[0].summary = "edited meanwhile";
  const { merged, conflicts } = mergeMapping(base, draft, current);
  assert.deepEqual(conflicts, []);
  assert.equal(merged.categories.billing.feature, "Billing v2");
  assert.equal(merged.categories.cart.adrs[0].summary, "edited meanwhile");
  assert.deepEqual(
    merged.categories.cart.adrs.map((r) => r.path),
    ["docs/adr/cart/0001-cart.md", "docs/adr/cart/0002-totals.md"],
  );
  assert.deepEqual(merged.categories.cart.dependsOn, ["billing"]);
  assert.equal(merged.categories.orders.feature, "Orders");
});

test("the same field or record changed both ways is a conflict, and drops never delete", () => {
  const draft = structuredClone(base);
  draft.categories.cart.feature = "Basket";
  draft.categories.cart.adrs[0].summary = "draft summary";
  delete draft.categories.billing;
  const current = structuredClone(base);
  current.categories.cart.feature = "Shopping cart";
  current.categories.cart.adrs[0].summary = "live summary";
  const { merged, conflicts } = mergeMapping(base, draft, current);
  assert.deepEqual(conflicts, [
    "cart.feature changed in the index since the draft started",
    "cart: the record of docs/adr/cart/0001-cart.md changed in the index since the draft started",
  ]);
  assert.ok(merged.categories.billing, "a category the draft dropped stays");
});

test("a project without an index merges category metadata only: ADRs register by their files", () => {
  const draft = {
    categories: {
      cart: { feature: "Cart", adrs: [record("docs/adr/cart/0001-cart.md")], dependsOn: [] },
    },
  };
  const { merged, conflicts } = mergeMapping(null, draft, null);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(merged, { categories: { cart: { feature: "Cart", dependsOn: [] } } });
});

test("a derived index takes the draft's metadata and never gains an adrs list", () => {
  const derived = { categories: { cart: { feature: "Cart", dependsOn: [] } } };
  const draft = {
    categories: {
      cart: { feature: "Cart", dependsOn: ["billing"], adrs: [record("docs/adr/cart/0002-x.md")] },
      billing: { feature: "Billing", dependsOn: [] },
    },
  };
  const { merged, conflicts } = mergeMapping(derived, draft, derived);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(merged, {
    categories: {
      cart: { feature: "Cart", dependsOn: ["billing"] },
      billing: { feature: "Billing", dependsOn: [] },
    },
  });
});
