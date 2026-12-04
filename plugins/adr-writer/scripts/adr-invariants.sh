#!/usr/bin/env bash
# adr-invariants.sh — one deterministic oracle for the PRD → ADR → code
# one-way dependency invariants. The adr-sync / adr-rollup skills run this
# instead of re-typing path-fragile greps, so the regexes have a single
# source of truth. It prints file:line for every hit and exits non-zero on
# any violation, so a consuming repo can wire it into pre-commit / CI as a
# hard gate. The adr-writer plugin itself never blocks — when a skill calls
# it, the result is advisory (the model decides what to fix).
#
# Requirements: bash and a grep that supports -r, -E, --include, and
# --exclude-dir (GNU grep or BSD/macOS grep). busybox grep lacks
# --exclude-dir; on such minimal images (e.g. Alpine CI) install GNU grep
# before wiring this into a hard gate, or the exclude flags fail.
#
# Whole-tree scans cover only files a human authors, never generated trees
# (dependency installs, build output, build caches, tool caches, coverage). In a
# git repo the scope comes from git, so `.gitignore` decides; outside git it
# falls back to the EXCLUDES basename list. See scan_tree below for both paths
# and why a repo-indexing build cache in particular has to be off the scan.
#
# Usage:
#   adr-invariants.sh [--adr-dir DIR] [--code-only|--prd-only|--rollup-only]
#                     [--removed "<cat>/<NNNN> ..."]
#                     [--renumbered "<cat>/<old>:<cat>/<new> ..."]
#
#   --adr-dir DIR     ADR root (default: docs/adr); with --prd-only also accepts a category directory or numbered ADR file
#   --code-only       run only check (a): code → ADR reverse references
#   --prd-only        run only check (b): ADR → PRD reverse references
#   --prd-records     check (b) for the structure linter, emitting path NUL line:source LF
#   --rollup-only     run only check (c)+(d): stale citations after a rollup
#   --removed LIST    space-separated ADR ids/paths a rollup DELETED, e.g.
#                     "auth/0002 auth/0003" — enables check (c) and, like
#                     --rollup-only, disables (a)/(b) so unrelated tree hits
#                     aren't misattributed to the rollup. Citations of these
#                     repoint to the CONSOLIDATED (survivor) ADR.
#   --renumbered LIST space-separated <old>:<new> pairs a rollup RENUMBERED
#                     (same ADR, new number), e.g. "auth/0004:auth/0002
#                     auth/0005:auth/0003" — enables check (d) and disables
#                     (a)/(b) (as --removed does). Citations of the old id
#                     repoint to that ADR's NEW number (not the consolidated
#                     one). Kept separate from --removed so the two repoint
#                     directions never get confused.
#
# Exit: 0 = clean, 1 = at least one violation found, 2 = usage error.
#
# If `.adr-invariants-code-ignore` exists at the repository root, check (a)
# ignores the exact files and directory prefixes listed there. This is for
# self-hosting repositories whose prompts/tests intentionally teach ADR paths;
# it does not affect ADR→PRD or rollup checks.

set -uo pipefail

ADR_DIR="docs/adr"
RUN_CODE=1
RUN_PRD=1
PRD_RECORDS=0
RUN_ROLLUP=0
REMOVED=""
RENUMBERED=""

# require a non-empty value for a flag that takes one; exit 2 (usage) otherwise.
# Guards against both an empty value (--adr-dir "") — which would degrade the
# check (a) regex to /[A-Za-z0-9_-]+ and flag arbitrary slash paths — and a
# missing one (--adr-dir as the last token), where a bare `shift 2` is a no-op
# (rc=1, $1 unchanged) and would spin the parse loop forever.
need_val() { # $1=flag  $2=candidate value  $3=remaining arg count ($#)
  if [ "$3" -lt 2 ] || [ -z "$2" ]; then
    echo "adr-invariants: $1 requires a non-empty value" >&2
    exit 2
  fi
}

