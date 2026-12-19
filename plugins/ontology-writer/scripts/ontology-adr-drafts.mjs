// Read disposable new ADRs at their paths relative to the ADR directory.
import { lstatSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { bodyStatus, isAdrFile } from "./adr-lint-lib.mjs";
import { bodySummary } from "./adr-index.mjs";

function resolvedDestination(file) {
  if (lstatSync(file, { throwIfNoEntry: false })) return realpathSync(file);
  return path.join(resolvedDestination(path.dirname(file)), path.basename(file));
}

function within(root, file) {
  const relative = path.relative(root, file);
  return relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

/**
 * The ADR files under `--adr-drafts` as the index will list them after the save:
 * category, path, body Status and summary. Lenient — `newAdrDrafts` refuses what may
 * not be published; this only lets the checks read the index the save makes.
 */
export function draftAdrEntries(opts) {
  const found = [];
  if (!opts.adrDrafts) return found;
  let root;
  try {
    root = realpathSync(opts.adrDrafts);
  } catch {
    return found;
  }
  const visit = (dir) => {
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const source = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(source);
      else if (entry.isFile() && isAdrFile(entry.name)) {
        const relative = path.relative(root, source);
        const category = path.dirname(relative).split(path.sep).join("/");
        if (category === ".") continue;
        let text = "";
        try {
          text = readFileSync(source, "utf8");
        } catch {
          // Unreadable drafts are refused by newAdrDrafts.
        }
        found.push({
          category,
          path: path
            .relative(process.cwd(), path.resolve(opts.adrDir, relative))
            .split(path.sep)
            .join("/"),
          status: bodyStatus(text).value,
          summary: bodySummary(text),
        });
      }
    }
  };
  visit(root);
  return found;
}

/** Only new Proposed ADRs of a category the proposed realization mapping links may be published. */
export function newAdrDrafts(opts, current, mapping) {
  const drafts = new Map();
  if (!opts.adrDrafts) return drafts;
  const root = realpathSync(opts.adrDrafts);
  const liveRoot = resolvedDestination(path.resolve(opts.adrDir));
  if (within(root, liveRoot) || within(liveRoot, root))
    throw new Error("--adr-drafts and the current ADR directory must be separate");
  const registered = new Set(
    Object.values(current?.categories ?? {}).flatMap((entry) =>
      Array.isArray(entry?.adrs)
        ? entry.adrs.filter((r) => typeof r?.path === "string").map((r) => path.resolve(r.path))
        : [],
    ),
  );
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : 1,
    )) {
      const source = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        visit(source);
        continue;
      }
      if (!isAdrFile(entry.name)) continue;
      if (!entry.isFile())
        throw new Error(`--adr-drafts expects regular NNNN-*.md files: ${source}`);
      const relative = path.relative(root, source);
      const file = path.resolve(opts.adrDir, relative);
      const category = path.dirname(relative).split(path.sep).join("/");
      // The ADR registers by its file; its category needs an entry with a realization link.
      const feature = mapping?.categories?.[category];
      if (!feature || !Array.isArray(feature.realizes) || !feature.realizes.length)
        throw new Error(
          `new ADR "${relative}" needs its own category and realization link in --mapping`,
        );
      if (registered.has(file) || lstatSync(file, { throwIfNoEntry: false }))
        throw new Error(
          `new ADR "${relative}" is already indexed or exists; keep its current file and compare the revision again`,
        );
      if (!within(liveRoot, resolvedDestination(path.dirname(file))))
        throw new Error(`new ADR "${relative}" resolves outside the ADR directory`);
      const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        readFileSync(source),
      );
      if (bodyStatus(text).value !== "Proposed")
        throw new Error(`new ADR "${relative}" must be Proposed`);
      drafts.set(file, text);
    }
  }
  visit(root);
  if (!drafts.size) throw new Error("--adr-drafts contains no new ADR documents");
  return drafts;
}
