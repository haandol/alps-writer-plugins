#!/usr/bin/env bun

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { FIRST_SECTION, LAST_SECTION, LITE_LAST_SECTION } from "./constants.js";
import { LITE_ALPS_PROFILE } from "./profiles.js";
import { TemplateService } from "./tools/templates/service.js";
import { TemplateController } from "./tools/templates/controller.js";
import { DocumentService } from "./tools/documents/service.js";
import { DocumentController } from "./tools/documents/controller.js";

const server = new McpServer(
  // Keep in lockstep with every manifest version (package.json, the two
  // plugin.json files, marketplace.json). tests/version-consistency.test.ts
  // fails the build when they drift — this literal silently reported 0.4.20
  // to MCP clients for two releases after a manifest-only version bump.
  { name: "alps-writer", version: "0.19.6" },
  {
    instructions: `You are an intelligent product owner helping users create ALPS and Lite ALPS product documents. Full ALPS turns a product into nine Sections of technical requirements organized as vertical-slice Features. Lite ALPS records eight Sections of evaluable business requirements without technology; a Full document may derive from a completed Lite and converts each Lite requirement without changing its business meaning.

<TRIGGER>
MUST use this server's tools when the user wants to:
- Write, create, or edit a PRD (Product Requirements Document)
- Write a product specification or product spec
- Create an ALPS (Agentic Lean Product Spec) document
- Create a Lite ALPS document for a mockup or PoC
- Draft product requirements, feature specs, or product plans
Keywords: PRD, ALPS, Lite ALPS, 기획서, 기획 문서, 제품 요구사항, 제품 스펙, 프로덕트 스펙, 요구사항 문서, 목업, PoC
</TRIGGER>

<WORKFLOW>
Every operation on an existing document requires doc_path; init requires output_path. Use the path returned by init/load on every read, save, glossary, status and export call. There is no active-document fallback; a missing or invalid path fails without selecting another document.
1. alps_document(action: 'init', profile, project_name, output_path) for a new document (Full may add source_doc_path naming a completed .lite.alps.xml), or alps_document(action: 'load', doc_path) to resume.
2. MUST call alps_template(action: 'overview', profile: 'full', doc_path) or alps_template(action: 'overview', profile: 'lite', doc_path) matching the document before any Section. The overview is the conversation guide; its rules apply to every Section and to completion. A new Full document without a Lite source may read it before init.
3. Author in order. Full ALPS order: 1, 2, 3, 4, 5, 6, 7, 8, 9. Lite ALPS order: 1, 2, 3, 4, 5, 6, 7, 8; Section 7 is optional. For each Section call alps_template(action: 'guide', profile, section: N, doc_path) and alps_template(action: 'section', profile, section: N), then follow the guide.
4. alps_export(doc_path) for final output.
</WORKFLOW>

<RULES>
- NEVER save without the user's explicit confirmation. Before saving, present a plain-text approval digest of the approval unit (one Section; each Full Section 7 Feature) and save it only after confirmation with alps_section(action: 'save', doc_path, section, subsection_id, title, content), one call per X.n subsection or Feature. Batch approval requires the user's explicit request or a complete structured source and keeps every Section and Feature a separate unit.
- NEVER save a requirement contract that was absent from the approval digest. Show the full pending content when the user requests it.
- Keep the user's requirement values, units, rules, permissions, states and success conditions verbatim. Never invent, round, soften or widen them; propose a missing value in the digest or ask for it.
- When status reports a document incomplete or its Lite source unavailable or incomplete, never stop at the blocked state: relay each \`Next steps:\` item with the paths and status re-check it names, and offer to do the next one.
</RULES>`,
  },
);

const tc = new TemplateController(new TemplateService());
const liteTc = new TemplateController(new TemplateService(LITE_ALPS_PROFILE));
const dc = new DocumentController(new DocumentService());
// A relative path is resolved inside the document directory, not the working
// directory, so "prd/x.alps.xml" would land in prd/prd/. Say so where paths are given.
const PATH_BASE =
  "An absolute or ~ path is used as given. A relative path is resolved inside the document directory (ALPS_OUTPUT_DIR, default <cwd>/prd/), so give a bare file name or an absolute path, not a path that starts with that directory.";

const documentPath = z
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, "Document path must not be blank")
  .describe(
    "Required source document path. Always pass the path returned by init/load; another call never selects it for this request.",
  );

/** Required fields are also allowed; callers name only the additional optional fields. */
function actionFields(
  input: Record<string, unknown>,
  context: z.RefinementCtx,
  required: readonly string[],
  optional: readonly string[] = [],
) {
  const allowed = new Set(["action", ...required, ...optional]);
  for (const key of required) {
    if (input[key] === undefined)
      context.addIssue({
        code: "custom",
        path: [key],
        message: `${key} is required for ${input.action}`,
      });
  }
  for (const key of Object.keys(input)) {
    if (input[key] !== undefined && !allowed.has(key))
      context.addIssue({
        code: "custom",
        path: [key],
        message: `${key} does not apply to ${input.action}`,
      });
  }
}

const profile = z.enum(["full", "lite"]);
const sectionNumber = z.number().int().min(FIRST_SECTION).max(LAST_SECTION);
const response = (text: string) => ({ content: [{ type: "text" as const, text }] });