while [ $# -gt 0 ]; do
  case "$1" in
    --adr-dir) need_val "$1" "${2:-}" "$#"; ADR_DIR="$2"; shift 2 ;;
    --code-only) RUN_CODE=1; RUN_PRD=0; RUN_ROLLUP=0; shift ;;
    --prd-only) RUN_CODE=0; RUN_PRD=1; RUN_ROLLUP=0; shift ;;
    --prd-records) RUN_CODE=0; RUN_PRD=1; RUN_ROLLUP=0; PRD_RECORDS=1; shift ;;
    --rollup-only) RUN_CODE=0; RUN_PRD=0; RUN_ROLLUP=1; shift ;;
    # --removed / --renumbered narrow the run to the rollup checks (c)/(d).
    # Reset RUN_CODE/RUN_PRD so a caller that forgets --rollup-only doesn't
    # also re-scan the whole tree for (a)/(b) and misattribute unrelated hits
    # to the rollup.
    --removed) need_val "$1" "${2:-}" "$#"; REMOVED="$2"; RUN_CODE=0; RUN_PRD=0; RUN_ROLLUP=1; shift 2 ;;
    --renumbered) need_val "$1" "${2:-}" "$#"; RENUMBERED="$2"; RUN_CODE=0; RUN_PRD=0; RUN_ROLLUP=1; shift 2 ;;
    -h|--help)
      sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//'
      exit 0 ;;
    *) echo "adr-invariants: unknown arg '$1'" >&2; exit 2 ;;
  esac
done

# Strip a trailing slash so ${ADR_DIR}/ interpolations below never become a
# double slash (docs/adr/ -> docs/adr//[A-Za-z0-9_-]+ would miss real single-
# slash paths and silently pass the check).
ADR_DIR="${ADR_DIR%/}"

found=0
CODE_IGNORE_FILE=".adr-invariants-code-ignore"

# The ignore entries, read on the first lookup rather than once per hit: a
# self-hosting repository reports hundreds of hits, and the lookups run in this
# shell, so the list survives between them.
CODE_IGNORE_ENTRIES=()
CODE_IGNORE_LOADED=0
code_path_ignored() { # $1=repo-relative file path
  local file="${1#./}" entry
  if [ "$CODE_IGNORE_LOADED" -eq 0 ]; then
    CODE_IGNORE_LOADED=1
    if [ -f "$CODE_IGNORE_FILE" ]; then
      while IFS= read -r entry || [ -n "$entry" ]; do
        entry="${entry#./}"
        case "$entry" in
          ""|\#*) continue ;;
        esac
        CODE_IGNORE_ENTRIES+=("$entry")
      done < "$CODE_IGNORE_FILE"
    fi
  fi
  for entry in ${CODE_IGNORE_ENTRIES[@]+"${CODE_IGNORE_ENTRIES[@]}"}; do
    case "$entry" in
      */)
        case "$file" in
          "$entry"*) return 0 ;;
        esac
        ;;
      *)
        [ "$file" = "$entry" ] && return 0
        ;;
    esac
  done
  return 1
}

# ── what the whole-tree checks actually scan ──────────────────────────────
#
# Only **files a human authors** are in scope. Generated trees are not: a build
# cache that indexes the repo (Nx, Turbo) stores the ADR file list verbatim, so
# scanning it reports every ADR path in the repo as a violation and the real
# hits drown in hundreds of noise lines. That is worse than a false negative —
# an oracle whose output nobody reads is an oracle nobody wires into CI. And a
# hit inside generated output is never actionable anyway: the fix belongs in
# whatever source produced it.
#
# In a git repo, `.gitignore` already IS the "generated vs authored" declaration
# the repo's own maintainers wrote, so the scope comes from git rather than from
# a list this script guesses. `--cached --others --exclude-standard` = tracked
# files plus untracked-but-not-ignored ones, which is exactly "authored": a new
# file the user just wrote is still checked before it is staged, while anything
# ignored is skipped without this script needing to know that Nx calls its cache
# `.nx` or that uv calls its venv `.venv`. New tooling gets excluded for free the
# moment the repo ignores it.
#
# The EXCLUDES list below is only the fallback for when git can't answer (no git
# installed, or a plain directory that was never `git init`ed). It covers the
# common generated basenames, and being a basename match it is necessarily
# coarser than `.gitignore` — a real source dir named `build/` or `target/` gets
# pruned. That is acceptable for a fallback, and is the reason the git path is
# preferred whenever it's available.
#
# Both scanning sites (check (a) and the rollup citation scan) go through
# scan_tree so the two can never drift to different scopes.
EXCLUDES=(
  --exclude-dir=.git
  --exclude-dir=node_modules
  --exclude-dir=dist
  --exclude-dir=build
  --exclude-dir=vendor
  # build output / caches that index the repo file tree
  --exclude-dir=.nx
  --exclude-dir=.turbo
  --exclude-dir=.next
  --exclude-dir=.nuxt
  --exclude-dir=.output
  --exclude-dir=.svelte-kit
  --exclude-dir=.gradle
  --exclude-dir=target
  --exclude-dir=cdk.out
  --exclude-dir=.terraform
  # language / tool caches and vendored virtualenvs
  --exclude-dir=.venv
  --exclude-dir=venv
  --exclude-dir=__pycache__
  --exclude-dir=.mypy_cache
  --exclude-dir=.pytest_cache
  --exclude-dir=.ruff_cache
  --exclude-dir=.tox
  --exclude-dir=.bundle
  --exclude-dir=.pnpm-store
  --exclude-dir=.yarn
  --exclude-dir=.cache
  --exclude-dir='*.egg-info'
  # coverage / test output
  --exclude-dir=coverage
  --exclude-dir=htmlcov
  --exclude-dir=.nyc_output
)

