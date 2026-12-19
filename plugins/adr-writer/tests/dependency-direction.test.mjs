// A category that depends on another context must say what it relies on in its
// own ADR. The structure lint recognizes a Relied-on boundary only by its two
// syntactic forms — a heading or the template's bold group label — and never by
// the words appearing inside a sentence.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { PLUGIN_ROOT, TEMPLATES, parseLint, withTmp, write } from "./helpers.mjs";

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

// Coupling: another context is relied on through its published element, never
// a link to its ADR file, and a providing ADR never links the consumers that
// depend on it — adding a decision must edit no ADR it does not own.
const linked = (title, related, status = "Proposed") =>
  adr(title, "- 규칙").replace("## Status\n\nProposed", `## Status\n\n${status}`) +
  `\n## Related\n\n${related}\n`;

function seedLinks(dir, { invoice, session, login = "" }) {
  write(dir, "docs/adr/identity/login/0001-login.md", linked("Login", login));
  write(dir, "docs/adr/identity/session/0001-session.md", linked("Session", session));
  write(dir, "docs/adr/billing/invoice/0001-invoice.md", linked("Invoice", invoice));
  const entry = (feature, file, dependsOn) => ({
    feature,
    adrs: [{ path: `docs/adr/${file}`, status: "Proposed", summary: "s" }],
    dependsOn,
  });
  write(
    dir,
    "docs/adr/.mapping.json",
    JSON.stringify({
      categories: {
        "identity/login": entry("Login", "identity/login/0001-login.md", []),
        "identity/session": entry("Session", "identity/session/0001-session.md", [
          "identity/login",
        ]),
        "billing/invoice": entry("Invoice", "billing/invoice/0001-invoice.md", []),
      },
    }),
  );
}

const coupling = (dir, rule) =>
  parseLint(dir)
    .warnings.filter((w) => w.rule === rule)
    .map((w) => w.where);

test("a link to another context's ADR is warned; a same-context link is not", () => {
  withTmp((dir) => {
    seedLinks(dir, {
      invoice: "- [로그인](../../identity/login/0001-login.md)",
      session: "- [로그인](../login/0001-login.md)",
    });
    assert.deepEqual(coupling(dir, "cross-context-adr-link"), [
      "docs/adr/billing/invoice/0001-invoice.md",
    ]);
  });
});

test("a body link to another context's ADR is warned with its line", () => {
  withTmp((dir) => {
    seedLinks(dir, {
      invoice: "none",
      session: "none",
    });
    write(
      dir,
      "docs/adr/billing/invoice/0001-invoice.md",
      adr("Invoice", "- [로그인](../../identity/login/0001-login.md)에 기댄다"),
    );
    const where = coupling(dir, "cross-context-adr-link");
    assert.equal(where.length, 1);
    assert.match(where[0], /^docs\/adr\/billing\/invoice\/0001-invoice\.md:\d+$/);
  });
});

test("a provider linking its consumer is warned; the consumer linking its provider is not", () => {
  withTmp((dir) => {
    seedLinks(dir, {
      invoice: "none",
      session: "- [로그인](../login/0001-login.md)",
      login: "- [세션](../session/0001-session.md)",
    });
    assert.deepEqual(coupling(dir, "provider-links-consumer"), [
      "docs/adr/identity/login/0001-login.md",
    ]);
  });
});

test("a retired ADR's lifecycle link is exempt from the coupling checks", () => {
  withTmp((dir) => {
    seedLinks(dir, {
      invoice: "- [로그인](../../identity/login/0001-login.md)",
      session: "none",
    });
    write(
      dir,
      "docs/adr/billing/invoice/0001-invoice.md",
      linked(
        "Invoice",
        "- [로그인](../../identity/login/0001-login.md)",
        "Superseded by [ADR 0001](../../identity/login/0001-login.md)",
      ),
    );
    assert.deepEqual(coupling(dir, "cross-context-adr-link"), []);
  });
});

// This repository's own ADR set is the reference: it keeps no cross-context ADR
// link and no provider linking its consumer, so a regression shows up here.
test("this repository's ADRs keep no cross-context or provider-to-consumer link", () => {
  const repo = path.resolve(PLUGIN_ROOT, "../..");
  const found = parseLint(repo).warnings.filter((w) =>
    ["cross-context-adr-link", "provider-links-consumer"].includes(w.rule),
  );
  assert.deepEqual(
    found.map((w) => `${w.rule} ${w.where}`),
    [],
  );
});

// Authoring, review and /adr-new carry the coupling rules into every new ADR.
test("authoring, review and adr-new guidance carry the coupling rules", () => {
  const read = (rel) => readFileSync(path.join(PLUGIN_ROOT, rel), "utf8");
  const rules = readFileSync(path.join(TEMPLATES, "authoring-rules.md"), "utf8");
  for (const phrase of [
    "**No single point of change.**",
    "**Coupling: minimal inside a context, removed across contexts.**",
    "never link another context's ADR file",
    "one ADR in that context owns the translation",
    "first propose re-placing the decision",
  ])
    assert.ok(rules.includes(phrase), phrase);
  const reviewer = read("agents/adr-reviewer.md");
  assert.match(
    reviewer,
    /another context's ADR file and a provider ADR linking or listing its consumers are `FIX_REQUIRED`/,
  );
  assert.match(reviewer, /advisory placement proposal/);
  assert.match(read("skills/adr-new/SKILL.md"), /Another context is never linked/);
  assert.match(read("skills/adr-new/references/approval-and-save.md"), /- Other ADRs edited:/);
  assert.match(read("references/feature-boundaries.md"), /remove it across contexts/);
});
