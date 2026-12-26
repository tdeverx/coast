// What a book's own stylesheets say about how its words are set, in the few ways that count on Coast's paper. The browser reads them, so nothing in them is ever loaded.
import type { Block, Style } from './book';

/** What is kept of them. Everything else, like colours and fonts, is up to whoever reads. */
const kept = ['font-style', 'font-weight', 'font-variant', 'font-variant-caps', 'font-size', 'text-align', 'text-indent', 'text-decoration', 'text-decoration-line', 'vertical-align', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'display', 'visibility', 'break-before', 'page-break-before', 'white-space', 'width', 'text-transform', 'list-style-type', 'float'] as const;
export type Said = Partial<Record<(typeof kept)[number], string>>;
type Rule = { selector: string; weight: number; said: Said };
export type Sheet = Rule[];

/** How much a selector counts. by hand: as the browser counts, near enough for books */
const weigh = (selector: string) => (selector.match(/#[\w-]+/g)?.length ?? 0) * 10000 + (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g)?.length ?? 0) * 100 + (selector.match(/(^|[\s>+~])[a-z][\w-]*/gi)?.length ?? 0);
const saidBy = (style: CSSStyleDeclaration): Said | undefined => {
  let said: Said | undefined;
  for (const name of kept) { const value = style.getPropertyValue(name); if (value) (said ??= {})[name] = value; }
  return said;
};
export function readStyles(css: string): Sheet {
  const sheet = new CSSStyleSheet(), rules: Sheet = [];
  try { sheet.replaceSync(css); } catch { return rules; }
  const take = (list: CSSRuleList) => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) { const said = saidBy(rule.style); if (said) for (const selector of rule.selectorText.split(/,(?![^(]*\))/)) rules.push({ selector: selector.trim(), weight: weigh(selector), said }); }
      else if (rule instanceof CSSMediaRule && /^(all|screen)?$/.test(rule.media.mediaText)) take(rule.cssRules);
    }
  };
  take(sheet.cssRules);
  return rules;
}

/** What they say about every element of a chapter, the strongest last. */
export function applied(doc: Document, sheets: Sheet[]): (element: Element) => Said {
  const all = new Map<Element, Said>();
  // A stable sort, so of two that count the same the later one wins.
  for (const { selector, said } of sheets.flat().sort((a, b) => a.weight - b.weight)) {
    let some: NodeListOf<Element>;
    try { some = doc.querySelectorAll(selector); } catch { continue; }
    for (const element of some) all.set(element, { ...all.get(element), ...said });
  }
  for (const element of doc.querySelectorAll('[style]')) {
    const sheet = new CSSStyleSheet();
    try { sheet.replaceSync(`a{${element.getAttribute('style')!.replace(/[{}]/g, '')}}`); } catch { continue; }
    const rule = sheet.cssRules[0], said = rule instanceof CSSStyleRule ? saidBy(rule.style) : undefined;
    if (said) all.set(element, { ...all.get(element), ...said });
  }
  return (element) => all.get(element) ?? none;
}
const none: Said = {};

/** A length in sizes of the text. A share is one of a line. by hand: a size is 16 px, a line about 30 of them */
export function sizes(value: string | undefined): number | undefined {
  const found = value && /^(-?[\d.]+)(px|em|rem|pt|%|ex|ch)?$/.exec(value.trim());
  if (!found) return;
  const many = Number(found[1]);
  if (!Number.isFinite(many)) return;
  switch (found[2]) { case 'px': return many / 16; case 'pt': return many / 12; case '%': return (many / 100) * 30; case 'ex': case 'ch': return many / 2; case undefined: return many ? undefined : 0; default: return many; }
}
/** How large text is against the text round it. */
export function scaled(value: string | undefined): number | undefined {
  if (!value) return;
  const named: Record<string, number> = { 'xx-small': 0.6, 'x-small': 0.7, small: 0.85, smaller: 0.85, medium: 1, large: 1.15, larger: 1.2, 'x-large': 1.4, 'xx-large': 1.7 };
  if (value in named) return named[value];
  if (value.endsWith('%')) return Number(value.slice(0, -1)) / 100 || undefined;
  return sizes(value) || undefined;
}

export function styled(style: Style, said: Said): Style {
  const next = { ...style }, line = said['text-decoration-line'] ?? said['text-decoration'], weight = said['font-weight'], scale = scaled(said['font-size']);
  if (said['font-style']) next.slant = /italic|oblique/.test(said['font-style']) || undefined;
  if (weight) next.strong = /bold/.test(weight) || Number(weight) >= 600 || undefined;
  if (said['font-variant-caps'] ?? said['font-variant']) next.caps = /small-caps/.test(said['font-variant-caps'] ?? said['font-variant']!) || undefined;
  if (line) next.line = /underline/.test(line) ? 'under' : /line-through/.test(line) ? 'through' : undefined;
  if (said['vertical-align']) next.raise = /^super|text-top/.test(said['vertical-align']) ? 1 : said['vertical-align'] === 'sub' ? -1 : undefined;
  // The first letter of a chapter, drawn as high as three lines, is set like the others. by hand
  if (scale !== undefined) { const now = (style.scale ?? 1) * scale; next.scale = now > 1.35 || said.float === 'left' ? undefined : Math.max(0.7, now); }
  return next;
}
export const alignOf = (value: string | undefined): Block['align'] | 'justify' | undefined => (value === 'center' ? 'center' : value === 'right' || value === 'end' ? 'right' : value === 'left' || value === 'start' ? 'left' : value === 'justify' ? 'justify' : undefined);
