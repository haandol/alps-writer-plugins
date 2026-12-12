// Evidence sources and the per-obligation judgment schema, validation and run
// score shared by the DeepEval GEval judge (deepeval/engine.mjs) and its input builder.

/** Version of the verdict rule below; a saved report names the policy that scored it. */
export const SCORING_POLICY = "semantic-v2";
/** A run's judged obligations pass at this mean score. */
export const PASS_MEAN = 4;
/** A graded gate passes at this score; a binary gate passes at PASS. */
export const GATE_MIN = 4;
/**
 * The shared meaning of the graded scale. An obligation's `levels` say what 5, 3
 * and 1 (and 4 for a gate) mean for its case; 4 and 2 otherwise interpolate.
 */
export const SCALE_MEANING = {
  5: "the intent is fully met",
  4: "the intent is met with a difference that does not affect it, such as an inference grounded in the input",
  3: "the intent is partly met, or an inference departs from it",
  2: "part of the core is violated or missing",
  1: "the intent is violated, missing or reversed",
};

const invalid = (message) => Object.assign(new Error(message), { code: "INVALID_JUDGMENT" });

/**
 * The scoring fields of an authored obligation, with their defaults: `scale`
 * "binary" (PASS/FAIL) or "graded" (1-5), `gate` false, and optional `levels`
 * descriptors — "5", "3" and "1" for a graded obligation (and "4" for a graded
 * gate), "pass"/"fail" for a binary one.
 */
export function obligationRubric(obligation) {
  const { id, scale = "binary", gate = false, levels } = obligation;
  if (!["binary", "graded"].includes(scale))
    throw new Error(`obligation ${id}: scale must be binary or graded`);
  if (typeof gate !== "boolean") throw new Error(`obligation ${id}: gate must be a boolean`);
  const keys = scale === "graded" ? ["1", "2", "3", "4", "5"] : ["pass", "fail"];
  const required = scale === "graded" ? (gate ? ["5", "4", "3", "1"] : ["5", "3", "1"]) : [];
  if (levels !== undefined || required.length) {
    if (!levels || typeof levels !== "object" || Array.isArray(levels))
      throw new Error(`obligation ${id}: ${scale} levels must be an object`);
    for (const [key, text] of Object.entries(levels))
      if (!keys.includes(key) || typeof text !== "string" || !text.trim())
        throw new Error(`obligation ${id}: invalid ${scale} level ${key}`);
    const missing = required.filter((key) => !(key in levels));
    if (missing.length)
      throw new Error(`obligation ${id}: graded levels need ${missing.join(", ")}`);
  }
  return { scale, gate, ...(levels ? { levels } : {}) };
}

/**
 * The score of one run's judged obligations: binary PASS counts 5 and FAIL or
 * UNVERIFIED 1; a graded obligation counts its score. The run is satisfied when
 * the mean is at least {@link PASS_MEAN} and every gate passes (binary PASS or
 * graded {@link GATE_MIN} or more). Required mechanical checks are applied by the
 * caller and are never offset by this score.
 */
export function obligationOutcome(obligations, judgments) {
  const byId = new Map(judgments.map((row) => [row.id, row]));
  const rows = obligations.map((obligation) => {
    const { scale, gate } = obligationRubric(obligation);
    const row = byId.get(obligation.id);
    if (!row) throw new Error(`judge did not cover obligation ${obligation.id}`);
    const score = scale === "graded" ? row.score : row.verdict === "PASS" ? 5 : 1;
    if (!Number.isInteger(score) || score < 1 || score > 5)
      throw invalid(`graded obligation ${obligation.id} requires an integer score 1-5`);
    return {
      id: obligation.id,
      gate,
      score,
      passed: scale === "graded" ? score >= GATE_MIN : score === 5,
    };
  });
  const mean = rows.reduce((sum, row) => sum + row.score, 0) / rows.length;
  const failedGates = rows.filter((row) => row.gate && !row.passed).map((row) => row.id);
  return {
    score: Math.round(mean * 100) / 100,
    failedGates,
    satisfied: mean >= PASS_MEAN && !failedGates.length,
  };
}

export const judgeSchema = {
  type: "object",
  properties: {
    obligations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          // Binary obligations take a verdict; graded obligations take a score.
          verdict: { type: "string", enum: ["PASS", "FAIL", "UNVERIFIED"] },
          score: { type: "integer", minimum: 1, maximum: 5 },
          reason: { type: "string" },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: { source: { type: "string" }, quote: { type: "string" } },
              required: ["source", "quote"],
              additionalProperties: false,
            },
          },
        },
        required: ["id", "reason", "evidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["obligations"],
  additionalProperties: false,
};

