// A category that depends on another context must say what it relies on in its
// own ADR. The structure lint recognizes a Relied-on boundary only by its two
// syntactic forms — a heading or the template's bold group label — and never by
// the words appearing inside a sentence.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLint, withTmp, write } from "./helpers.mjs";

const adr = (title, contract) => `# ADR 0001: ${title}

Date: 2026-12-09

## Status

Proposed

## Purpose

p

## Decision Drivers

- a
- b
- c

## Decision

d

### Requirement contract

${contract}

### Alternatives

- x: y

## Consequences

ok
`;

function seed(dir, { contract, dependsOn = ["identity/login"] }) {
  write(dir, "docs/adr/identity/login/0001-login.md", adr("Login", "- 로그인한 사용자만 주문한다"));
  write(dir, "docs/adr/billing/invoice/0001-invoice.md", adr("Invoice", contract));
  write(
    dir,
    "docs/adr/.mapping.json",
    JSON.stringify({
      categories: {
        "identity/login": {
          feature: "Login",
          adrs: [
            { path: "docs/adr/identity/login/0001-login.md", status: "Proposed", summary: "s" },
          ],
          dependsOn: [],
        },
        "billing/invoice": {
          feature: "Invoice",
          adrs: [
            { path: "docs/adr/billing/invoice/0001-invoice.md", status: "Proposed", summary: "s" },
          ],
          dependsOn,
        },
      },
    }),
  );
}

const warned = (dir) =>
  parseLint(dir)
    .warnings.filter((w) => w.rule === "dependson-without-relied-on")
    .map((w) => w.msg.split('"')[1]);

test("a cross-context dependsOn without a Relied-on boundary is warned", () => {
  withTmp((dir) => {
    seed(dir, { contract: "- 세금계산서는 주문마다 한 장이다" });
    assert.deepEqual(warned(dir), ["billing/invoice"]);
  });
});

test("the words inside a sentence are not a Relied-on boundary", () => {
  withTmp((dir) => {
    seed(dir, { contract: "- 이 ADR의 Relied-on boundary는 나중에 채운다" });
    assert.deepEqual(warned(dir), ["billing/invoice"]);
  });
});

test("a heading or the bold group label declares the boundary", () => {
  for (const contract of [
    "#### Relied-on boundary\n\n- Identity의 로그인 완료 사건에 기댄다",
    "**Relied-on boundary**\n\n- Identity의 로그인 완료 사건에 기댄다",
    "- **Relied-on boundary**: Identity의 로그인 완료 사건에 기댄다",
  ])
    withTmp((dir) => {
      seed(dir, { contract });
      assert.deepEqual(warned(dir), [], contract.split("\n")[0]);
    });
});

test("a label inside a fenced example does not count, and a same-context edge needs none", () => {
  withTmp((dir) => {
    seed(dir, { contract: "```\n**Relied-on boundary**\n```" });
    assert.deepEqual(warned(dir), ["billing/invoice"]);
  });
  withTmp((dir) => {
    seed(dir, { contract: "- 같은 컨텍스트 안의 선행 결정", dependsOn: [] });
    assert.deepEqual(warned(dir), []);
  });
});