set_scan_mode() {
  if [ -z "${AUTHORED_FILES_MODE:-}" ]; then
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
      AUTHORED_FILES_MODE=git
    else
      AUTHORED_FILES_MODE=tree
    fi
  fi
}

# The authored file list for the git path, NUL-separated so paths with spaces
# or newlines survive. Git also lists entries grep cannot read as a file: an
# unstaged deletion, a gitlink, an untracked nested repository ("sub/"), and a
# symlink to a directory or to nothing. Passing any of those makes grep exit 2,
# so keep only what `[ -f ]` (which follows symlinks) calls a regular file.
# `git ls-files --deleted` names only the first kind, so it cannot replace the
# test. The test runs in one sh per xargs batch: a bash `read -d ''` loop reads
# its pipe a byte at a time, which took ~0.5 s per scan on a 30k-file tree.
list_authored_files() {
  git ls-files -z --cached --others --exclude-standard \
    | xargs -0 -r sh -c 'for f in "$@"; do if [ -f "$f" ]; then printf "%s\0" "$f" || exit; fi; done' sh
}

# Grep NUL-separated file names on stdin with -HnE. Normalize grep's no-match
# status inside each batch so xargs reports only actual failures; xargs then
# exits non-zero if any batch failed, even when another batch found hits.
grep_listed() { # $1=extended regex
  xargs -0 -r sh -c 'grep -HnE -- "$0" "$@"; rc=$?; [ "$rc" -le 1 ]' "$1" 2>/dev/null
}

# Optional narrowing of scan_tree to a fixed file list, set only by
# narrow_rollup_scope below. SCAN_SCOPED=1 means SCAN_SCOPE holds every
# authored file (in scan order) that any of the later scans can match.
SCAN_SCOPED=0
SCAN_SCOPE=()

# Scan the authored files for one regex. Emits grep's "path:lineno:content"
# lines on stdout and returns grep's own rc so the caller can fail closed.
#
# git path: feed the authored file list to grep via -z/xargs -0 so paths with
# spaces survive. `grep -H` forces the filename prefix even when xargs happens
# to batch a single file (without it, that batch's lines would carry no path and
# the post-filter — which anchors on the path — would mis-handle them). Paths
# come out relative and unprefixed ("src/x.ts:3:…"), which is why the
# post-filters below accept an optional "./".
scan_tree() { # $1=extended regex → stdout: hits; return: 0=hits 1=none 2=error
  local re="$1" hits rc
  set_scan_mode
  if [ "$SCAN_SCOPED" -eq 1 ] || [ "$AUTHORED_FILES_MODE" = git ]; then
    # Probe grep itself first so an unusable grep (busybox) still fails closed
    # rather than looking like "no matches" through xargs' rc collapsing, or
    # through an empty narrowed scope that never runs grep at all.
    printf '' | grep -nE "$re" >/dev/null 2>&1; rc=$?
    if [ "$rc" -ge 2 ]; then
      printf ''
      return 2
    fi
  fi
  if [ "$SCAN_SCOPED" -eq 1 ]; then
    # The scope keeps the whole-tree order and the paths as the full scan
    # prints them, so the hits are the same lines in the same order.
    if [ "${#SCAN_SCOPE[@]}" -eq 0 ]; then
      printf ''
      return 1
    fi
    hits="$(printf '%s\0' "${SCAN_SCOPE[@]}" | grep_listed "$re")"; rc=$?
    if [ "$rc" -ne 0 ]; then
      return 2
    fi
  elif [ "$AUTHORED_FILES_MODE" = git ]; then
    hits="$(list_authored_files | grep_listed "$re")"; rc=$?
    if [ "$rc" -ne 0 ]; then
      return 2
    fi
  else
    hits="$(grep -rnE "$re" "${EXCLUDES[@]}" . 2>/dev/null)"; rc=$?
    if [ "$rc" -ge 2 ]; then
      printf ''
      return 2
    fi
  fi
  if [ -n "$hits" ]; then
    printf '%s' "$hits"
    return 0
  fi
  printf ''
  return 1
}

