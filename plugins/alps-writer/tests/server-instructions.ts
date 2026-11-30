import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The instructions an MCP client receives when it connects to the server. */
export async function serverInstructions(): Promise<string> {
  const client = new Client({ name: "alps-guidance-test", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(PLUGIN_ROOT, "src", "index.ts")],
      cwd: PLUGIN_ROOT,
      stderr: "pipe",
    }),
  );
  try {
    const instructions = client.getInstructions();
    assert.ok(instructions, "the server sends instructions");
    return instructions;
  } finally {
    await client.close();
  }
}
