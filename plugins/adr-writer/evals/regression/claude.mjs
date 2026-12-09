import { lstatSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { runAgentProcess } from "../lib/agent-process.mjs";

/**
 * The CLI's working directory. The target has no host file tools, and the fixture
 * MCP server carries its own root, so the directory only enters the CLI's system
 * prompt. A per-run directory would make every repeat a new prompt that writes its
 * own cache; one fixed empty directory lets an identical request read it. A
 * request's `cwd` still names the fixture for injected test targets; the CLI
 * never runs there.
 */
const uid = process.getuid?.();
export const TARGET_CWD = path.join(os.tmpdir(), `adr-eval-target${uid == null ? "" : `-${uid}`}`);

/** The fixed directory, refused unless it is this user's own. */
function targetCwd() {
  mkdirSync(TARGET_CWD, { recursive: true, mode: 0o700 });
  const stat = lstatSync(TARGET_CWD);
  if (!stat.isDirectory() || (uid != null && stat.uid !== uid))
    throw new Error(`${TARGET_CWD} is not a private directory of this user`);
  return TARGET_CWD;
}

/** Isolate evaluation context and tools while reusing the configured provider credentials privately. */
export async function invokeClaude({
  prompt,
  config,
  model,
  schema,
  timeoutMs = 300_000,
  executable = "claude",
  bedrock,
  effort,
}) {
  if (bedrock && (!bedrock.profile || !bedrock.region || !model))
    throw new Error("Explicit Bedrock target requires profile, region and model");
  const environment = { ...process.env };
  if (bedrock) {
    // The caller selected an AWS profile. Do not let unrelated static/bearer
    // credentials or another provider override it in the child process.
    for (const name of [
      "AWS_BEARER_TOKEN_BEDROCK",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
      "AWS_SESSION_TOKEN",
      "CLAUDE_CODE_USE_VERTEX",
      "CLAUDE_CODE_USE_FOUNDRY",
    ])
      delete environment[name];
    Object.assign(environment, {
      CLAUDE_CODE_USE_BEDROCK: "1",
      AWS_PROFILE: bedrock.profile,
      AWS_REGION: bedrock.region,
    });
  }
  const args = [
    "--bare",
    ...(bedrock
      ? [
          "--setting-sources",
          "",
          "--settings",
          JSON.stringify({
            env: {
              CLAUDE_CODE_USE_BEDROCK: "1",
              AWS_PROFILE: bedrock.profile,
              AWS_REGION: bedrock.region,
            },
          }),
        ]
      : []),
    "--disable-slash-commands",
    "-p",
    "--output-format",
    "json",
    "--tools",
    "",
    "--strict-mcp-config",
    "--mcp-config",
    config ?? '{"mcpServers":{}}',
    "--no-session-persistence",
    ...(config ? ["--allowedTools", "mcp__fixture__*"] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    ...(schema ? ["--json-schema", JSON.stringify(schema)] : []),
  ];
  const result = await runAgentProcess(executable, args, {
    cwd: targetCwd(),
    env: environment,
    input: prompt,
    timeoutMs,
    stdoutLimit: 8 * 1024 * 1024,
    stderrLimit: 2 * 1024 * 1024,
  });
  if (!result.ok) {
    throw new Error(
      `${result.error ?? `Claude exited ${result.status}`}: ${result.stderr.slice(-1200) || result.stdout.slice(-1200)}`,
    );
  }
  let json;
  try {
    json = JSON.parse(result.stdout);
  } catch {
    throw new Error("Claude returned non-JSON output");
  }
  if (json.is_error)
    throw new Error(`Claude error: ${json.result ?? JSON.stringify(json.errors ?? [])}`);
  const text = json.result ?? "";
  if (!text.trim() && !json.structured_output) throw new Error("Claude returned no result");
  return {
    text,
    structured: json.structured_output ?? null,
    ms: result.ms,
    usage: json.usage ?? null,
    costUSD: json.total_cost_usd ?? null,
    models: Object.keys(json.modelUsage ?? {}),
  };
}