# Fail CLOSED on a genuine grep error. scan_tree preserves grep's convention:
# 0=match, 1=no-match, 2=error (unsupported flag on busybox — see the header
# note —, a broken regex, an unreadable file). The old `... 2>/dev/null || true`
# idiom swallowed 2 along with the benign 1, so a grep that never actually ran
# was reported as "clean" (exit 0) — a silent false-negative in a CI gate.
# Callers pass scan_tree's status here BEFORE inspecting hits.
check_grep_rc() { # $1=rc  $2=check label
  if [ "$1" -ge 2 ]; then
    echo "adr-invariants: grep failed (rc=$1) during ${2} — cannot verify, failing closed (exit 2)" >&2
    echo "  (a grep without -r/-E/--include/--exclude-dir support, e.g. busybox, triggers this; install GNU grep)" >&2
    exit 2
  fi
}

# Collapse "." and ".." segments of a slash path and drop a leading "./", so a
# relative link target can be compared with a repository path. Sets NORMALIZED
# instead of printing, so resolving each candidate link costs no subshell.
# Empty-array expansions are guarded for bash 3.2 under `set -u`.
normalize_path() { # $1=path → NORMALIZED
  local part IFS=/
  local -a parts=() out=()
  read -r -a parts <<< "$1"
  for part in ${parts[@]+"${parts[@]}"}; do
    case "$part" in
      ""|.) ;;
      ..)
        if [ "${#out[@]}" -gt 0 ] && [ "${out[${#out[@]}-1]}" != ".." ]; then
          unset "out[${#out[@]}-1]"
        else
          out+=("..")
        fi ;;
      *) out+=("$part") ;;
    esac
  done
  if [ "${#out[@]}" -eq 0 ]; then NORMALIZED=""; else NORMALIZED="${out[*]}"; fi
}

# The ADR a rollup id names, for resolving relative links to it. Only
# "<cat>/<NNNN>[-title][.md]" ids (after an optional "./" and ADR-root prefix)
# have one; returns 1 for other path fragments. Sets CITED_ROOT, CITED_CAT,
# CITED_NUM, CITED_SLUG, and RELATIVE_RE: the links whose basename starts with
# the number.
cited_adr() { # $1=id token
  local token="${1#./}"
  normalize_path "${ADR_DIR#"$PWD"/}"
  CITED_ROOT="$NORMALIZED"
  token="${token#"$CITED_ROOT"/}"
  token="${token%.md}"
  [[ "$token" =~ ^(.+)/([0-9]{4})(-[A-Za-z0-9-]*)?$ ]] || return 1
  CITED_CAT="${BASH_REMATCH[1]}"
  CITED_NUM="${BASH_REMATCH[2]}"
  CITED_SLUG="${BASH_REMATCH[3]}"
  RELATIVE_RE="(^|[^A-Za-z0-9_-])${CITED_NUM}(-[A-Za-z0-9-]*)?\.md"
}

