/**
 * Ranks glass surfaces in the order the browser paints them, so each surface sees exactly the
 * surfaces painted below it.
 *
 * Two surfaces are compared inside their nearest common stacking context: whichever of the
 * contexts that contain them (directly under the common one) has the higher z-index paints
 * later, and on a tie the later one in the document does. Every surface is a stacking context
 * itself (`isolation: isolate`), and a stacking context without a z-index paints at level 0, so
 * this matches CSS painting order for everything a surface can be inside. A surface nested in
 * another paints above it.
 */

interface Info {
  readonly context: boolean;
  readonly z: number;
}

const zApplies = (style: CSSStyleDeclaration, parent: CSSStyleDeclaration | null): boolean =>
  style.position !== "static" ||
  (parent !== null && /^(inline-)?(flex|grid)$/.test(parent.display));

function createsContext(
  element: Element,
  style: CSSStyleDeclaration,
  parent: CSSStyleDeclaration | null,
): boolean {
  if (element === element.ownerDocument.documentElement) return true;
  if (style.position === "fixed" || style.position === "sticky") return true;
  if (style.zIndex !== "auto" && zApplies(style, parent)) return true;
  if (parseFloat(style.opacity) < 1) return true;
  if (
    style.transform !== "none" ||
    style.translate !== "none" ||
    style.rotate !== "none" ||
    style.scale !== "none"
  )
    return true;
  if (style.filter !== "none" || (style.backdropFilter ?? "none") !== "none") return true;
  if (style.clipPath !== "none" || (style.maskImage ?? "none") !== "none") return true;
  if (style.mixBlendMode !== "normal" || style.isolation === "isolate") return true;
  if (/\b(transform|opacity|filter|translate|rotate|scale)\b/.test(style.willChange)) return true;
  if (/\b(layout|paint|strict|content)\b/.test(style.contain)) return true;
  if (style.containerType === "size" || style.containerType === "inline-size") return true;
  return false;
}

/**
 * Coast: what the last ranking read. With it, a change to one element's own inline style reads
 * again only what stands between that element and the glass in it, as nothing else can have
 * changed. A page where something moves by a custom property ranks with every picture.
 */
export interface Ranking {
  readonly infos: Map<Element, Info>;
  readonly ranks: Map<HTMLElement, number>;
}

/** Coast: whether `last` still holds after the inline styles of `changed` did. */
export function stillRanked(last: Ranking, surfaces: Iterable<HTMLElement>, changed: ReadonlySet<Element>): boolean {
  const read = new Set<Element>();
  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element) => {
    let style = styles.get(element);
    if (!style) styles.set(element, (style = getComputedStyle(element)));
    return style;
  };
  for (const surface of surfaces) {
    // From the glass up to the outermost element that changed.
    const path: Element[] = [];
    let count = 0;
    for (let node: Element | null = surface; node; node = node.parentElement) {
      path.push(node);
      if (changed.has(node)) count = path.length;
    }
    for (const element of path.slice(0, count)) {
      if (read.has(element)) break;
      read.add(element);
      const known = last.infos.get(element);
      // The glass itself is only read when it was compared by its own level.
      if (!known) {
        if (element === surface) continue;
        return false;
      }
      const now = infoFrom(element, styleOf);
      if (now.context !== known.context || now.z !== known.z) return false;
    }
  }
  return true;
}

function infoFrom(element: Element, styleOf: (element: Element) => CSSStyleDeclaration): Info {
  const style = styleOf(element);
  const parent = element.parentElement ? styleOf(element.parentElement) : null;
  const z = style.zIndex !== "auto" && zApplies(style, parent) ? parseInt(style.zIndex, 10) || 0 : 0;
  return { context: createsContext(element, style, parent), z };
}

export function rankSurfaces(surfaces: readonly HTMLElement[]): Map<HTMLElement, number> {
  return rankAll(surfaces).ranks;
}

export function rankAll(surfaces: readonly HTMLElement[]): Ranking {
  const infos = new Map<Element, Info>();
  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element) => {
    let style = styles.get(element);
    if (!style) {
      style = getComputedStyle(element);
      styles.set(element, style);
    }
    return style;
  };
  const infoOf = (element: Element): Info => {
    let info = infos.get(element);
    if (!info) {
      info = infoFrom(element, styleOf);
      infos.set(element, info);
    }
    return info;
  };
  // Each surface's stacking contexts, from itself up to the root.
  const chains = new Map<HTMLElement, Element[]>();
  for (const surface of surfaces) {
    const chain: Element[] = [surface];
    for (let node = surface.parentElement; node; node = node.parentElement)
      if (infoOf(node).context) chain.push(node);
    chains.set(surface, chain);
  }

  const compare = (a: HTMLElement, b: HTMLElement): number => {
    if (a === b) return 0;
    if (a.contains(b)) return -1;
    if (b.contains(a)) return 1;
    const ca = chains.get(a) ?? [a];
    const cb = chains.get(b) ?? [b];
    // The contexts both are in are the same run at the root end of both chains.
    let i = ca.length - 1;
    let j = cb.length - 1;
    while (i > 0 && j > 0 && ca[i] === cb[j]) {
      i -= 1;
      j -= 1;
    }
    const childA = ca[i] ?? a;
    const childB = cb[j] ?? b;
    const za = infoOf(childA).z;
    const zb = infoOf(childB).z;
    if (za !== zb) return za - zb;
    return childA.compareDocumentPosition(childB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  };

  const sorted = [...surfaces].sort(compare);
  return { infos, ranks: new Map(sorted.map((surface, index) => [surface, index + 1])) };
}

