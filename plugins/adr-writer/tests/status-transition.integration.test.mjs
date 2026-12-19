import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  cachedRepo,
  initRepo,
  runStatusTransition,
  seedRuleDocs,
  withTmp,
  write,
} from "./helpers.mjs";

test("status transition uses a custom index and never falls back to another index", () => {
  withTmp((dir) => {
    const adrPath = "spec/decisions/ordering/0001-order.md";
    const indexPath = "spec/decisions/current.json";
    const original = "# ADR 0001: Order\n\n## Status\n\nProposed\n";
    const index = JSON.stringify({
      categories: {
        ordering: {
          adrs: [
            {
              path: adrPath,
              status: "Proposed",
              summary: "Order",
            },
          ],
        },
      },
    });
    const defaultIndex = write(dir, "docs/adr/.mapping.json", '{"categories":{}}\n');
    const script = fileURLToPath(new URL("../scripts/adr-status-transition.mjs", import.meta.url));
    for (const mode of ["index", "directory", "environment"]) {
      write(dir, adrPath, original);
      const selected = mode === "directory" ? "spec/decisions/.mapping.json" : indexPath;
      write(dir, selected, index);
      const args =
        mode === "index"
          ? ["--index", selected]
          : mode === "directory"
            ? ["--adr-dir", "spec/decisions"]
            : [];
      const env = {
        ...process.env,
        ALPS_ADR_MAPPING: mode === "environment" ? selected : "missing.json",
      };
      const result = spawnSync(
        process.execPath,
        [script, adrPath, "Accepted (2026-11-14)", "--root", dir, ...args],
        {
          encoding: "utf8",
          env,
        },
      );
      assert.equal(result.status, 0, result.stderr);
      assert.match(readFileSync(path.join(dir, adrPath), "utf8"), /Accepted \(2026-11-14\)/);
      assert.equal(
        JSON.parse(readFileSync(path.join(dir, selected), "utf8")).categories.ordering.adrs[0]
          .status,
        "Accepted (2026-11-14)",
      );
      assert.equal(readFileSync(defaultIndex, "utf8"), '{"categories":{}}\n');
    }
    write(dir, adrPath, original);
    const missing = spawnSync(
      process.execPath,
      [script, adrPath, "Accepted (2026-11-14)", "--root", dir, "--index", "missing.json"],
      { encoding: "utf8" },
    );
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /mapping file does not exist/);
    assert.equal(readFileSync(path.join(dir, adrPath), "utf8"), original);
    assert.equal(readFileSync(defaultIndex, "utf8"), '{"categories":{}}\n');
  });
});

function seedRepo(dir) {
  cachedRepo(dir, "status-transition: seed", (at) => {
    initRepo(at);
    seedRuleDocs(at);
    write(
      at,
      "docs/adr/analytics/0001-truth.md",
      "# ADR 0001: Truth\n\n## Status\n\nProposed\n\n## Context\n\nContext.\n",
    );
    write(
      at,
      "docs/adr/voicechat/0003-call-mission.md",
      "# ADR 0003: Call mission\n\n## Status\n\nProposed\n\n## Context\n\nContext.\n",
    );
    write(
      at,
      "docs/adr/.mapping.json",
      `${JSON.stringify(
        {
          categories: {
            analytics: {
              adrs: [
                {
                  path: "docs/adr/analytics/0001-truth.md",
                  status: "Proposed",
                  summary: "analytics summary",
                },
              ],
            },
            voicechat: {
              adrs: [
                {
                  path: "docs/adr/voicechat/0003-call-mission.md",
                  status: "Proposed",
                  summary: "old call summary",
                },
              ],
            },
          },
        },
        null,
        2,
      )}\n`,
    );
  });
}

test("status transition changes only the mapping record with the exact ADR path", () => {
  withTmp((dir) => {
    seedRepo(dir);

    const result = runStatusTransition(dir, [
      "docs/adr/voicechat/0003-call-mission.md",
      "Accepted (2026-08-12)",
      "--summary",
      "new call summary",
    ]);

    assert.equal(result.code, 0, result.stdout);
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(mapping.categories.analytics.adrs[0].status, "Proposed");
    assert.equal(mapping.categories.analytics.adrs[0].summary, "analytics summary");
    assert.equal(mapping.categories.voicechat.adrs[0].status, "Accepted (2026-08-12)");
    assert.equal(mapping.categories.voicechat.adrs[0].summary, "new call summary");
    assert.match(
      readFileSync(path.join(dir, "docs/adr/voicechat/0003-call-mission.md"), "utf8"),
      /## Status\n\nAccepted \(2026-08-12\)/,
    );
    assert.match(
      readFileSync(path.join(dir, "docs/adr/analytics/0001-truth.md"), "utf8"),
      /## Status\n\nProposed/,
    );
  });
});

test("status transition on a derived index writes only the ADR body, its Summary line included", () => {
  withTmp((dir) => {
    seedRepo(dir);
    const mappingPath = path.join(dir, "docs/adr/.mapping.json");
    const derived = `${JSON.stringify({ categories: { analytics: {}, voicechat: {} } }, null, 2)}\n`;
    write(dir, "docs/adr/.mapping.json", derived);

    const result = runStatusTransition(dir, [
      "docs/adr/voicechat/0003-call-mission.md",
      "Accepted (2026-08-12)",
      "--summary",
      "new call summary",
    ]);

    assert.equal(result.code, 0, result.stdout);
    assert.equal(readFileSync(mappingPath, "utf8"), derived);
    assert.equal(
      readFileSync(path.join(dir, "docs/adr/voicechat/0003-call-mission.md"), "utf8"),
      "# ADR 0003: Call mission\n\nSummary: new call summary\n\n## Status\n\nAccepted (2026-08-12)\n\n## Context\n\nContext.\n",
    );
  });
});