# Relative links resolve against the citing file, so a same-category citation
# ("./0003-title.md" or "0003-title.md" written inside docs/adr/<cat>/, or
# "../0003-title.md" from a feature sub-folder) carries no category prefix for
# scan_citation's pattern to match. Find every link whose basename starts with
# the id's number, resolve it against its file's directory, and keep the lines
# whose target is that ADR. Only "<cat>/<NNNN>[-title][.md]" ids have a target
# to resolve; other path fragments keep the plain token match alone.
scan_relative_citation() { # $1=id token → stdout: file:line:content hits
  cited_adr "$1" || return 0
  local adr_root="$CITED_ROOT" cat="$CITED_CAT" num="$CITED_NUM" slug="$CITED_SLUG"
  local hits rc
  hits="$(scan_tree "$RELATIVE_RE")"; rc=$?
  check_grep_rc "$rc" "rollup relative citation scan for '$1'"
  [ -n "$hits" ] || return 0
  normalize_path "${adr_root}/${cat}"
  local want_dir="$NORMALIZED"
  local link_re="(^|[^A-Za-z0-9_./-])([A-Za-z0-9_./-]*${num}(-[A-Za-z0-9-]*)?\.md)"
  local line file rest dir target base
  while IFS= read -r line; do
    file="${line%%:*}"
    file="${file#./}"
    rest="${line#*:}"
    rest="${rest#*:}"
    case "$file" in
      */*) dir="${file%/*}" ;;
      *) dir="" ;;
    esac
    while [[ "$rest" =~ $link_re ]]; do
      target="${BASH_REMATCH[2]}"
      rest="${rest#*"${BASH_REMATCH[0]}"}"
      case "$target" in
        /*) normalize_path "$target" ;;
        *) normalize_path "${dir:+$dir/}$target" ;;
      esac
      [ "${NORMALIZED%/*}" = "$want_dir" ] || continue
      base="${NORMALIZED##*/}"
      if [ -n "$slug" ]; then
        [ "$base" = "${num}${slug}.md" ] || continue
      else
        case "$base" in
          "${num}.md"|"${num}-"*) ;;
          *) continue ;;
        esac
      fi
      printf '%s\n' "$line"
      break
    done
  done <<< "$hits"
}

# Stale citations of one ADR id, shared by rollup checks (c)/(d) which differ
# only in their report message and repoint direction. The
# "${pat}(-...)?\.md" branch catches category-qualified kebab-title links
# ("../chat/0003-title.md", "docs/adr/chat/0003-title.md"), so matching only
# "<cat>/NNNN.md" would miss every real link. Links written relative to the
# citing file without the category ("./0003-title.md" inside the same category)
# come from scan_relative_citation. The "(^|[^A-Za-z0-9_-])" LEFT boundary keeps
# a removed/renumbered id from false-positiving as the suffix of a longer
# surviving id (removing "auth/0002" must not flag "oauth/0002-token.md"); the
# "ADR <id>" and "<adr-dir>/<id>" branches are already left-anchored by their
# literal prefixes.
citation_pattern() { # $1=id token → CITATION_RE
  local pat
  pat="$(printf '%s' "$1" | sed 's/[].[\*^$/(){}+?|]/\\&/g')"
  CITATION_RE="ADR ${pat}|${ADR_DIR}/${pat}|(^|[^A-Za-z0-9_-])${pat}(-[A-Za-z0-9-]*)?\.md"
}

# Goes through scan_tree (not an ad-hoc grep) so generated output can't leak
# noise and the rollup scope always matches check (a)'s. Prints each matching
# line once; caller frames the message and sets `found`.
scan_citation() { # $1=id token → stdout: file:line:content hits (may be empty)
  citation_pattern "$1"
  local hits rc relative
  hits="$(scan_tree "$CITATION_RE")"; rc=$?
  check_grep_rc "$rc" "rollup citation scan for '$1'"
  relative="$(scan_relative_citation "$1")" || exit "$?"
  if [ -n "$relative" ]; then
    hits="$(printf '%s\n%s\n' "$hits" "$relative" | awk 'NF && !seen[$0]++')"
  fi
  printf '%s' "$hits"
}

# The files that can match any of the given regexes, NUL-separated in scan
# order (grep -l prints the names as the full scan does), followed by an empty
# record and the pipeline's status.
candidate_files() { # $1=extended regex
  local re="$1"
  if [ "$AUTHORED_FILES_MODE" = git ]; then
    list_authored_files \
      | xargs -0 -r sh -c 'grep -lE --null -- "$0" "$@"; rc=$?; [ "$rc" -le 1 ]' "$re" 2>/dev/null
  else
    grep -rlE --null "$re" "${EXCLUDES[@]}" . 2>/dev/null
    [ "$?" -le 1 ]
  fi
  printf '\0%s\0' "$?"
}

