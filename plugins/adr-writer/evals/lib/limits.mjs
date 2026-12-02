// Eval size limits shared by the runners and their tests (no installed dependencies).

/**
 * One model request should finish in about a minute on the routine model; a case
 * that needs longer is too large to be a useful eval, so no case may extend this.
 */
export const AGENT_TIMEOUT_CAP_MS = 120_000;
/** Target effort is fixed, so time, cost and behaviour do not follow a CLI default. */
export const DEFAULT_EFFORT = "medium";
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

/** A case may ask for more time than the run timeout, up to the cap or a longer run timeout. */
export function caseTimeoutMs(options, item) {
  const runMs = options.timeout * 1000;
  return Math.max(runMs, Math.min(item.agentTimeoutMs ?? 0, AGENT_TIMEOUT_CAP_MS));
}

/**
 * Opus thinks and explores more than the routine model, so its requests get longer.
 * No model (or `default`) means the client's configured default, known only from the
 * response; it may be Opus, and a timeout settles as an unrepeated error.
 */
export const SLOW_MODEL_FACTOR = 2.5;
const SLOW_TARGET = /^(?:default)?$|opus/i;
export function requestTimeoutMs(timeoutMs, model) {
  return SLOW_TARGET.test(String(model ?? ""))
    ? Math.round(timeoutMs * SLOW_MODEL_FACTOR)
    : timeoutMs;
}
