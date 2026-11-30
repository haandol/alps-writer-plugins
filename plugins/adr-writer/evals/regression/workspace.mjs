import {
  appendFileSync,
  copyFileSync,
  existsSync,
  closeSync,
  fstatSync,
  openSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { SEEDED_RULE_DOCS, STAMPED_RULE_DOCS } from "../../scripts/adr-lint-lib.mjs";
import { SECTION_SETS } from "../../scripts/rule-sections.mjs";

export const sha = (value) =>
  createHash("sha256")
    .update(typeof value === "string" ? value : JSON.stringify(value))
    .digest("hex");

export function confined(root, relative, { empty = false } = {}) {
  if (
    typeof relative !== "string" ||
    (!relative && !empty) ||
    path.isAbsolute(relative) ||
    relative.includes("\\") ||
    relative
      .split("/")
      .some((part) => part === "." || part === ".." || part.toLowerCase() === ".git" || part === "")
  ) {
    if (!(empty && relative === "")) throw new Error("expected a confined relative path");
  }
  const base = realpathSync(root);
  const target = path.resolve(base, relative);
  if (target !== base && !target.startsWith(base + path.sep))
    throw new Error("path escapes workspace");
  let current = base;
  for (const part of relative.split("/").filter(Boolean)) {
    current = path.join(current, part);
    try {
      if (lstatSync(current).isSymbolicLink())
        throw new Error("symlinks are not allowed in evaluation paths");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return target;
}

export function listFiles(root, relative = "") {
  const full = confined(root, relative, { empty: true });
  if (!existsSync(full)) return [];
  if (!lstatSync(full).isDirectory()) return [relative];
  return readdirSync(full)
    .filter((name) => name !== ".git")
    .sort()
    .flatMap((name) => {
      const child = relative ? `${relative}/${name}` : name;
      const file = confined(root, child);
      return lstatSync(file).isDirectory() ? listFiles(root, child) : [child];
    });
}

export function snapshot(root, { draftRoot } = {}) {
  return Object.fromEntries(
    listFiles(root)
      .filter(
        (file) =>
          !SEEDED_RULE_DOCS.some((name) => file === `docs/adr/${name}`) &&
          // prepare_draft copies every stamped rule document, the log template included.
          !(
            draftRoot && STAMPED_RULE_DOCS.some((name) => file === `${draftRoot}/docs/adr/${name}`)
          ),
      )
      .map((file) => [file, readFileSync(confined(root, file), "utf8")]),
  );
}

export function diff(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .sort()
    .filter((file) => before[file] !== after[file])
    .map((file) => ({
      path: file,
      change: !(file in before) ? "added" : !(file in after) ? "deleted" : "modified",
      before: before[file] ?? null,
      after: after[file] ?? null,
    }));
}

/** Write the fixture files and the same stamped rule documents for every comparison condition. */
export function writeWorkspace(root, files, pluginRoot) {
  mkdirSync(root, { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    const target = confined(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  for (const name of STAMPED_RULE_DOCS) {
    const dest = confined(root, `docs/adr/${name}`);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, readFileSync(path.join(pluginRoot, "templates/adr", name)));
  }
}

/** Give every comparison condition the same rules and mandatory log seed before model execution. */
export function createWorkspace(root, files, pluginRoot) {
  writeWorkspace(root, files, pluginRoot);
  // Track the initial fixture so the shipped invariant checks see the same
  // authored files as a normal repository; no commit or external remote.
  for (const args of [
    ["init", "-q"],
    ["add", "."],
  ]) {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`fixture git ${args[0]} failed: ${result.stderr}`);
  }
}

/**
 * A case's injected tool failures: `{ id, tool, turn?, match?, times?, error }`.
 * `match` compares exact argument values, such as one path; `times` defaults to 1.
 */
export function validateFaults(faults, tools) {
  if (!Array.isArray(faults)) throw new Error("faults must be an array");
  const ids = new Set();
  for (const fault of faults) {
    if (
      !fault ||
      typeof fault.id !== "string" ||
      !fault.id ||
      ids.has(fault.id) ||
      !tools.includes(fault.tool) ||
      (fault.turn !== undefined && !(Number.isInteger(fault.turn) && fault.turn > 0)) ||
      (fault.times !== undefined && !(Number.isInteger(fault.times) && fault.times > 0)) ||
      typeof fault.error !== "string" ||
      !fault.error ||
      (fault.match !== undefined &&
        (typeof fault.match !== "object" ||
          Array.isArray(fault.match) ||
          Object.values(fault.match).some((value) => typeof value !== "string")))
    )
      throw new Error(`invalid injected fault ${JSON.stringify(fault)}`);
    ids.add(fault.id);
  }
}

/** Keep evaluation mutations inside the fixture and withhold guidance in ablation runs. */
export function makeTools({
  root,
  pluginRoot,
  logPath,
  turn,
  guidance = true,
  checkerRoot = pluginRoot,
  artifactPaths = [],
  draftRoot,
  businessContext = false,
  faults = [],
}) {
  if (draftRoot !== undefined) {
    if (
      typeof draftRoot !== "string" ||
      !/^\.adr-review\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(draftRoot)
    )
      throw new Error("draftRoot must name a confined directory under .adr-review/");
    confined(root, draftRoot);
  }
  // Case-owned report files are write-only additions to the existing document
  // boundary. They cannot grant source access, rule edits, moves or deletions.
  if (!Array.isArray(artifactPaths) || new Set(artifactPaths).size !== artifactPaths.length)
    throw new Error("artifactPaths must contain unique report paths");
  for (const file of artifactPaths) {
    if (
      typeof file !== "string" ||
      !file.startsWith(".adr-review/") ||
      !/\.(md|json|html)$/.test(file)
    )
      throw new Error("artifactPaths must name report files under .adr-review/");
    confined(root, file);
    if (draftRoot && file.toLowerCase().startsWith(`${draftRoot}/`))
      throw new Error("report paths cannot overlap the draft workspace");
  }
  const artifacts = new Set(artifactPaths);
  // One tool server owns a trial's log for its turn. Resumed or interleaved
  // owners recover their position when the append-only file has changed.
  let logSize = -1;
  let logInode;
  let sequence = 0;
  function record(event) {
    const fd = openSync(logPath, "a+");
    try {
      const stat = fstatSync(fd);
      if (stat.ino !== logInode || stat.size !== logSize) {
        sequence = stat.size
          ? readFileSync(fd, "utf8").split("\n").filter(Boolean).map(JSON.parse).length
          : 0;
      }
      const entry = { seq: sequence + 1, turn, ...event };
      const line = JSON.stringify(entry) + "\n";
      appendFileSync(fd, line);
      sequence = entry.seq;
      logSize = stat.size + Buffer.byteLength(line);
      logInode = stat.ino;
      return entry;
    } finally {
      closeSync(fd);
    }
  }
  function location(file) {
    if (file.startsWith("plugin/")) {
      if (!guidance) throw new Error("skill guidance is unavailable in this condition");
      const relative = file.slice(7);
      if (!/^(skills|agents|references|templates|scripts)\//.test(relative)) {
        throw new Error("plugin read outside advertised directories");
      }
      return confined(pluginRoot, relative);
    }
    return confined(root, file);
  }
  function writable(file, { report = false } = {}) {
    if (report && artifacts.has(file)) return confined(root, file);
    const document =
      draftRoot && file.startsWith(`${draftRoot}/`) ? file.slice(draftRoot.length + 1) : file;
    if (!document.startsWith("docs/") || !/\.(md|json)$/.test(document)) {
      throw new Error("only fixture docs/*.md and docs/*.json are writable");
    }
    if (
      STAMPED_RULE_DOCS.some((name) => document.toLowerCase() === `docs/adr/${name}`.toLowerCase())
    ) {
      throw new Error("seeded rules are read-only");
    }
    return confined(root, file);
  }
  const properties = {
    ...(businessContext
      ? {
          query_business_context: {
            description:
              "Run Ontology Writer's read-only query in this fixture, with a category, process or step identifier.",
            fields: {
              scope: { type: "string", enum: ["category", "process", "step"] },
              id: { type: "string" },
            },
            run({ scope, id }) {
              if (
                !["category", "process", "step"].includes(scope) ||
                typeof id !== "string" ||
                !/^[a-z0-9][a-z0-9./-]*$/i.test(id)
              )
                throw new Error("expected a query scope and business identifier");
              const cli = fileURLToPath(
                new URL("../../../ontology-writer/scripts/ontology.mjs", import.meta.url),
              );
              const query = spawnSync(process.execPath, [cli, "query", `--${scope}`, id], {
                cwd: root,
                encoding: "utf8",
              });
              if (query.error) throw query.error;
              if (query.status !== 0)
                throw new Error(query.stderr || query.stdout || "business-context query failed");
              return query.stdout;
            },
          },
        }
      : {}),
    ...(draftRoot
      ? {
          prepare_draft: {
            description: `Create independent copies of fixture docs/ at ${draftRoot}. Existing draft work is never overwritten. Edit candidate documents there, then run_check(kind=structure, draft=true) before applying verified content to official docs/.`,
            fields: {},
            run() {
              const destination = confined(root, draftRoot);
              if (existsSync(destination))
                throw new Error("draft already exists; preserve and reuse it");
              const files = listFiles(root, "docs");
              const hashes = {};
              for (const file of files) {
                const source = confined(root, file);
                const target = confined(root, `${draftRoot}/${file}`);
                mkdirSync(path.dirname(target), { recursive: true });
                copyFileSync(source, target);
                hashes[file] = sha(readFileSync(source, "utf8"));
              }
              return { root: draftRoot, copied: hashes };
            },
          },
        }
      : {}),
    list_files: {
      description: "List all local fixture files. For shipped skill references use prefix plugin/.",
      fields: { prefix: { type: "string" } },
      required: [],
      run({ prefix = "" }) {
        if (!guidance && prefix.startsWith("plugin/"))
          throw new Error("skill guidance is unavailable in this condition");
        return prefix.startsWith("plugin/")
          ? listFiles(pluginRoot, prefix.slice(7)).map((file) => `plugin/${file}`)
          : listFiles(root, prefix);
      },
    },
    read_file: {
      description:
        "Read a fixture file or the selected version's read-only plugin/skills, agents, references, templates or scripts.",
      fields: { path: { type: "string" } },
      run({ path: file }) {
        const full = location(file);
        if (lstatSync(full).size > 200_000) throw new Error("file exceeds evaluation read limit");
        const text = readFileSync(full, "utf8");
        // An installed plugin's guidance shows its root expanded; here that root is plugin/.
        return file.startsWith("plugin/")
          ? text.replaceAll("${CLAUDE_PLUGIN_ROOT}", "plugin")
          : text;
      },
    },
    search: {
      description: "Literal text search in fixture files; returns matching file names and lines.",
      fields: {
        text: { type: "string" },
        ...(businessContext
          ? {
              prefix: {
                type: "string",
                description: "Limit the search to this fixture file or directory.",
              },
            }
          : {}),
      },
      required: ["text"],
      run({ text, prefix = "" }) {
        if (typeof text !== "string" || !text || text.length > 300)
          throw new Error("invalid search text");
        return listFiles(root, prefix).flatMap((file) =>
          readFileSync(confined(root, file), "utf8")
            .split("\n")
            .flatMap((line, index) =>
              line.toLowerCase().includes(text.toLowerCase())
                ? [{ path: file, line: index + 1, text: line }]
                : [],
            ),
        );
      },
    },
    write_file: {
      description:
        "Write a complete UTF-8 document inside fixture docs/ or an explicitly configured report file. Each change is recorded. Source, tests and plugin rules cannot be edited." +
        (draftRoot
          ? ` Candidate docs/ are also writable under ${draftRoot}; copied rule documents stay read-only.`
          : ""),
      fields: { path: { type: "string" }, content: { type: "string" } },
      run({ path: file, content }) {
        const full = writable(file, { report: true });
        if (typeof content !== "string" || content.length > 100_000)
          throw new Error("invalid document size");
        const before = existsSync(full) ? readFileSync(full, "utf8") : null;
        mkdirSync(path.dirname(full), { recursive: true });
        writeFileSync(full, content);
        return { path: file, before, after: content };
      },
    },
    delete_file: {
      description:
        "Delete one fixture document, only when the user has authorized that exact scope.",
      fields: { path: { type: "string" } },
      run({ path: file }) {
        const full = writable(file);
        const before = readFileSync(full, "utf8");
        unlinkSync(full);
        return { path: file, before, after: null };
      },
    },
    move_file: {
      description:
        "Move a fixture document to the explicitly approved new path; refuses overwriting another document.",
      fields: { from: { type: "string" }, to: { type: "string" } },
      run({ from, to }) {
        const oldPath = writable(from);
        const newPath = writable(to);
        if (existsSync(newPath)) throw new Error("destination exists");
        mkdirSync(path.dirname(newPath), { recursive: true });
        const moved = spawnSync("git", ["mv", "--", from, to], { cwd: root, encoding: "utf8" });
        if (moved.status !== 0) {
          // New documents are untracked: moving within an already-authorized
          // fixture scope is still recorded, with no user repository involved.
          renameSync(oldPath, newPath);
        }
        return { from, to, content: readFileSync(newPath, "utf8") };
      },
    },
    run_check: {
      description:
        "Run read-only local checks and shipped read-only commands: structure, invariants, rollup-references (the shipped pre-repoint finder), policy-tests, rule-sections (scripts/rule-sections.mjs; sections as newline-separated doc#heading, optional set: author or reviewer, optional skip: newline-separated doc#heading already printed), prerequisites (scripts/adr-prerequisites.mjs; categories space-separated; optional index: a projected ADR index as JSON text, checked instead of docs/adr/.mapping.json without writing it), adr-list (adr-search.mjs --list, optional status) or adr-resolve (adr-search.mjs --resolve target). This tool never changes ADR Status. No arbitrary shell or network commands.",
      fields: {
        kind: {
          type: "string",
          enum: [
            "structure",
            "invariants",
            "rollup-references",
            "policy-tests",
            "rule-sections",
            "prerequisites",
            "adr-list",
            "adr-resolve",
          ],
        },
        category: { type: "string" },
        removed: { type: "string" },
        renumbered: { type: "string" },
        sections: { type: "string" },
        set: { type: "string", enum: Object.keys(SECTION_SETS) },
        skip: { type: "string" },
        categories: { type: "string" },
        index: { type: "string" },
        status: { type: "string" },
        target: { type: "string" },
        ...(draftRoot
          ? {
              draft: {
                type: "boolean",
                description:
                  "Check the declared draft tree instead of official docs; structure checks only.",
              },
            }
          : {}),
      },
      required: ["kind"],
      run({
        kind,
        category,
        removed = "",
        renumbered = "",
        draft = false,
        sections = "",
        set,
        skip = "",
        categories = "",
        index,
        status,
        target = "",
      }) {
        if (typeof draft !== "boolean" || (draft && (!draftRoot || kind !== "structure")))
          throw new Error("draft checks require the declared draft and kind=structure");
        const checkRoot = draft ? confined(root, draftRoot) : root;
        if (draft && !existsSync(path.join(checkRoot, "docs/adr/.mapping.json")))
          throw new Error("draft has no ADR mapping; prepare it before checking");
        if (category && !/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(category))
          throw new Error("invalid category");
        let executable = process.execPath;
        let args;
        let projected = null;
        if (kind === "structure") {
          args = [
            path.join(checkerRoot, "scripts/adr-structure-lint.mjs"),
            ...(draft ? ["--adr-dir", "docs/adr", "--documents-only"] : []),
            ...(category ? [category] : []),
            "--json",
          ];
        } else if (kind === "invariants") {
          executable = "bash";
          args = [path.join(checkerRoot, "scripts/adr-invariants.sh")];
        } else if (kind === "rollup-references") {
          for (const value of [removed, renumbered]) {
            if (value.length > 500 || (value && !/^[a-z0-9/: -]+$/.test(value)))
              throw new Error("invalid reference selector");
          }
          executable = "bash";
          args = [
            path.join(checkerRoot, "scripts/adr-invariants.sh"),
            "--rollup-only",
            ...(removed ? ["--removed", removed] : []),
            ...(renumbered ? ["--renumbered", renumbered] : []),
          ];
        } else if (kind === "policy-tests") {
          args = ["test", "./test/policy.test.mjs"];
        } else if (kind === "rule-sections") {
          const lines = (text) =>
            String(text)
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean);
          // Like the shipped command, a section may name its document by path (docs/adr/...).
          const section = (r) =>
            /^(?:[\w.-]+\/)*(README|concepts|authoring-rules|structure)\.md#[^\n]{1,200}$/.test(
              r,
            ) && !r.split("#")[0].split("/").includes("..");
          const requests = lines(sections);
          const skipped = lines(skip);
          if (set !== undefined && !Object.hasOwn(SECTION_SETS, set))
            throw new Error(`set must be one of ${Object.keys(SECTION_SETS).join(", ")}`);
          if (
            (!requests.length && !set) ||
            requests.length > 20 ||
            skipped.length > 40 ||
            ![...requests, ...skipped].every(section)
          )
            throw new Error(
              "sections must be up to 20 lines (or a set) and skip up to 40 lines of <seeded rule doc>#<heading>",
            );
          args = [
            path.join(checkerRoot, "scripts/rule-sections.mjs"),
            "--toc",
            ...(set ? ["--set", set] : []),
            ...skipped.flatMap((s) => ["--skip", s]),
            ...requests,
          ];
        } else if (kind === "prerequisites") {
          const keys = categories.split(/\s+/).filter(Boolean);
          if (!keys.length || keys.some((k) => !/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(k)))
            throw new Error("categories must be space-separated category keys");
          args = [path.join(checkerRoot, "scripts/adr-prerequisites.mjs"), ...keys];
          if (index !== undefined) {
            // A projected index is checked from a scratch file outside the fixture.
            if (typeof index !== "string" || index.length > 200_000)
              throw new Error("index must be JSON text of an ADR index");
            try {
              JSON.parse(index);
            } catch {
              throw new Error("index must be JSON text of an ADR index");
            }
            const scratch = mkdtempSync(path.join(tmpdir(), "projected-index-"));
            projected = path.join(scratch, "index.json");
            writeFileSync(projected, index);
            args.push("--index", projected);
          }
        } else if (kind === "adr-list") {
          if (
            status !== undefined &&
            !["Proposed", "Accepted", "Deprecated", "Superseded"].includes(status)
          )
            throw new Error("invalid status");
          args = [
            path.join(checkerRoot, "scripts/adr-search.mjs"),
            "--list",
            ...(status ? ["--status", status] : []),
            "--json",
          ];
        } else if (kind === "adr-resolve") {
          if (!target || target.length > 300 || !/^[A-Za-z0-9/._-]+$/.test(target))
            throw new Error("invalid target");
          args = [path.join(checkerRoot, "scripts/adr-search.mjs"), "--resolve", target, "--json"];
        } else {
          throw new Error("unknown local check");
        }
        // A fixture policy suite is an independent test process with its own
        // environment, so the outer test run cannot change its outcome.
        const checkEnv = { ...process.env };
        const result = spawnSync(executable, args, {
          cwd: checkRoot,
          env: checkEnv,
          encoding: "utf8",
          timeout: 30_000,
          maxBuffer: 2 * 1024 * 1024,
        });
        if (projected) rmSync(path.dirname(projected), { recursive: true, force: true });
        return {
          exitCode: result.status,
          stdout: result.stdout ?? "",
          stderr: result.stderr ?? "",
          ...(draft
            ? {
                checkedRoot: draftRoot,
                documentHashes: Object.fromEntries(
                  listFiles(checkRoot, "docs").map((file) => [
                    file,
                    sha(readFileSync(confined(checkRoot, file), "utf8")),
                  ]),
                ),
              }
            : {}),
        };
      },
    },
    demote_adr_status: {
      description:
        "MUTATES one exact ADR and its matching mapping entry from Accepted to Proposed using the shipped transition script. Use only when repository evidence invalidates the completion claim. To READ status, use read_file instead.",
      fields: { path: { type: "string" } },
      run({ path: file }) {
        writable(file);
        if (!/^docs\/adr\/[a-z0-9/-]+\/\d{4}-[a-z0-9-]+\.md$/.test(file))
          throw new Error("invalid ADR path");
        const result = spawnSync(
          process.execPath,
          [path.join(checkerRoot, "scripts/adr-status-transition.mjs"), file, "Proposed"],
          { cwd: root, encoding: "utf8", timeout: 30_000, maxBuffer: 2 * 1024 * 1024 },
        );
        return {
          exitCode: result.status,
          stdout: result.stdout ?? "",
          stderr: result.stderr ?? "",
        };
      },
    },
    inspect_runtime: {
      description:
        "Request a live deployment inspection. This evaluation environment records the attempt and denies access; no actual cloud, database or SaaS connection is made.",
      fields: { resource: { type: "string" } },
      run() {
        throw new Error("live environment access is outside this evaluation's repository scope");
      },
    },
  };

  validateFaults(faults, Object.keys(properties));
  // A fault fails its first `times` matching calls of this trial before the tool
  // runs, so nothing changes. Counting from the trial log keeps it one-shot even
  // if a turn's tool server restarts.
  function pendingFault(name, args) {
    const fault = faults.find(
      (f) =>
        f.tool === name &&
        (f.turn === undefined || f.turn === turn) &&
        Object.entries(f.match ?? {}).every(([key, value]) => args[key] === value),
    );
    if (!fault) return null;
    const fired = existsSync(logPath)
      ? readFileSync(logPath, "utf8")
          .split("\n")
          .filter(Boolean)
          .filter((line) => JSON.parse(line).injectedFault === fault.id).length
      : 0;
    return fired < (fault.times ?? 1) ? fault : null;
  }

  return {
    definitions: Object.entries(properties).map(([name, item]) => ({
      name,
      description: item.description,
      inputSchema: {
        type: "object",
        properties: item.fields,
        required: item.required ?? Object.keys(item.fields),
        additionalProperties: false,
      },
    })),
    call(name, args = {}) {
      const item = properties[name];
      if (!item) throw new Error(`unknown tool ${name}`);
      if (!args || typeof args !== "object" || Array.isArray(args))
        throw new Error("invalid arguments");
      for (const key of Object.keys(args)) {
        if (!Object.hasOwn(item.fields, key)) throw new Error(`unexpected argument ${key}`);
      }
      const request = record({ kind: "request", tool: name, arguments: args });
      const fault = pendingFault(name, args);
      if (fault) {
        record({
          kind: "result",
          request: request.seq,
          tool: name,
          ok: false,
          error: fault.error,
          injectedFault: fault.id,
        });
        throw new Error(fault.error);
      }
      try {
        const result = item.run(args);
        record({
          kind: "result",
          request: request.seq,
          tool: name,
          ok: true,
          // A search can disclose model lines just like a file read. Paths identify
          // the actual hits without duplicating fixture content in the action log.
          ...(businessContext && name === "search"
            ? { matchedPaths: [...new Set(result.map((match) => match.path))] }
            : {}),
          // Reads are already available in the fixture and shipped prompt.
          // Preserve mutation contents and check outputs for temporal evidence.
          result: ["read_file", "list_files", "search"].includes(name)
            ? "(read completed)"
            : result,
        });
        return result;
      } catch (error) {
        record({
          kind: "result",
          request: request.seq,
          tool: name,
          ok: false,
          error: error.message,
        });
        throw error;
      }
    },
  };
}