# Checks (c)/(d) scan the tree twice per id. One pass with every id's patterns
# joined by "|" finds the files any of them matches; each id's scans then grep
# only those files, which yields the same lines in the same order as grepping
# the whole tree. The per-id scans still run their own patterns, so this pass
# only narrows the file list and never decides a hit. If it fails for any reason
# (an unreadable file, a grep without --null), the scope stays unset and every
# scan runs on the whole tree, reporting the failure exactly as before.
narrow_rollup_scope() { # $@=id tokens
  local token re="" file status=""
  for token in "$@"; do
    citation_pattern "$token"
    re="${re:+$re|}$CITATION_RE"
    if cited_adr "$token"; then re="$re|$RELATIVE_RE"; fi
  done
  [ -n "$re" ] || return 0
  set_scan_mode
  SCAN_SCOPE=()
  while IFS= read -r -d '' file; do
    if [ -z "$file" ]; then
      IFS= read -r -d '' status
      break
    fi
    SCAN_SCOPE+=("$file")
  done < <(candidate_files "$re")
  if [ "$status" = 0 ]; then
    SCAN_SCOPED=1
  else
    SCAN_SCOPE=()
  fi
}

# (a) code → ADR reverse references: no ADR ID / path / ADR_REF in code or
# non-ADR docs. Layout-agnostic: scans every authored file (see scan_tree)
# rather than a hardcoded packages/apps/src list. The post-filter drops any hit
# still under "$ADR_DIR/" so legitimate ADR↔ADR links are not flagged, while
# code dirs that merely share the ADR basename (src/adr/, lib/adr/) are still
# scanned — they are never pruned up front.
if [ "$RUN_CODE" -eq 1 ]; then
  # The first branch allows an optional second path segment so a canonical
  # two-segment reference ("ADR identity/login/0001") is caught, not just the
  # flat one-segment form ("ADR auth/0002"). Without it, check (a) would be
  # strictly weaker than the rollup checks (c)/(d), which already match the
  # two-segment text form the plugin emits today.
  # The bare numbered forms ("// ADR-0001", "ADR 0001", "ADR_0001") carry an ADR
  # ID just the same, so they are references too.
  raw="$(scan_tree "ADR [A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)?/[0-9]{4}|ADR[-_ ]?[0-9]{4}([^0-9]|$)|${ADR_DIR}/[A-Za-z0-9_-]+|ADR_REF")"; rc=$?
  check_grep_rc "$rc" "check (a) code→ADR scan"
  # Drop hits whose FILE lives under the ADR dir (legit ADR↔ADR Related links).
  # Hits arrive as "<path>:<lineno>:<content>" — "./"-prefixed on the fallback
  # tree scan, bare on the git-listed one — so the file path is at the LINE
  # START and the filter anchors there with an optional "./". The old whole-line
  # `-vE "(^|/)${ADR_DIR}/"` also matched the pattern in the CONTENT field, so a
  # genuine code→ADR ref whose text merely contains "docs/adr/" (e.g. a comment
  # "see ../docs/adr/identity/login/0001.md") was silently dropped.
  # Kept hits are printed as they are found, after one header: appending them
  # to a string first costs time quadratic in the number of hits.
  header=0
  if [ -n "$raw" ]; then
    while IFS= read -r line; do
      file="${line%%:*}"
      case "$file" in
        "$ADR_DIR"/*|"./$ADR_DIR"/*) continue ;;
      esac
      code_path_ignored "$file" && continue
      if [ "$header" -eq 0 ]; then
        echo "✗ (a) code → ADR reverse references (remove from code; link lives in .mapping.json):"
        header=1
        found=1
      fi
      printf '%s\n' "$line"
    done <<< "$raw"
  fi
fi

# (b) ADR → PRD reverse references: numbered ADR bodies must not cite ALPS
# paths / Section numbers / feature-ids. Seeded rule docs (README,
# concepts, structure, authoring-rules) legitimately mention ALPS, so scope to
# NNNN-*.md only.
if [ "$RUN_PRD" -eq 1 ]; then
  # Every alternative is ALPS-specific so an ADR body citing an unrelated spec
  # section ("per HTTP RFC 7231 Section 6.5 …") is not flagged. The old bare
  # "Section [0-9]+\.[0-9]" branch matched any "Section N.N" and false-positived
  # on RFC/spec citations; scope it to an ALPS-qualified form. The remaining
  # alternatives (`.alps.xml`, `ALPS Section`, the F-XXX-N feature-id) are
  # already ALPS-only. `--include` scopes to numbered ADR bodies so seeded rule
  # docs (README/concepts/structure/authoring-rules) that legitimately mention ALPS are
  # exempt.
  prd_pattern='\.alps\.xml|ALPS Section|ALPS.*Section [0-9]+\.[0-9]|Section [0-9]+\.[0-9].*ALPS|F-[A-Z]+-[0-9]'
  if [ "$PRD_RECORDS" -eq 1 ]; then
    # Direct output preserves grep's NUL filename separator even for paths containing colons or newlines.
    grep --null -aHrnE "$prd_pattern" --include='[0-9][0-9][0-9][0-9]-*.md' -- "$ADR_DIR"
    rc=$?
    check_grep_rc "$rc" "check (b) ADR→PRD scan"
    if [ "$rc" -eq 0 ]; then exit 1; fi
    exit 0
  fi
  hits="$(grep -HrnE "$prd_pattern" \
    --include='[0-9][0-9][0-9][0-9]-*.md' -- "$ADR_DIR" 2>/dev/null)"; rc=$?
  check_grep_rc "$rc" "check (b) ADR→PRD scan"
  if [ -n "$hits" ]; then
    echo "✗ (b) ADR → PRD reverse references (remove from ADR body; adr-writer is standalone — the mapping stores no PRD link):"
    printf '%s\n' "$hits"
    found=1
  fi
fi

# The ids checks (c)/(d) below scan, collected the way their loops split them,
# so one tree pass can narrow every later scan (see narrow_rollup_scope). A
# malformed --renumbered pair contributes nothing; (d) still rejects it.
if [ "$RUN_ROLLUP" -eq 1 ]; then
  rollup_ids=()
  for ref in $REMOVED; do rollup_ids+=("$ref"); done
  for pair in $RENUMBERED; do
    old="${pair%%:*}"
    new="${pair#*:}"
    if [ "$old" != "$pair" ] && [ -n "$new" ]; then rollup_ids+=("$old"); fi
  done
  narrow_rollup_scope ${rollup_ids[@]+"${rollup_ids[@]}"}
fi

# (c) stale citations of ADRs a rollup DELETED. Only runs when --removed is
# given. Each token is an ADR id (cat/NNNN) or path fragment. These citations
# repoint to the CONSOLIDATED (survivor) ADR — the decision lives there now.
if [ "$RUN_ROLLUP" -eq 1 ] && [ -n "$REMOVED" ]; then
  for ref in $REMOVED; do
    hits="$(scan_citation "$ref")" || exit "$?"
    if [ -n "$hits" ]; then
      echo "✗ (c) stale citation of removed ADR '${ref}' (repoint to the consolidated ADR):"
      printf '%s\n' "$hits"
      found=1
    fi
  done
fi

# (d) stale citations of ADRs a rollup RENUMBERED. Only runs when --renumbered
# is given. Each token is an "<old>:<new>" pair — the SAME ADR moved to a new
# number. These citations repoint to the ADR's NEW number, NOT the consolidated
# one (the decision did not move into another ADR; only its number changed).
# Kept distinct from (c) so the repoint direction is never ambiguous in output.
if [ "$RUN_ROLLUP" -eq 1 ] && [ -n "$RENUMBERED" ]; then
  for pair in $RENUMBERED; do
    old="${pair%%:*}"
    new="${pair#*:}"
    if [ "$old" = "$pair" ] || [ -z "$new" ]; then
      # A malformed pair is a usage error, not a repo violation — exit 2 so a
      # pre-commit/CI gate wired on exit 1 doesn't treat a typo as a real
      # stale citation (and vice versa). Header documents 2 = usage error.
      echo "adr-invariants: --renumbered expects '<old>:<new>' pairs, got '$pair'" >&2
      exit 2
    fi
    hits="$(scan_citation "$old")" || exit "$?"
    if [ -n "$hits" ]; then
      echo "✗ (d) stale citation of renumbered ADR '${old}' (repoint to its new number '${new}'):"
      printf '%s\n' "$hits"
      found=1
    fi
  done
fi

if [ "$found" -eq 0 ]; then
  echo "✓ ADR one-way invariants clean"
fi
exit "$found"