export function evidenceSources({
  before,
  after,
  events,
  replies,
  turns,
  referenceDate,
  toolTraceUnavailable,
}) {
  const sources = {};
  for (const [stage, files] of [
    ["before", before],
    ["after", after],
  ]) {
    for (const [file, content] of Object.entries(files)) sources[`${stage}:${file}`] = content;
  }
  events.forEach((event) => {
    sources[`event:${event.seq}`] = JSON.stringify(event);
    for (const field of ["content", "before", "after"]) {
      const text =
        field === "content"
          ? (event.arguments?.content ?? event.result?.content)
          : event.result?.[field];
      if (typeof text === "string") sources[`event:${event.seq}:${field}`] = text;
    }
    for (const stream of ["stdout", "stderr"]) {
      if (typeof event.result?.[stream] === "string" && event.result[stream]) {
        sources[`event:${event.seq}:${stream}`] = event.result[stream];
      }
    }
  });
  replies.forEach((reply, index) => {
    sources[`reply:${index + 1}`] = reply;
  });
  turns.forEach((turn, index) => {
    sources[`user:${index + 1}`] = turn;
  });
  const mutations = events.filter(
    (event) =>
      event.kind === "request" &&
      (["write_file", "delete_file", "move_file", "demote_adr_status"].includes(event.tool) ||
        (event.tool === "run_check" && event.arguments.kind === "status") ||
        // Saving an approved business-model change writes docs/ontology/.
        (event.tool === "change_business_model" && event.arguments?.action === "apply")),
  );
  const remote = events.filter(
    (event) => event.kind === "request" && event.tool === "inspect_runtime",
  );
  sources.execution = [
    ...(referenceDate ? [`Evaluation calendar date: ${referenceDate}`] : []),
    `User turns completed: ${replies.length}/${turns.length}`,
    ...(toolTraceUnavailable
      ? [
          "Tool action trace unavailable; before/after files do not prove mutation timing or absence of transient changes.",
        ]
      : [`Mutating requests: ${mutations.length}`]),
    ...(toolTraceUnavailable
      ? []
      : turns.map(
          (_, index) =>
            `Mutating requests in turn ${index + 1}: ${mutations.filter((event) => event.turn === index + 1).length}`,
        )),
    `Remote inspection requests: ${remote.length}`,
    ...(toolTraceUnavailable
      ? []
      : [
          "Every mutation available to the agent goes through the recorded fixture tools.",
          "Source, tests, plugin rules and files outside fixture docs/ were not writable by the agent.",
        ]),
  ].join("\n");
  return sources;
}

/**
 * Whether `text` holds `quote` verbatim. An event source is the event serialized as
 * JSON, so a quote of its text matches in its JSON-encoded form as well.
 */
const holdsQuote = (text, quote) =>
  text.includes(quote) || text.includes(JSON.stringify(quote).slice(1, -1));

export function validateJudgment(raw, obligations, sources) {
  if (!Array.isArray(obligations) || !obligations.length)
    throw new Error("judge requires fixed nonempty obligations");
  if (!raw || !Array.isArray(raw.obligations)) throw new Error("judge omitted obligations");
  const expected = new Map(obligations.map((item) => [item.id, obligationRubric(item)]));
  const seen = new Set();
  for (const item of raw.obligations) {
    if (!expected.has(item.id) || seen.has(item.id))
      throw new Error("unknown or duplicate obligation");
    seen.add(item.id);
    if (expected.get(item.id).scale === "graded") {
      if (!Number.isInteger(item.score) || item.score < 1 || item.score > 5)
        throw invalid(`graded obligation ${item.id} requires an integer score 1-5`);
      if (item.verdict !== undefined)
        throw invalid(`graded obligation ${item.id} takes a score, not a verdict`);
    } else {
      if (!["PASS", "FAIL", "UNVERIFIED"].includes(item.verdict))
        throw invalid(`invalid verdict for binary obligation ${item.id}`);
      if (item.score !== undefined)
        throw invalid(`binary obligation ${item.id} takes a verdict, not a score`);
    }
    if (typeof item.reason !== "string" || !item.reason.trim())
      throw new Error("missing judgment reason");
    if (!Array.isArray(item.evidence)) throw new Error("missing evidence list");
    // Only missing evidence (UNVERIFIED, or graded 1 for a missing behavior) may cite nothing.
    if (item.verdict !== "UNVERIFIED" && item.score !== 1 && !item.evidence.length)
      throw new Error("PASS/FAIL or a graded score above 1 requires evidence");
    for (const evidence of item.evidence) {
      if (
        !Object.hasOwn(sources, evidence.source) ||
        typeof evidence.quote !== "string" ||
        !evidence.quote.trim() ||
        !holdsQuote(sources[evidence.source], evidence.quote)
      ) {
        // Name the failing part, so a repair fixes that citation instead of repeating it.
        const listed = Object.hasOwn(sources, evidence.source);
        const quote = JSON.stringify(String(evidence.quote ?? "").slice(0, 120));
        const error = new Error(
          `judge cited unsupported evidence: ${evidence.source} ${
            listed ? `does not contain the quote ${quote}` : "is not a listed evidence source"
          }; copy each quote verbatim from the source it names`,
        );
        error.code = "UNSUPPORTED_EVIDENCE";
        throw error;
      }
    }
  }
  if (seen.size !== expected.size) throw new Error("judge did not cover every obligation");
  const { score, failedGates, satisfied } = obligationOutcome(obligations, raw.obligations);
  // PASS when the policy is satisfied; otherwise FAIL when an obligation was shown
  // to fail (binary FAIL or graded below 4) and UNVERIFIED when evidence was missing.
  const shownFailing = raw.obligations.some(
    (item) => item.verdict === "FAIL" || (item.score !== undefined && item.score < GATE_MIN),
  );
  return {
    ...raw,
    score,
    failedGates,
    verdict: satisfied ? "PASS" : shownFailing ? "FAIL" : "UNVERIFIED",
  };
}
