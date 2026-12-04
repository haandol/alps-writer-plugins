#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

try {
  readFileSync(0);
} catch {
  /* A caller may provide no stdin. */
}
const skill = fileURLToPath(new URL("../SKILL.md", import.meta.url));
const directive = [
  "[Report-writing directive] Use report-writer for explicit report requests or when connected conditions, relationships or evidence need structured explanation; read " +
    skill +
    " first. Answer short, simple requests in chat without files, browser opening or quizzes; if usefulness is unclear, ask once. Reuse the user's delivery choice; silence is not permission. The owning workflow keeps its inspection, verdict and edit permissions; review-only stays review-only.",
].join("\n");
process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: directive },
  }) + "\n",
);
