// Eval size limits shared by the runners and their tests (no installed dependencies).

/**
 * Every target request gets the same limit, sized for the routine model (Opus 5.5)
 * at the fixed effort. A case that needs longer is too large to be a useful eval:
 * shrink it into a focused probe or remove it. `--timeout` may lower or raise the
 * limit for one run; no case changes it.
 */
export const REQUEST_TIMEOUT_MS = 300_000;
/** Target effort is fixed, so time, cost and behaviour do not follow a CLI default. */
export const DEFAULT_EFFORT = "medium";
export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
