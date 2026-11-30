// Eval size limits shared by the runners and their tests (no installed dependencies).

/**
 * One model request should finish in about a minute on the routine model; a case
 * that needs longer is too large to be a useful eval, so no case may extend this.
 */
export const AGENT_TIMEOUT_CAP_MS = 120_000;
/** Target effort is fixed, so time, cost and behaviour do not follow a CLI default. */
export const DEFAULT_EFFORT = "medium";
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
