#!/usr/bin/env bun
// Read-only evidence for deciding which previously reviewed inputs to revisit.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readlinkSync } from "node:fs";

const lstatSyncSafe = (file) => {
  try {
    return lstatSync(file);
  } catch {
    return null;
  }
};
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Compare literal review inputs to a previously verified commit, including pending work. */
export function reviewChanges(base, inputs = [], cwd = process.cwd()) {
  const unknown = (reason) => ({ status: "unverified", base, reason });
  if (
    !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(base ?? "") ||
    !inputs.length ||
    inputs.some((p) => typeof p !== "string" || !p.length)
  )
    return unknown("Supply the verified commit ID and its relevant files or directories.");
  const git = (args, directory = cwd) => {
    const result = spawnSync(
      "git",
      ["--no-optional-locks", "--literal-pathspecs", "-c", "core.fsmonitor=false", ...args],
      {
        cwd: directory,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
        env: {
          ...process.env,
          GIT_ALLOW_PROTOCOL: "",
          GIT_NO_LAZY_FETCH: "1",
          GIT_TERMINAL_PROMPT: "0",
        },
      },
    );
    if (result.status !== 0)
      throw new Error("Git could not verify the local history or the selected inputs.");
    return result.stdout;
  };
  try {
    const top = git(["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, "");
    const paths = [
      ...new Set(
        inputs.map(
          (input) => path.relative(top, path.resolve(cwd, input)).split(path.sep).join("/") || ".",
        ),
      ),
    ];
    if (paths.some((p) => p === ".." || p.startsWith("../") || path.isAbsolute(p)))
      return unknown("A selected input is outside this worktree.");
    const readHead = () => git(["rev-parse", "--verify", "HEAD^{commit}"], top).trim();
    const head = readHead();
    if (base !== head) git(["merge-base", "--is-ancestor", base, head], top);
    const names = (args) =>
      git([...args, "--", ...paths], top)
        .split("\0")
        .filter(Boolean);
    const committed =
      base === head
        ? []
        : names(["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, head]);
    const pending = names([
      "status",
      "--porcelain=v1",
      "-z",
      "--no-renames",
      "--untracked-files=all",
      "--ignore-submodules=none",
    ]).map((line) => line.slice(3));
    const changed = [...new Set([...committed, ...pending])].sort();
    const entries = names(["ls-files", "-v", "--stage", "-z"]);
    if (readHead() !== head)
      return {
        ...unknown("HEAD changed during the comparison; compare the current worktree again."),
        paths: changed,
      };
    const entryPath = (entry) => entry.slice(entry.indexOf("\t") + 1);
    const visible = new Set([...changed, ...entries.map(entryPath)]);
    const unchecked = entries
      .filter((entry) => !/^H 100(?:644|755) [0-9a-f]+ 0\t/.test(entry))
      .map(entryPath);
    const visibleNames = [...visible];
    const missing = paths.filter(
      (p) => !visible.has(p) && !visibleNames.some((file) => p === "." || file.startsWith(p + "/")),
    );
    const prefix = path.relative(top, path.resolve(cwd)).split(path.sep).join("/");
    // Keep the overall result unverified. An exact file batch can still distinguish
    // its unaffected members from missing paths and unchecked index entries.
    if (unchecked.length || missing.length)
      return {
        ...unknown(
          unchecked.length
            ? "A selected input has contents that this Git comparison cannot verify."
            : "A selected input has no Git-visible files at this revision.",
        ),
        paths: changed,
        unverifiedPaths: [...new Set([...unchecked, ...missing])].sort(),
        ...(prefix ? { prefix } : {}),
      };
    return {
      status: changed.length ? "changed" : "unchanged",
      base,
      paths: changed,
      ...(prefix ? { prefix } : {}),
    };
  } catch (error) {
    return unknown(error.message);
  }
}

/**
 * A content fingerprint of the selected paths in the working tree, tracked and
 * untracked but not ignored, without writing Git objects. Equal fingerprints mean a
 * check observed on those paths still applies; a test run records it with its result.
 */
export function treeFingerprint(inputs = [], cwd = process.cwd()) {
  const unknown = (reason) => ({ status: "unverified", reason });
  const git = (args, directory, input) => {
    const result = spawnSync(
      "git",
      ["--no-optional-locks", "--literal-pathspecs", "-c", "core.fsmonitor=false", ...args],
      {
        cwd: directory,
        input,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" },
      },
    );
    if (result.status !== 0) throw new Error("Git could not read the selected working-tree paths.");
    return result.stdout;
  };
  try {
    const top = git(["rev-parse", "--show-toplevel"], cwd).replace(/\r?\n$/, "");
    const paths = (inputs.length ? inputs : ["."]).map(
      (input) => path.relative(top, path.resolve(cwd, input)).split(path.sep).join("/") || ".",
    );
    if (paths.some((p) => p === ".." || p.startsWith("../") || path.isAbsolute(p)))
      return unknown("A selected input is outside this worktree.");
    const list = (args) =>
      git([...args, "--", ...paths], top)
        .split("\0")
        .filter(Boolean);
    const staged = new Map();
    // Git skips the worktree of assume-unchanged ("h") and skip-worktree ("S") entries,
    // so their contents are always read rather than trusted to the index.
    const unchecked = new Set();
    for (const entry of list(["ls-files", "-v", "-s", "-z"])) {
      const [meta, file] = entry.split("\t");
      const [tag, mode, id] = meta.split(" ");
      staged.set(file, `${mode} ${id}`);
      if (/^[a-zS]$/.test(tag)) unchecked.add(file);
    }
    const dirty = new Set(
      list([
        "status",
        "--porcelain=v1",
        "-z",
        "--no-renames",
        "--untracked-files=all",
        "--ignore-submodules=none",
      ]).map((line) => line.slice(3)),
    );
    const files = [
      ...new Set([...staged.keys(), ...list(["ls-files", "-z", "--others", "--exclude-standard"])]),
    ].sort();
    const toHash = [];
    const ids = new Map();
    for (const file of files) {
      const absolute = path.join(top, file);
      if (staged.get(file)?.startsWith("160000 ")) {
        // A submodule counts by its checked-out commit and its own pending changes.
        const head = spawnSync("git", ["-C", absolute, "rev-parse", "HEAD"], { encoding: "utf8" });
        const changes = spawnSync(
          "git",
          ["-C", absolute, "status", "--porcelain=v1", "-z", "--untracked-files=all"],
          { encoding: "utf8" },
        );
        const pending = createHash("sha256")
          .update(changes.stdout ?? "")
          .digest("hex");
        ids.set(file, `gitlink ${head.stdout?.trim() || "missing"} ${pending}`);
        continue;
      }
      if (!dirty.has(file) && !unchecked.has(file) && staged.has(file)) continue;
      if (!existsSync(absolute) && !lstatSyncSafe(absolute)) continue;
      const stat = lstatSync(absolute);
      if (stat.isSymbolicLink()) ids.set(file, `symlink ${readlinkSync(absolute)}`);
      else if (stat.isDirectory())
        return unknown(`A nested repository cannot be fingerprinted: ${file}`);
      else toHash.push(file);
    }
    const hashed = toHash.length
      ? git(["hash-object", "--stdin-paths"], top, `${toHash.join("\n")}\n`)
          .trim()
          .split("\n")
      : [];
    toHash.forEach((file, index) => ids.set(file, `worktree ${hashed[index]}`));
    const digest = createHash("sha256");
    let count = 0;
    for (const file of files) {
      const id =
        ids.get(file) ?? (dirty.has(file) || unchecked.has(file) ? "deleted" : staged.get(file));
      if (!id || (id === "deleted" && !staged.has(file))) continue;
      digest.update(`${file}\0${id}\n`);
      count++;
    }
    return { status: "ok", fingerprint: `sha256:${digest.digest("hex")}`, files: count, paths };
  } catch (error) {
    return unknown(error.message);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, ...paths] = process.argv.slice(2);
  if (base === "--fingerprint") {
    const result = treeFingerprint(paths);
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    if (result.status !== "ok") process.exitCode = 1;
  } else {
    const result = reviewChanges(base, paths);
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    if (result.status === "unverified") process.exitCode = 1;
  }
}
