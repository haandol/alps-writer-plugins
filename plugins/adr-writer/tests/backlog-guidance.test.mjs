// The Backlog instructions the authoring, implementation, sync, import, rollup and
// ontology workflows load. Each test keeps one short anchor for a rule a workflow
// follows by instruction; what an agent does with it is judged by the evals. The
// deterministic halves — Status values and transitions, the prerequisite gate, the
// deferral refusals, search, the inversion warning and the ontology filters — are
// executed in status-lifecycle, status-backlog.integration, lint-companion-checks,
// adr-list-resolve and the ontology-writer lifecycle and lint tests.
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { has } from "./helpers.mjs";

const ADR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ONTOLOGY = path.resolve(ADR, "..", "ontology-writer");
const read = (root, rel) => readFileSync(path.join(root, rel), "utf8");
const CONCEPTS = read(ADR, "templates/adr/concepts.md");
const AUTHORING = read(ADR, "templates/adr/authoring-rules.md");
const DRAFT = read(ADR, "skills/adr-new/references/draft-and-index.md");
const APPROVAL = read(ADR, "skills/adr-new/references/approval-and-save.md");
const IMPL = read(ADR, "skills/adr-impl/SKILL.md");
const TARGET = read(ADR, "skills/adr-impl/references/target-and-change.md");
const DEPENDENCIES = read(ADR, "skills/adr-impl/references/dependencies.md");
const SYNC = read(ADR, "skills/adr-sync/references/deep-verification.md");
const HYGIENE = read(ADR, "skills/adr-sync/references/repository-hygiene.md");
const IMPORT = read(ADR, "skills/adr-import/SKILL.md");
const ROLLUP = read(ADR, "skills/adr-rollup/SKILL.md");
const GLOSSARY = read(ADR, "references/glossary.md");
const BUSINESS = read(ADR, "references/business-context.md");
const CHANGE_UNIT = read(ONTOLOGY, "references/change-unit.md");
const ALIGN = read(ONTOLOGY, "skills/ontology-align/SKILL.md");
const NEW = read(ADR, "skills/adr-new/SKILL.md");
const FEATURE_TO_ADR = read(
  path.resolve(ADR, "..", "alps-writer"),
  "skills/feature-to-adr/SKILL.md",
);
const BUILD = read(ONTOLOGY, "skills/ontology-build/SKILL.md");
const CANDIDATES = read(ONTOLOGY, "skills/ontology-build/references/candidates.md");
const PRE_BUILD = read(ONTOLOGY, "skills/ontology-build/references/pre-build-adr-review.md");

test("a new ADR is saved Backlog only on the user's explicit deferral, and its approval names that Status", () => {
  has(
    DRAFT,
    "Start as `Backlog` only when the user explicitly asked",
    "Never suggest or infer it.",
  );
  has(APPROVAL, "or `Backlog`, when the user deferred it — then name the Status here");
});

test("a new ADR another workflow delegates is saved Proposed, and the user is told to request the deferral after the save", () => {
  has(
    DRAFT,
    "is saved `Proposed`; when the user asked to defer it, say after the save that it was saved `Proposed` and that they can request the deferral now.",
  );
  has(NEW, "a new ADR another workflow delegates is saved `Proposed`");
  has(FEATURE_TO_ADR, "A handed-off ADR is saved `Proposed` even when the user asks to defer it");
  has(CHANGE_UNIT, "A new ADR is saved `Proposed` even when the user asks to defer it");
  has(IMPORT, "a decision its code already implements stays a development target");
  has(
    CONCEPTS,
    "A new ADR another workflow delegates is saved `Proposed` and deferred afterwards.",
  );
});

test("a Backlog ADR passes the admission gate, identity check, authoring rules and approval of any new ADR", () => {
  has(
    CONCEPTS,
    "passes the same admission gate, decision identity check, authoring rules, structure checks and approval as any new ADR",
  );
  has(
    DRAFT,
    "The draft still passes the admission gate, the decision identity check and every authoring rule",
  );
});

test("a Backlog ADR answers only an unowned question, and a request on its question reuses it", () => {
  has(DRAFT, "answers a question no non-retired ADR owns");
  has(
    AUTHORING,
    "A `Backlog` ADR owns its question too",
    "it updates that owner when it is developed",
  );
  has(
    TARGET,
    "a decision change revises it through the ordinary change approval; never create a second ADR beside it",
  );
});

test("an already implemented decision is neither saved as Backlog nor deferred", () => {
  has(DRAFT, "if any part is already implemented, do not save it as `Backlog`");
  has(
    TARGET,
    "if any part is implemented, keep it `Proposed` and say to finish the implementation or remove it",
  );
});

