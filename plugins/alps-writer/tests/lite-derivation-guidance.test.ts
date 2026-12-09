import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { TemplateService } from "../src/tools/templates/service.js";
import { serverInstructions } from "./server-instructions.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const flat = (text: string) => text.replace(/\s+/g, " ");
const read = (...segments: string[]) => flat(fs.readFileSync(path.join(ROOT, ...segments), "utf8"));
const templates = new TemplateService();

const liteSourceBlock = (section: number): string => {
  const blocks = [
    ...templates
      .getSectionGuide(section, true)
      .matchAll(/<lite_source>\n([\s\S]*?)\n<\/lite_source>/g),
  ];
  assert.equal(blocks.length, 1, `guide ${section} has one <lite_source> block`);
  return blocks[0][1];
};

test("every Full Section guide opens its Lite source block with the same rules", () => {
  const preambles = Array.from(
    { length: 9 },
    (_, index) => liteSourceBlock(index + 1).split("\n\n")[0],
  );
  assert.equal(new Set(preambles).size, 1, "the nine preambles are identical");
  const preamble = flat(preambles[0]);
  // The read call and the status label it takes the path from.
  assert.match(preamble, /alps_section\(action: 'read', doc_path: /);
  assert.ok(preamble.includes("`Lite source path:`"));
  // One anchor each: no business meaning without a Lite ID, and a gap is a Lite approval.
  assert.match(preamble, /without a Lite ID/);
  assert.match(preamble, /Lite change proposal/);
});

// The alps-full-routes-business-gap-to-lite eval judges the routing itself; these
// anchors show each rule reached the guides, the overview and the skill.
test("Full NFR and metric guides route undefined business conditions and settled tensions to Lite", () => {
  assert.match(flat(liteSourceBlock(5)), /observation condition/);
  assert.match(flat(liteSourceBlock(2)), /tension decision/);
  assert.match(flat(liteSourceBlock(8)), /tension decision/);

  const overview = flat(templates.getOverview(true));
  assert.match(overview, /observation condition/);
  assert.match(overview, /tension decision/);
  assert.match(read("skills", "alps-init", "SKILL.md"), /tension decision/);
});

test("an unusable source or incomplete document is always followed by its next steps", async () => {
  const overview = flat(templates.getOverview(true));
  assert.ok(overview.includes("`Lite source path:`"));

  // `Next steps:` is the label status prints; every surface relays it.
  const surfaces: Record<string, string> = {
    "server instructions": flat(await serverInstructions()),
    "Full overview": overview,
    "alps-init": read("skills", "alps-init", "SKILL.md"),
    "lite-alps-init": read("skills", "lite-alps-init", "SKILL.md"),
  };
  for (const [surface, source] of Object.entries(surfaces))
    assert.ok(source.includes("`Next steps:`"), surface);
  assert.match(surfaces["lite-alps-init"], /deep-research review/);
});
