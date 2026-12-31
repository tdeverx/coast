import postcss from 'postcss';
import { parse } from 'svelte/compiler';

/**
 * Numbers that would otherwise hide: a size that is a token times something, a plain number a piece gives itself, and every
 * wait, distance and share in a script. Each comes from `tokens/`, or says in place why it is worked out by hand: a comment
 * with `by hand:` and the reason, on the same line or right above it.
 */
export type Loose = { line: number; what: string; why?: string };

/** Pictures and calendars. Every number in them is a part of what they draw or count, and none is a wait or a size of the kit. The drawings of a `Graph`, all of `graphs/`, are the same. */
export const drawn: Record<string, string> = {
  'effects/weather.ts': 'how rain and snow fall', 'effects/weather-card.ts': 'the shader that draws them', 'effects/marks.ts': 'their shapes', 'effects/settled.ts': 'what lies on an edge', 'effects/Weather.svelte': 'where they are drawn',
  'effects/sky.ts': 'the shader of the sky', 'effects/Sky.svelte': 'where it is drawn', 'effects/shimmer.ts': 'the points of its band',
  'effects/rise.ts': 'how a reaction floats up', 'effects/Rise.svelte': 'where it is drawn',
  'materials/content-blur.ts': 'the points of the blur’s curve', 'materials/materials.ts': 'the points of the glass’s curve',
  'elements/centre.ts': 'measured from the icons, and checked', 'elements/dates.ts': 'days, hours and minutes', 'studio/pattern.ts': 'what stands behind a piece while it is shown',
};
const outside = (file: string) => /(^|\/)(tools|check|tokens|reference)\/|\.test\.ts$/.test(file);

/** Nothing, one, two sides, the middle, a percent, and a second in ms. */
const plain = new Set([0, 1, 2, 0.5, 100, 1000]);
/** An hour, a minute, a day. */
const clock = new Set([60, 3600, 86400, 86400000]);
const reason = /by hand:\s*([^\n]*?)\s*(\*\/|-->|$)/;

/** The reason for a line: on it, or in the comment that ends right above it. */
function why(lines: string[], line: number): string | undefined {
  const here = lines[line - 1]?.match(reason)?.[1];
  if (here) return here;
  const above = lines[line - 2]?.trim() ?? '';
  return /^(\/\/|\/\*|<!--|\*)/.test(above) ? above.match(reason)?.[1] || undefined : undefined;
}