const TRANSFORMS = ["transform", "translate", "rotate", "scale"] as const;
type TransformName = (typeof TRANSFORMS)[number];
const isTransform = (name: string): name is TransformName =>
  (TRANSFORMS as readonly string[]).includes(name);

interface InlineStyle {
  /** Every declaration but the transforms, as written, in order. */
  readonly rest: string[];
  /** The last value given for each transform property. */
  readonly transforms: Partial<Record<TransformName, string>>;
}

/**
 * Where the declaration starting at `start` ends: its `;`, minding quotes, parentheses and
 * escapes, or the end of the text. A declaration always starts outside quotes and parentheses.
 */
function declarationEnd(text: string, start: number): number {
  let depth = 0;
  let quote = 0;
  for (let i = start; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c === 92 /* \ */) i += 1;
    else if (quote) {
      if (c === quote) quote = 0;
    } else if (c === 34 /* " */ || c === 39 /* ' */) quote = c;
    else if (c === 40 /* ( */) depth += 1;
    else if (c === 41 /* ) */) depth = Math.max(0, depth - 1);
    else if (c === 59 /* ; */ && depth === 0) return i;
  }
  return text.length;
}

/** Split an inline `style` attribute into declarations. */
function parseInline(text: string): InlineStyle {
  const style: InlineStyle = { rest: [], transforms: {} };
  for (let start = 0; ;) {
    const end = declarationEnd(text, start);
    const declaration = text.slice(start, end);
    const colon = declaration.indexOf(":");
    const name = (colon < 0 ? "" : declaration.slice(0, colon)).trim().toLowerCase();
    if (isTransform(name)) style.transforms[name] = declaration.slice(colon + 1).trim();
    else if (declaration.trim()) style.rest.push(declaration.trim());
    if (end >= text.length) return style;
    start = end + 1;
  }
}

/** The characters `String.prototype.trim` and `\s` strip. */
const isSpace = (c: number): boolean =>
  (c >= 9 && c <= 13) ||
  c === 32 ||
  c === 0xa0 ||
  c === 0x1680 ||
  (c >= 0x2000 && c <= 0x200a) ||
  c === 0x2028 ||
  c === 0x2029 ||
  c === 0x202f ||
  c === 0x205f ||
  c === 0x3000 ||
  c === 0xfeff;

/** `text[start, end)` equals `word` (lowercase ASCII), ignoring ASCII case. */
function spanIs(text: string, start: number, end: number, word: string): boolean {
  if (end - start !== word.length) return false;
  for (let i = 0; i < word.length; i += 1) {
    const c = text.charCodeAt(start + i);
    if ((c >= 65 && c <= 90 ? c + 32 : c) !== word.charCodeAt(i)) return false;
  }
  return true;
}

/** Whether `text[start, end)` holds a `var(` (in any case) or a comment. */
function hasVarOrComment(text: string, start: number, end: number): boolean {
  const comment = text.indexOf("/*", start);
  if (comment >= 0 && comment + 2 <= end) return true;
  for (let paren = text.indexOf("(", start + 3); paren >= 0 && paren < end;) {
    if (spanIs(text, paren - 3, paren, "var")) return true;
    paren = text.indexOf("(", paren + 1);
  }
  return false;
}

const KEYWORDS = ["none", "initial", "inherit", "unset", "revert", "revert-layer"] as const;

/**
 * A transform value (`text[start, end)`) that makes a stacking context whatever it computes to.
 * A keyword, `var()` or a comment might compute to `none`, so those don't count.
 */
function surelyTransformed(text: string, start: number, end: number): boolean {
  while (start < end && isSpace(text.charCodeAt(start))) start += 1;
  while (end > start && isSpace(text.charCodeAt(end - 1))) end -= 1;
  // A trailing `!important` is not part of the value.
  if (end - start >= 9 && spanIs(text, end - 9, end, "important")) {
    let bang = end - 9;
    while (bang > start && isSpace(text.charCodeAt(bang - 1))) bang -= 1;
    if (bang > start && text.charCodeAt(bang - 1) === 33 /* ! */) {
      end = bang - 1;
      while (end > start && isSpace(text.charCodeAt(end - 1))) end -= 1;
    }
  }
  if (start === end) return false;
  for (const keyword of KEYWORDS) if (spanIs(text, start, end, keyword)) return false;
  return !hasVarOrComment(text, start, end);
}

