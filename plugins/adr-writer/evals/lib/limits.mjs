// Eval size limits shared by the runners and their tests (no installed dependencies).

/**
 * One model request should finish in about a minute on the routine model; a case
 * that needs longer is too large to be a useful eval, so no case may extend this.
 */
export const AGENT_TIMEOUT_CAP_MS = 120_000;
/** Target effort is fixed, so time, cost and behaviour do not follow a CLI default. */
export const DEFAULT_EFFORT = "medium";
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];

/**
 * Opus thinks and explores more than the routine model on the same request, so its
 * requests get proportionally longer; every other model keeps the cap.
 */
export const SLOW_MODEL_FACTOR = 2.5;
export function requestTimeoutMs(timeoutMs, model) {
  return /opus/i.test(String(model ?? "")) ? Math.round(timeoutMs * SLOW_MODEL_FACTOR) : timeoutMs;
}
