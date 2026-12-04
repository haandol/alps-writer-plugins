// Give every test the same budget under a bare `bun test` as under the runner.
// scripts/run-tests.mjs starts each file with `--timeout 600000`, because browser,
// git and CLI tests legitimately run for several seconds on a loaded machine and
// each of their waits returns as soon as its condition holds. A bare `bun test`
// falls back to Bun's 5 s default, which those tests exceed on slower hosts, and an
// abandoned browser test then detaches frames under the next one. bunfig.toml has no
// timeout setting, and `setDefaultTimeout` in a preload covers only the first file,
// so each test file is loaded with that call in front. The call keeps the file on
// one line, so reported line numbers stay the same. A file's own
// `setDefaultTimeout` or a per-test timeout still overrides it; this default also
// supersedes `--timeout` on the command line.
import { plugin } from "bun";
import { readFileSync } from "node:fs";

const BUDGET_MS = 600_000;
const PREFIX = `import { setDefaultTimeout as __setTestBudget } from "bun:test"; __setTestBudget(${BUDGET_MS});`;

plugin({
  name: "test-timeout",
  setup(build) {
    build.onLoad({ filter: /\.test\.(mjs|ts)$/ }, ({ path }) => {
      const source = readFileSync(path, "utf8");
      // A shebang must stay first; the call joins the line after it.
      const at = source.startsWith("#!") ? source.indexOf("\n") + 1 : 0;
      return {
        contents: source.slice(0, at) + PREFIX + source.slice(at),
        loader: path.endsWith(".ts") ? "ts" : "js",
      };
    });
  },
});
