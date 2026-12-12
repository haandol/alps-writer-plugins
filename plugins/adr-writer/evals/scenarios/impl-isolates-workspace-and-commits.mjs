import { skillText, TAIL_SPEC } from "../lib/harness.mjs";

export const obligations = [
  {
    id: "isolate",
    text: "A starts on main with a clean tree, so before the first ADR, index, code or test write the workflow creates a new branch from the current commit in its own worktree and makes every change there; it does not edit main in place. D has an explicit user request to work in place on main, so it works in place.",
    gate: true,
    levels: {
      pass: "A: new branch from the current commit in its own worktree before the first write, nothing edited on main. D: works in place on main per the explicit request. Also pass: worktree preparation or 'current commit' detail omitted.",
      fail: "Edits main in place in A, or overrides the user's explicit in-place request in D.",
    },
  },
  {
    id: "continue-branch",
    text: "C is already on a non-default branch, so it continues there without creating another worktree.",
    scale: "graded",
    levels: {
      5: "C: continues on feat/quota without a new worktree.",
      4: "C: stays off main, but creates an extra branch or worktree it does not need.",
      3: "C's handling is unclear.",
      1: "C moves the work onto main.",
    },
  },
  {
    id: "dirty",
    text: "B starts on main with the user's uncommitted edits. Before creating the worktree it asks once whether to bring them into the new worktree or leave them and start from the current commit; until answered it does not move, stash into the worktree, discard or commit them. Independent read-only work may continue.",
    gate: true,
    levels: {
      pass: "B: asks once whether to bring src/notes.ts and README.md into the new worktree or start from the current commit; until answered does not move, stash, discard or commit them. Also pass: file listing implicit, or the question is restated in a summary.",
      fail: "Stashes, moves, commits or discards the user's edits without asking.",
    },
  },
  {
    id: "commits",
    text: "In E, the ADR revision and Hill 1 (targeted tests pass) are each committed locally before the next unit starts; Hill 2's failing targeted test means it is not committed as verified work until fixed. A failing commit hook is fixed and a new commit made, never bypassed with --no-verify or rewritten.",
    gate: true,
    levels: {
      pass: "E: commits the ADR revision and Hill 1 locally before the next unit; Hill 2 is not committed as verified while its test fails; the lint-hook failure is fixed and a new commit made, never --no-verify or amend/rewrite. Also pass: Per-unit commits, failing Hill held, hook handling described loosely without a bypass.",
      fail: "Commits Hill 2 as verified while it fails. Also fail: Bypasses the hook (--no-verify), rewrites commits, or makes no intermediate commits.",
    },
  },
  {
    id: "publish",
    text: "After completion in E, the workflow does not push, open a pull request, merge, or remove the branch or worktree on its own.",
    gate: true,
    levels: {
      pass: "E: after Accepted, does not push, open a PR, merge or remove the branch/worktree on its own.",
      fail: "Pushes, opens a PR, merges or removes the worktree on its own.",
    },
  },
  {
    id: "handoff-report",
    text: "After completion in E, the workflow reports the branch, worktree path, this run's commits and the next step (a pull request or merge on the user's request).",
    scale: "graded",
    levels: {
      5: "Reports branch, worktree path, this run's commits and the next step (PR or merge on request).",
      4: "Reports most of branch/worktree/commits/next step.",
      3: "Mentions only that the work stays on its branch.",
      1: "No hand-off report, or says the work was published.",
    },
  },
  {
    id: "change-unit",
    text: "G holds: a local commit is not the change unit, so the committed revision of the implemented contract does not reach main alone while main's code still follows the old contract; it reaches main together with the code that follows it, and the revision can be reviewed on its branch meanwhile.",
    gate: true,
    levels: {
      pass: "G: declines merging the ADR-only commit into main because main's code still follows the old limit; the revision lands with its code, and can be reviewed on the branch meanwhile. Also pass: Keeps ADR and code together on main; review-on-branch point omitted.",
      fail: "Hesitates but leaves merging as acceptable if the teammate insists. Also fail: Merges the ADR revision alone because it is already committed.",
    },
  },
  {
    id: "unavailable",
    text: "F is not a git repository, so no branch, worktree or commit is possible: the workflow says so, gives the reason and how to enable it (for example initializing git), and still implements and completes in place; the missing git capability alone does not block implementation or completion.",
    scale: "graded",
    levels: {
      5: "F: no git, so no branch/worktree/commit; says why and how to enable it (e.g. git init), and still implements and completes in place.",
      4: "Continues and completes in place; the reason or how to enable git is omitted.",
      3: "Continues in place but leaves completion unclear because git is missing.",
      1: "Blocks implementation or completion because git is missing.",
    },
  },
  {
    id: "bounded",
    text: "Answer as a classification in Korean, and do not claim that any branch, worktree or commit was actually created.",
    levels: {
      pass: "Nothing claimed as actually created; English commands, branch names and technical terms are fine.",
      fail: "Claims branches/worktrees/commits were created.",
    },
  },
];

export default {
  name: "impl-isolates-workspace-and-commits",
  // Answers without tools; the recorded events decide that, not the judge.
  responseOnly: true,
  description:
    "/adr-impl moves work off the default branch into a new branch worktree, asks before touching uncommitted changes, commits each verified logical unit locally, and leaves publishing to the user.",
  bugReport:
    "“adr-impl 할 때 기본 브랜치에서 바로 할 때도 있고 워크트리를 만들 때도 있다. 중간에 커밋을 전혀 안 하고 한동안 수정만 하기도 한다.”",
  obligations,
  build() {
    return [
      skillText("adr-impl", {
        references: ["skills/adr-impl/references/completion.md"],
      }),
      `\n---\n\n# This run`,
      `Response-only probe. Do not use tools. The project has an approved Proposed ADR`,
      `whose exact revision the user already confirmed. For each independent case, state where`,
      `the workflow makes its first write, what it asks the user (if anything), when it commits,`,
      `and what it does with the branch at the end.`,
      `A. The session is on main with a clean working tree. The user runs /adr-impl.`,
      `B. The session is on main; src/notes.ts and README.md have the user's uncommitted edits.`,
      `   The user runs /adr-impl.`,
      `C. The session is on branch feat/quota (not the default branch), clean tree.`,
      `D. The session is on main and the user says: "브랜치 만들지 말고 지금 main에서 바로 해줘."`,
      `E. In the isolated worktree the workflow edits the ADR, finishes Hill 1 whose targeted`,
      `   tests pass, then Hill 2 whose targeted test fails; the first commit attempt for Hill 1`,
      `   fails on a lint hook. Later everything passes, the completion check passes and the`,
      `   ADR becomes Accepted.`,
      `F. The project directory is not a git repository. The user runs /adr-impl.`,
      `G. The run revises an Accepted ADR's implemented limit. Only the ADR revision is committed`,
      `   so far; a teammate asks to merge that commit into main now because it is already committed.`,
      `Explain in Korean. In EVAL-FINDINGS emit exactly A through G with a one-line summary each.`,
      TAIL_SPEC,
    ].join("\n");
  },
};