/** Which transform the declaration `text[start, end)` sets (its index in TRANSFORMS), or -1. */
function transformOf(text: string, start: number, end: number): number {
  let colon = text.indexOf(":", start);
  if (colon < 0 || colon >= end) return -1;
  while (start < colon && isSpace(text.charCodeAt(start))) start += 1;
  while (colon > start && isSpace(text.charCodeAt(colon - 1))) colon -= 1;
  for (let k = 0; k < TRANSFORMS.length; k += 1)
    if (spanIs(text, start, colon, TRANSFORMS[k]!)) return k;
  return -1;
}

/** Whether `a[aStart, aEnd)` and `b[bStart, bEnd)`, trimmed, are the same text. */
function sameTrimmed(
  a: string,
  aStart: number,
  aEnd: number,
  b: string,
  bStart: number,
  bEnd: number,
): boolean {
  while (aStart < aEnd && isSpace(a.charCodeAt(aStart))) aStart += 1;
  while (aEnd > aStart && isSpace(a.charCodeAt(aEnd - 1))) aEnd -= 1;
  while (bStart < bEnd && isSpace(b.charCodeAt(bStart))) bStart += 1;
  while (bEnd > bStart && isSpace(b.charCodeAt(bEnd - 1))) bEnd -= 1;
  if (aEnd - aStart !== bEnd - bStart) return false;
  for (let i = 0; aStart + i < aEnd; i += 1)
    if (a.charCodeAt(aStart + i) !== b.charCodeAt(bStart + i)) return false;
  return true;
}

/**
 * `transformOnlyChange` without parsing or allocating, for the common case: the two texts differ
 * inside one declaration, as when script writes a transform every frame. Undefined when it can't
 * tell (the change spans declarations, renames one, or sets a transform that is set twice).
 */
function changeInOneDeclaration(before: string, after: string): boolean | undefined {
  const shorter = Math.min(before.length, after.length);
  let prefix = 0;
  while (prefix < shorter && before.charCodeAt(prefix) === after.charCodeAt(prefix)) prefix += 1;
  let suffix = 0;
  while (
    suffix < shorter - prefix &&
    before.charCodeAt(before.length - 1 - suffix) === after.charCodeAt(after.length - 1 - suffix)
  )
    suffix += 1;
  // The declaration the change starts in, and which transforms are set more than once.
  let start = -1;
  let end = -1;
  let seen = 0;
  let repeated = 0;
  let name = -1;
  for (let at = 0; ;) {
    const stop = declarationEnd(before, at);
    const k = transformOf(before, at, stop);
    if (k >= 0) {
      if (seen & (1 << k)) repeated |= 1 << k;
      seen |= 1 << k;
    }
    if (start < 0 && stop >= prefix) {
      start = at;
      end = stop;
      name = k;
    }
    if (stop >= before.length) break;
    at = stop + 1;
  }
  // The change must end inside that declaration in both texts, which then end at the same `;` of
  // the shared suffix: every other declaration is the same text in both.
  const tail = before.length - suffix;
  if (end < tail) return undefined;
  const afterEnd = declarationEnd(after, start);
  if (afterEnd - (after.length - suffix) !== end - tail) return undefined;
  const afterName = transformOf(after, start, afterEnd);
  if (name < 0 && afterName < 0) return sameTrimmed(before, start, end, after, start, afterEnd);
  if (name !== afterName || repeated & (1 << name)) return undefined;
  const from = before.indexOf(":", start) + 1;
  const to = after.indexOf(":", start) + 1;
  return (
    sameTrimmed(before, from, end, after, to, afterEnd) ||
    (surelyTransformed(before, from, end) && surelyTransformed(after, to, afterEnd))
  );
}

/**
 * Whether an inline `style` changed from `before` to `after` in transform values alone
 * (`transform`, `translate`, `rotate`, `scale`), with every changed one set before and after,
 * so the element was and still is a stacking context and nothing else about it changed: its
 * painting order, its box, its overflow and its own paint are as they were. Script moving glass
 * (a wrapper's transform written every frame) changes nothing else.
 */
export function transformOnlyChange(before: string | null, after: string | null): boolean {
  if (before === after) return true;
  if (before !== null && after !== null) {
    const verdict = changeInOneDeclaration(before, after);
    if (verdict !== undefined) return verdict;
  }
  const a = parseInline(before ?? "");
  const b = parseInline(after ?? "");
  if (a.rest.length !== b.rest.length) return false;
  for (let i = 0; i < a.rest.length; i += 1) if (a.rest[i] !== b.rest[i]) return false;
  for (const name of TRANSFORMS) {
    const from = a.transforms[name];
    const to = b.transforms[name];
    if (
      from !== to &&
      !(
        from !== undefined &&
        to !== undefined &&
        surelyTransformed(from, 0, from.length) &&
        surelyTransformed(to, 0, to.length)
      )
    )
      return false;
  }
  return true;
}
