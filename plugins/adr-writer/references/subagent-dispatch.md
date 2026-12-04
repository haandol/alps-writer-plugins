# Review orchestration contract

Read this file completely before planning a review role, together with
`non-invasive-harness.md`. The calling skill owns the required perspectives,
inputs, evidence and output contract; you choose the orchestration.

## Provider capability gate

When the environment is known not to support subagents, use a main-session or
tool-supported path that preserves the required perspectives and evidence.

A dispatch returning `validation_error` with
`Invalid 'input': value did not match any expected variant` means the provider
does not support it: do not retry the same orchestration through another role.
Treat the capability as unavailable for the rest of the command, choose another
strategy, and record the limitation only when it affects review confidence.

## Orchestration discretion

Use any of these paths, alone or combined:

- a discoverable named agent;
- generic read-only subagents, each reading its
  `${CLAUDE_PLUGIN_ROOT}/agents/*.md` role file from an absolute path, or given
  the role text when it cannot;
- a distinct main-session pass over the original material;
- one context for several mechanical roles, when sharing it cannot anchor or
  contaminate a required independent judgment.

Choose by risk, context size, capability, latency and cost rather than a fixed
topology. Run independent read-only reviews and checks concurrently within
capacity, sharing one test run's actual output among reviewers; sequence only
work that consumes another result or would conflict on a fixture, worktree or
external quota, not by the report's reading order.

Give a subagent its task inputs separately and ask only for the role file's
output contract, not an instruction echo, raw input dump, private reasoning or
exploratory transcript.

Where the calling skill requires conclusions to stay independent until
synthesis, keep one perspective's result out of the other's input, whether
through subagents or separately grounded passes; agent count and type are not
part of the persisted contract.