const number = /(?<![\w.#-])\d*\.?\d+(?![\w.%])/.source;
/** Everything in a value that stands in the same brackets as `at`, with what is nested in it left out. */
function around(value: string, at: number): string {
  let start = at, end = at;
  for (let depth = 0; start > 0; start--) { const one = value[start - 1]!; if (one === ')') depth++; else if (one === '(' && !depth--) break; else if (one === ',' && !depth) break; }
  for (let depth = 0; end < value.length; end++) { const one = value[end]!; if (one === '(') depth++; else if (one === ')' && !depth--) break; else if (one === ',' && !depth) break; }
  let inside = value.slice(start, end);
  while (/\([^()]*\)/.test(inside)) inside = inside.replace(/\([^()]*\)/g, '');
  return inside;
}
/** A size token times or through a number that is not a sum of what stands there. Two of something and half of something may be a part of a sum, never a size. */
export function scaled(value: string): string[] {
  const found: string[] = [];
  for (const match of value.matchAll(new RegExp(`${number}\\s*[*/]|[*/]\\s*-?${number}`, 'g'))) {
    const much = Number(match[0].match(/\d*\.?\d+/)![0]);
    if (much === 0 || much === 1) continue;
    // A switch: so steep that it is all of it or nothing.
    if (much === 1000 && /clamp\(0px,/.test(value)) continue;
    const beside = around(value, match.index);
    // Half of something is its middle, and one side of what is left. Half of a panel is a width of its own.
    const over = value.slice(0, match.index).match(/var\(--(size-panel|width-[\w-]+)\)\s*$/)?.[1];
    if (much === 2 && match[0].startsWith('/') && (!over || (over !== 'size-panel' && /\s[+-]\s/.test(around(value, match.index))))) continue;
    // Two sides of what the rest of the sum goes round, but not two of something alone.
    const size = /var\(--(size|space|width|height|reach|radius)\b/, times = match[0].endsWith('*') ? value.slice(match.index + match[0].length).match(/^\s*var\([^)]*/)?.[0] : value.slice(0, match.index).match(/var\([^)]*\)\s*$/)?.[0];
    if (much === 2 && !match[0].startsWith('/') && (/\s[+-]\s/.test(around(value, match.index)) || !size.test(times ?? ''))) continue;
    found.push(match[0].trim());
  }
  return found;
}

export function looseStyles(css: string, offset = 0): Loose[] {
  const found: Loose[] = [], lines = css.split('\n');
  postcss.parse(css).walkDecls((decl) => {
    const line = decl.source!.start!.line, add = (what: string) => found.push({ line: line + offset, what: `${what} in ${decl.prop}`, why: why(lines, line) });
    if (/^(grid-(area|row|column)|order|flex-(grow|shrink))$/.test(decl.prop)) return;
    for (const one of scaled(decl.value)) add(one);
    if (decl.prop.startsWith('--') && new RegExp(`^${number}$`).test(decl.value.trim()) && Number(decl.value) > 1) add(decl.value.trim());
  });
  return found;
}

type Node = { type: string; start: number; end: number } & Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';
const callee = (node?: Node) => { const called = node?.type === 'CallExpression' ? (node.callee as Node) : undefined; return ((called?.property as Node | undefined)?.name ?? called?.name) as string | undefined; };

/** Every number in the code of a piece that is not plain. */
export function looseNumbers(text: string, svelte: boolean): Loose[] {
  const code = svelte ? text : `<script lang="ts">${text}\n</script>`, lines = text.split('\n'), found: Loose[] = [], shift = svelte ? 0 : '<script lang="ts">'.length;
  const look = (value: unknown, parents: Node[]): void => {
    if (Array.isArray(value)) return value.forEach((part) => look(part, parents));
    if (!isNode(value)) return;
    if (value.type === 'Literal' && typeof value.value === 'number') {
      const above = parents.at(-1), parent = above?.type === 'UnaryExpression' ? parents.at(-2) : above, much = value.value;
      if (plain.has(much) || clock.has(much)) return;
      // How many decimals, how many letters, one of a list, and a type.
      if (/^(toFixed|slice|padStart|at)$/.test(callee(parent) ?? '') || parents.some(({ type }) => /^TS\w*(Type|Literal\w*)$/.test(type))) return;
      if (parent?.type === 'MemberExpression' && parent.property === value) return;
      // Less than anyone can see, on the way to where something goes.
      if (much <= 0.05 && parent?.type === 'BinaryExpression' && /[<>]/.test(parent.operator as string)) return;
      const line = code.slice(shift, value.start).split('\n').length;
      found.push({ line, what: String(much), why: why(lines, line) });
      return;
    }
    // What is drawn in the markup, like the box of an icon, is written as words. Only what is worked out is looked at.
    for (const [name, part] of Object.entries(value)) if (!/^(css|loc|comments|leadingComments|trailingComments|metadata|parent)$/.test(name) && typeof part === 'object') look(part, [...parents, value]);
  };
  look(parse(code, { modern: true }), []);
  return found.sort((a, b) => a.line - b.line);
}

/** Every wait in the code of a page that is a number of its own, also when it has a name. A page has other numbers, like how many of something and how often a server is asked, and those are its own business. */
export function looseWaits(text: string, svelte: boolean): Loose[] {
  const code = svelte ? text : `<script lang="ts">${text}\n</script>`, lines = text.split('\n'), found: Loose[] = [], shift = svelte ? 0 : '<script lang="ts">'.length;
  const named = new Map<string, Node>(), used: Node[] = [];
  const look = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(look);
    if (!isNode(value)) return;
    if (value.type === 'VariableDeclarator' && isNode(value.init) && value.init.type === 'Literal') named.set((value.id as Node).name as string, value.init);
    if (callee(value) === 'setTimeout') { const wait = (value.arguments as Node[])[1]; if (wait) used.push(wait); }
    for (const [name, part] of Object.entries(value)) if (!/^(css|loc|comments|leadingComments|trailingComments|metadata|parent)$/.test(name) && typeof part === 'object') look(part);
  };
  look(parse(code, { modern: true }));
  for (const wait of used) {
    const one = wait.type === 'Identifier' ? named.get(wait.name as string) : wait;
    if (one?.type !== 'Literal' || typeof one.value !== 'number' || !one.value) continue;
    const line = code.slice(shift, one.start).split('\n').length;
    found.push({ line, what: String(one.value), why: why(lines, line) });
  }
  return found;
}

export function loose(file: string, text: string): Loose[] {
  if (outside(file) || file in drawn || file.startsWith('graphs/')) return [];
  if (file.endsWith('.css')) return looseStyles(text);
  if (!/\.(svelte|ts)$/.test(file)) return [];
  const styles = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap((match) => looseStyles(match[1]!, text.slice(0, match.index + match[0].indexOf('>') + 1).split('\n').length - 1));
  return [...looseNumbers(text, file.endsWith('.svelte')), ...styles];
}