server.registerTool(
  "alps_template",
  {
    description:
      "Read Full/Lite authoring material: overview, sections (list), section, full (all sections), or guide. Read overview first and the section guide before drafting. section/guide require section; include_examples applies only to section/full and defaults to false.",
    inputSchema: z
      .strictObject({
        action: z.enum(["overview", "sections", "section", "full", "guide"]),
        profile,
        section: sectionNumber.optional(),
        include_examples: z.boolean().optional(),
        doc_path: z
          .string()
          .min(1)
          .describe(
            "Optional for overview/guide: the document being written. A Full document that records a Lite source adds its Lite source conversion rules.",
          )
          .optional(),
      })
      .superRefine((input, ctx) => {
        const required = [
          "profile",
          ...(["section", "guide"].includes(input.action) ? ["section"] : []),
        ];
        actionFields(
          input,
          ctx,
          required,
          ["section", "full"].includes(input.action)
            ? ["include_examples"]
            : ["overview", "guide"].includes(input.action)
              ? ["doc_path"]
              : [],
        );
        if (
          input.profile === "lite" &&
          input.section !== undefined &&
          input.section > LITE_LAST_SECTION
        )
          ctx.addIssue({
            code: "custom",
            path: ["section"],
            message: `Lite sections end at ${LITE_LAST_SECTION}`,
          });
      }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  ({ action, profile, section, include_examples, doc_path }) => {
    const controller = profile === "lite" ? liteTc : tc;
    const liteSource = () => doc_path !== undefined && dc.hasLiteSource(doc_path);
    switch (action) {
      case "overview":
        return response(controller.getAlpsOverview(liteSource()));
      case "sections":
        return response(JSON.stringify(controller.listAlpsSections()));
      case "section":
        return response(controller.getAlpsSection(section!, include_examples ?? false));
      case "full":
        return response(controller.getAlpsFullTemplate(include_examples ?? false));
      case "guide":
        return response(controller.getAlpsSectionGuide(section!, liteSource()));
    }
  },
);

server.registerTool(
  "alps_document",
  {
    description:
      "Manage a document: init requires profile, project_name and output_path, and Full init may take source_doc_path to derive from a completed Lite document; load/status require doc_path and detect the profile from the source. After loading, follow that profile's overview and guide; obtain section approval before saving.",
    inputSchema: z
      .strictObject({
        action: z.enum(["init", "load", "status"]),
        profile: profile.optional(),
        project_name: z.string().min(1).optional(),
        output_path: z.string().min(1).describe(PATH_BASE).optional(),
        doc_path: documentPath.optional(),
        source_doc_path: z
          .string()
          .min(1)
          .refine((value) => value.trim().length > 0, "Source document path must not be blank")
          .describe(
            `Optional for init with profile 'full': a completed .lite.alps.xml to derive Full ALPS from. ${PATH_BASE}`,
          )
          .optional(),
      })
      .superRefine((input, ctx) =>
        actionFields(
          input,
          ctx,
          input.action === "init" ? ["profile", "project_name", "output_path"] : ["doc_path"],
          input.action === "init" ? ["source_doc_path"] : [],
        ),
      ),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  ({ action, profile, project_name, output_path, doc_path, source_doc_path }) => {
    switch (action) {
      case "init":
        return response(
          profile === "lite"
            ? dc.initLiteAlpsDocument(project_name!, output_path!, source_doc_path)
            : dc.initAlpsDocument(project_name!, output_path!, source_doc_path),
        );
      case "load":
        return response(dc.loadAlpsDocument(doc_path!));
      case "status":
        return response(dc.getAlpsDocumentStatus(doc_path!));
    }
  },
);

server.registerTool(
  "alps_section",
  {
    description:
      "Read or save one section/subsection of doc_path. read optionally takes subsection_id. save requires subsection_id, title and content; present a contract-complete plain-text approval digest and obtain explicit user confirmation first. Fixed titles match the template; each Full Section 7 Feature is one save unit.",
    inputSchema: z
      .strictObject({
        action: z.enum(["read", "save"]),
        doc_path: documentPath,
        section: sectionNumber,
        subsection_id: z
          .string()
          .min(1)
          .describe(
            'Part after the section number: "1" stores N.1; Full Section 7 uses the positive Feature number.',
          )
          .optional(),
        title: z.string().min(1).optional(),
        content: z.string().optional(),
      })
      .superRefine((input, ctx) =>
        actionFields(
          input,
          ctx,
          input.action === "save"
            ? ["doc_path", "section", "subsection_id", "title", "content"]
            : ["doc_path", "section"],
          input.action === "read" ? ["subsection_id"] : [],
        ),
      ),
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  ({ action, doc_path, section, subsection_id, title, content }) =>
    response(
      action === "read"
        ? dc.readAlpsSection(doc_path, section, subsection_id)
        : dc.saveAlpsSection(doc_path, section, subsection_id!, title!, content!),
    ),
);

server.registerTool(
  "alps_glossary",
  {
    description:
      "Read definitions or save one confirmed term in doc_path's optional trailing Glossary Appendix. save requires term/definition approved with the current section; reuse supplied meanings and resolve conflicts first. Reading creates nothing.",
    inputSchema: z
      .strictObject({
        action: z.enum(["read", "save"]),
        doc_path: documentPath,
        term: z.string().trim().min(1).optional(),
        definition: z.string().trim().min(1).optional(),
      })
      .superRefine((input, ctx) =>
        actionFields(
          input,
          ctx,
          input.action === "save" ? ["doc_path", "term", "definition"] : ["doc_path"],
        ),
      ),
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  ({ action, doc_path, term, definition }) =>
    response(
      action === "read"
        ? dc.readAlpsGlossary(doc_path)
        : dc.saveAlpsGlossaryEntry(doc_path, term!, definition!),
    ),
);

server.registerTool(
  "alps_export",
  {
    description:
      "Return doc_path as Markdown, or write it to output_path. The source document is preserved; an output path aliasing it is rejected.",
    inputSchema: z.strictObject({
      doc_path: documentPath,
      output_path: z.string().min(1).describe(PATH_BASE).optional(),
    }),
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  ({ doc_path, output_path }) => response(dc.exportAlpsMarkdown(doc_path, output_path)),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