test("status transition reads Status from the body and brings a stale legacy record into line", () => {
  withTmp((dir) => {
    seedRepo(dir);
    const mappingPath = path.join(dir, "docs/adr/.mapping.json");
    const mapping = JSON.parse(readFileSync(mappingPath, "utf8"));
    mapping.categories.voicechat.adrs[0].status = "Accepted (2026-08-11)";
    write(dir, "docs/adr/.mapping.json", `${JSON.stringify(mapping, null, 2)}\n`);

    const result = runStatusTransition(dir, [
      "docs/adr/voicechat/0003-call-mission.md",
      "Accepted (2026-08-12)",
    ]);

    assert.equal(result.code, 0, result.stdout);
    const after = JSON.parse(readFileSync(mappingPath, "utf8"));
    assert.equal(after.categories.voicechat.adrs[0].status, "Accepted (2026-08-12)");
    assert.match(
      readFileSync(path.join(dir, "docs/adr/voicechat/0003-call-mission.md"), "utf8"),
      /## Status\n\nAccepted \(2026-08-12\)/,
    );
  });
});

test("status transition refuses a file outside a category folder or not named as an ADR", () => {
  withTmp((dir) => {
    seedRepo(dir);
    const mappingPath = path.join(dir, "docs/adr/.mapping.json");
    const beforeMapping = readFileSync(mappingPath, "utf8");
    const root = write(dir, "docs/adr/0009-root.md", "# ADR 0009: Root\n\n## Status\n\nProposed\n");
    const log = write(
      dir,
      "docs/adr/voicechat/decision-log.md",
      "# Log\n\n## Status\n\nProposed\n",
    );
    for (const [file, why] of [
      ["docs/adr/0009-root.md", /not an ADR of a category folder/],
      ["docs/adr/voicechat/decision-log.md", /not an ADR file/],
    ]) {
      const result = runStatusTransition(dir, [file, "Accepted (2026-08-12)"]);
      assert.equal(result.code, 1);
      assert.match(result.stdout, why);
    }
    assert.equal(readFileSync(mappingPath, "utf8"), beforeMapping);
    assert.match(readFileSync(root, "utf8"), /Proposed/);
    assert.match(readFileSync(log, "utf8"), /Proposed/);
  });
});

test("status transition ignores Status headings inside fenced code blocks", () => {
  withTmp((dir) => {
    seedRepo(dir);
    write(
      dir,
      "docs/adr/voicechat/0003-call-mission.md",
      [
        "# ADR 0003: Call mission",
        "",
        "## Status",
        "",
        "Proposed",
        "",
        "## Context",
        "",
        "```markdown",
        "## Status",
        "Example only",
        "```",
        "",
      ].join("\n"),
    );

    const result = runStatusTransition(dir, [
      "docs/adr/voicechat/0003-call-mission.md",
      "Accepted (2026-08-12)",
    ]);

    assert.equal(result.code, 0, result.stdout);
    const body = readFileSync(path.join(dir, "docs/adr/voicechat/0003-call-mission.md"), "utf8");
    assert.match(body, /## Status\n\nAccepted \(2026-08-12\)/);
    assert.match(body, /```markdown\n## Status\nExample only\n```/);
  });
});

test("status transition rejects summaries that violate the mapping schema", () => {
  withTmp((dir) => {
    seedRepo(dir);
    const mappingPath = path.join(dir, "docs/adr/.mapping.json");
    const adrPath = path.join(dir, "docs/adr/voicechat/0003-call-mission.md");
    const beforeMapping = readFileSync(mappingPath, "utf8");
    const beforeAdr = readFileSync(adrPath, "utf8");

    for (const summary of ["two\nlines", "x".repeat(241)]) {
      const result = runStatusTransition(dir, [
        "docs/adr/voicechat/0003-call-mission.md",
        "Accepted (2026-08-12)",
        "--summary",
        summary,
      ]);

      assert.equal(result.code, 2);
      assert.match(result.stdout, /--summary must be one line and at most 240 characters/);
      assert.equal(readFileSync(mappingPath, "utf8"), beforeMapping);
      assert.equal(readFileSync(adrPath, "utf8"), beforeAdr);
    }
  });
});

test("status transition writes the Status value without stray spaces from its argument", () => {
  withTmp((dir) => {
    seedRepo(dir);
    const result = runStatusTransition(dir, [
      "docs/adr/analytics/0001-truth.md",
      " Accepted (2026-08-12) ",
    ]);
    assert.equal(result.code, 0, result.stdout);
    const mapping = JSON.parse(readFileSync(path.join(dir, "docs/adr/.mapping.json"), "utf8"));
    assert.equal(mapping.categories.analytics.adrs[0].status, "Accepted (2026-08-12)");
    assert.match(
      readFileSync(path.join(dir, "docs/adr/analytics/0001-truth.md"), "utf8"),
      /## Status\n\nAccepted \(2026-08-12\)\n/,
    );
  });
});