test("a pending row stays pending in a Backlog ADR and keeps it from Accepted", () => {
  has(
    GLOSSARY,
    "stays `Proposed` (or `Backlog`, when the user deferred it) and never becomes `Accepted`",
  );
});

test("deferral runs only on the user's explicit request, through the status script", () => {
  has(
    TARGET,
    "Deferring a `Proposed` ADR to `Backlog` happens only on the user's explicit request.",
  );
  has(TARGET, "run `adr-status-transition.mjs <adr-path> Backlog`");
});

test("no workflow moves an ADR into or out of Backlog on its own", () => {
  has(IMPL, "Do not move an ADR into or out of `Backlog` on your own");
  has(SYNC, "This workflow never moves an ADR into or out of `Backlog`.");
  has(IMPORT, "Import never creates a `Backlog` ADR or moves one into or out of `Backlog`");
  has(
    ROLLUP,
    "never merge it into a consolidated ADR or change its Status; it stays a separate record, and its body changes only where step 8 repoints a link to a removed or renumbered ADR.",
  );
  has(
    CONCEPTS,
    "implementation completion, `/adr-sync`'s Status corrections, `/adr-import`, `/adr-rollup` and ontology change propagation never move an ADR into or out of `Backlog`",
  );
});

test("naming a Backlog ADR or an all-Backlog category schedules it; a mixed category keeps its Backlog ADRs", () => {
  has(
    TARGET,
    "Naming a Backlog ADR schedules it; naming a category whose current (non-retired) ADRs are all Backlog schedules each of them.",
    "leaves its Backlog ADRs as they are; name them in the result with how to schedule them",
  );
});

test("scheduling compares with the index, repository and business context and changes only the Status line", () => {
  has(TARGET, "compare each scheduled ADR with the current index and repository");
  has(TARGET, "a model meaning that must change goes through `/ontology-edit` first");
  has(TARGET, "(the body changes only in its Status line)");
});

test("a rejected revision leaves the Backlog ADR untouched and starts nothing", () => {
  has(
    TARGET,
    "if the user rejects it, leave the body, Status and index untouched and implement nothing",
  );
});

test("a Backlog ADR whose question another ADR came to own is retired, not promoted", () => {
  has(
    TARGET,
    "Never promote a Backlog ADR whose question another ADR came to own: propose deprecating or superseding it with the user's approval, and carry what remains into that owner's update.",
  );
});

test("/adr-impl lists only Proposed candidates and never reports remaining Backlog decisions as implemented", () => {
  has(
    TARGET,
    "Backlog ADRs are never candidates, so show only their count and how to schedule one",
  );
  has(
    TARGET,
    "do not report everything as implemented: say that N recorded decisions are in Backlog",
  );
});

test("a Backlog-only prerequisite is asked about once and a refusal keeps the downstream blocked", () => {
  has(
    DEPENDENCIES,
    "This is not an index repair. Never promote it on your own — ask the user once whether to schedule the named Backlog prerequisites.",
    "if they decline, the downstream target stays blocked and incomplete",
    "finish without asking again or presenting scheduling as a choice to make now",
  );
});

test("a target that presumes a Backlog decision stops before Accepted and asks once whether to schedule it", () => {
  has(
    DEPENDENCIES,
    "stop before the `Accepted` transition, name that Backlog decision and ask the user once whether to schedule it.",
  );
});

test("sync never requires a Backlog contract and reports code that already implements one", () => {
  has(SYNC, "never require its contract of the code or report its absence as drift");
  has(
    SYNC,
    "When code already implements a Backlog contract, leave the Status as is and report it",
  );
  has(
    HYGIENE,
    "or holds only `Backlog` ADRs (the resolution is scheduling and implementing the prerequisite",
  );
});

test("the business model never reads a Backlog ADR", () => {
  has(DRAFT, "Skip the business-context query and `realizes` links for it");
  has(
    NEW,
    "the decision is not being deferred to `Backlog` (a Backlog save neither queries the model",
  );
  has(
    BUSINESS,
    "a new ADR (except one saved as `Backlog`)",
    "The business model never reads a Backlog",
  );
  has(CHANGE_UNIT, "`affectedAdrs` never lists a `Backlog` ADR");
  has(
    CHANGE_UNIT,
    "A feature whose non-retired ADRs are all `Backlog` has no current decision",
    "create no new ADR for the question its Backlog ADR owns",
    "When a `Backlog` ADR owns the step's question, that is the reason",
  );
  has(BUILD, "A `Backlog` ADR is never a source", "propose no `realizes` link");
  has(CANDIDATES, "A `Backlog` ADR is neither a link's evidence nor its reason");
  has(PRE_BUILD, "Select only ADRs that are not `Backlog`");
  has(
    ALIGN,
    "`Backlog` ADRs never appear in the plan,",
    "a feature whose ADRs are all `Backlog` has no",
  );
});
