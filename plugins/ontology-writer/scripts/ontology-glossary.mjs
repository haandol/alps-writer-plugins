// The read-only glossary of the view: the model's actor, concept and event terms,
// derived from the graph each time the view is drawn and never stored elsewhere.
import {
  CLASSES,
  RDFS,
  SYNONYM_TYPES,
  elementId,
  escapeHtml as esc,
  termsOf,
} from "./ontology-lib.mjs";

/**
 * Every shown actor, concept and event once: concepts and events under their own
 * BC, in the model's BC order, actors in their own group. Entries carry only the
 * model's name, synonyms, definition and specializations.
 *
 * @param {object} index The indexed model graph.
 * @param {Iterable<string>} shown Element ids the view shows (retired ones left out).
 */
export function glossaryGroups(index, shown, lang = "en") {
  const visible = new Set(shown);
  const ko = lang === "ko";
  const name = (iri) => index.literal(iri, `${RDFS}label`)[0]?.value ?? elementId(iri);
  const groups = new Map(
    index
      .ofType("BoundedContext")
      .filter((iri) => visible.has(elementId(iri)))
      .map((iri) => [elementId(iri), { id: elementId(iri), name: name(iri), entries: [] }]),
  );
  groups.set("", { id: "", name: ko ? "컨텍스트 미기록" : "Context not recorded", entries: [] });
  groups.set(null, { id: null, name: ko ? "행위자" : "Actors", entries: [] });
  const refs = (list) =>
    list
      .map(elementId)
      .filter((id) => visible.has(id))
      .sort();
  for (const type of SYNONYM_TYPES)
    for (const iri of index.ofType(type)) {
      const id = elementId(iri);
      if (!visible.has(id)) continue;
      const owner = type === "Actor" ? null : (elementId(index.out(iri, "inContext")[0]) ?? "");
      const { names, synonyms } = termsOf(index, iri);
      (groups.get(owner) ?? groups.get("")).entries.push({
        id,
        type,
        name: names[0] ?? id,
        synonyms: [...synonyms].sort(),
        definition: index.literal(iri, "definition")[0]?.value ?? null,
        broader: refs(index.out(iri, "specializes")),
        narrower: refs(index.into(iri, "specializes")),
      });
    }
  const collator = new Intl.Collator(lang, { sensitivity: "base" });
  return [...groups.values()]
    .filter((g) => g.entries.length)
    .map((g) => ({ ...g, entries: g.entries.sort((a, b) => collator.compare(a.name, b.name)) }));
}

/** The glossary panel; each term opens the element's detail through the view's own action. */
export function renderGlossaryPanel(groups, lang = "en") {
  const ko = lang === "ko";
  const word = (kr, en) => (ko ? kr : en);
  const typeName = new Map(CLASSES.map((c) => [c.key, ko ? c.ko : c.key]));
  const names = new Map(groups.flatMap((g) => g.entries.map((e) => [e.id, e.name])));
  const open = (id, label) =>
    `<button type="button" data-action="element" data-id="${esc(id)}">${esc(label)}</button>`;
  const links = (ids) => ids.map((id) => open(id, names.get(id) ?? id)).join(", ");
  const line = (label, body) => `<p class="glossary-line"><span>${esc(label)}</span> ${body}</p>`;
  const body = groups
    .map(
      (g) =>
        `<section class="glossary-group" data-glossary-group><h4>${esc(g.name)}${g.id ? ` <code>${esc(g.id)}</code>` : ""}</h4><dl>${g.entries
          .map(
            (e) =>
              `<div class="glossary-entry" data-glossary-entry="${esc(e.id)}" data-glossary-text="${esc([e.name, ...e.synonyms, e.definition ?? ""].join("\n").toLowerCase())}"><dt>${open(e.id, e.name)}<span class="glossary-type">${esc(typeName.get(e.type))}</span></dt><dd>${e.synonyms.length ? line(word("동의어", "Synonyms"), e.synonyms.map(esc).join(", ")) : ""}<p>${esc(e.definition ?? "—")}</p>${e.broader.length ? line(word("상위 개념", "Kind of"), links(e.broader)) : ""}${e.narrower.length ? line(word("하위 개념", "Kinds"), links(e.narrower)) : ""}</dd></div>`,
          )
          .join("")}</dl></section>`,
    )
    .join("");
  return `<section class="guidance-panel glossary-panel" id="glossary-panel" hidden aria-labelledby="glossary-title"><div class="panel-title"><h3 id="glossary-title" tabindex="-1">${word("용어 사전", "Glossary")}</h3><button type="button" id="glossary-close">${word("닫기", "Close")}</button></div>
<p>${word("모델에 기록된 행위자·업무 개념·업무 사건의 대표 이름, 동의어, 정의와 분류입니다. 모델에서 만든 읽기 전용 목록이며, 용어를 바꾸려면 /ontology-edit 로 모델 변경을 요청하세요.", "Preferred names, synonyms, definitions and specializations of the actors, business concepts and business events the model records. This read-only list is derived from the model; request a model change with /ontology-edit to change a term.")}</p>
<div class="glossary-search"><label for="glossary-search">${word("용어 검색", "Search terms")}</label><input id="glossary-search" type="search" placeholder="${word("이름, 동의어, 정의", "Name, synonym or definition")}" autocomplete="off" aria-controls="glossary-list"><span id="glossary-status" role="status"></span></div>
<div id="glossary-list">${body || `<p>${word("기록된 용어가 없습니다.", "No term is recorded.")}</p>`}</div></section>`;
}
