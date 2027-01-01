import postcss from 'postcss';
import { parse } from 'svelte/compiler';

export type Problem = { file: string; line: number; text: string };
type Where = 'kit' | 'page';

const px = /(?<![\w#-])-?\d*\.?\d+(px|r?em|ch|ex|vw|svw|dvw|vh|svh|dvh|vmin|vmax|cqw|cqh|ms|s|deg|fr|pt|%)(?![\w-])/g;
/** Not design choices: all of it, none of it, and one share of a grid. */
const plain = new Set(['0px', '0%', '100%', '-100%', '1fr', '100vw', '100svh', '100cqw', '-100cqw', '100cqh']);
const colour = /#[\da-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![\w-])(white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|silver|gold|navy|teal)(?![\w-])/i;
/** These only ever take a token, or one of the words. */
const tokenOnly: Record<string, RegExp> = {
  'font': /^(var\(--text-[\w-]+\)|inherit)$/,
  'letter-spacing': /^var\(--tracking-[\w-]+\)$/,
  'opacity': /^(0|1)$/,
  'transition': /^(none|(?:(?:color|background) var\(--motion\)(?:,\s*)?)+)$/,
  'border-radius': /^(0|inherit|var\(--(radius-round|corner)\))$/,
  'corner-shape': /^inherit$/,
  'aspect-ratio': /^var\(--shape-[\w-]+\)$/,
  'gap': /^var\(--space-[\w-]+\)$/,
};
const never = /^(z-index|font-(size|weight|family|style)|line-height|filter|backdrop-filter|box-shadow|text-shadow|animation.*|text-transform)$/;

/** The space at the start and end of a line comes from `Surface` and tokens/ends.css. These few have no line in them, or stand on the edge of the screen. */
const ownSides = /^elements\/(Surface|Segmented|Faces|Switcher)\.svelte$/;
/** The sides of a padding or margin, out of its one to four parts. */
const sides = (value: string) => { const parts = postcss.list.space(value); return [parts[1] ?? parts[0], parts[3] ?? parts[1] ?? parts[0]]; };

/** The shimmer is hidden from the glass, so nothing has to chase it, and the browser may run it on its own. Only on its tokens. */
const unseen: Record<string, RegExp> = {
  'animation': /^[\w-]+ var\(--motion-shimmer\) (linear|steps\(60\)) infinite$/,
  'transition': /^opacity var\(--motion\)$/,
};

const lineOf = (text: string, at: number) => text.slice(0, at).split('\n').length;

export function checkStyles(css: string, tokens: Set<string>, file = 'x', offset = 0): Problem[] {
  const problems: Problem[] = [];
  const add = (line: number, text: string): void => { problems.push({ file, line: line + offset, text }); };
  const root = postcss.parse(css);
  root.walkAtRules('media', (rule) => {
    if (/width|height/.test(rule.params)) add(rule.source!.start!.line, `screen sizes belong in the token file: @media ${rule.params}`);
  });
  // What is as long as what it says stops at a circle. `Surface` sees to that, and so does the little that is round by itself.
  root.walkRules((rule) => {
    const said = (prop: RegExp) => rule.nodes.find((one): one is postcss.Declaration => one.type === 'decl' && prop.test(one.prop))?.value;
    const padding = said(/^padding(-inline)?$/), long = said(/^(height|min-height|white-space)$/) !== undefined;
    if (/^var\(--radius-round\)$/.test(said(/^border-radius$/) ?? '') && padding && long && /^(undefined|\w+-content)$/.test(String(said(/^width$/))) && sides(padding).some((side) => side !== '0') && /^(0|undefined)$/.test(String(said(/^min-width$/))))
      add(rule.source!.start!.line, `${rule.selector} is round and as long as what it says, so its min-width is its height`);
  });
  // What several pieces draw in the same way is written once, in tokens/parts.css.
  root.walkRules((rule) => {
    const says = (prop: string, value: RegExp) => rule.nodes.some((one) => one.type === 'decl' && one.prop === prop && value.test(one.value)), line = rule.source!.start!.line;
    if (/data-(tone|tinted|danger)/.test(rule.selector) && /var\(--(success|warning|info|danger)\)/.test(rule.toString())) add(line, `${rule.selector} picks the colour of a tone by hand, use var(--tone)`);
    if (says('position', /^absolute$/) && says('inset', /^0$/) && says('border', /^0$/) && says('cursor', /^pointer$/)) add(line, `${rule.selector} is what a whole piece is pressed by, put data-hit on it`);
    if (!file.startsWith('tokens/') && says('background', /repeating-radial-gradient/)) add(line, `${rule.selector} draws the grooves of a record, put data-grooves on it`);
    if (!/^tokens\/|elements\/Field\.svelte$/.test(file) && says('field-sizing', /^content$/)) add(line, `${rule.selector} is a line that grows with what is written, put data-line on it`);
  });
  root.walkDecls((decl): void => {
    const line = decl.source!.start!.line, { prop, value } = decl;
    // A piece may work out a name for itself, from tokens. It still may not hold a raw value.
    if (file.endsWith('effects/Shimmer.svelte') && unseen[prop]?.test(value)) return;
    if (/^elements\//.test(file) && !ownSides.test(file) && /^padding(-inline.*|-left|-right)?$/.test(prop) && (prop === 'padding' ? sides(value) : [value]).some((side) => side !== '0'))
      return add(line, `${prop} at the sides is worked out in tokens/ends.css, stand it in a Surface and put data-ends on the line: ${value}`);
    // A picture behind everything, not ink.
    if (file.endsWith('layout/Edge.svelte') && prop === 'opacity' && /^var\(--(opacity-shade|here)\)$/.test(value)) return;
    // How much ink there is comes from one place. Three pieces have words the glass, the browser or nothing at all draws for them.
    if (/^(color|fill|stroke)$/.test(prop) && value !== 'transparent' && /transparent|--muted|--opacity/.test(value) && !/elements\/(Segmented|Field)\.svelte$|tools\/FrameRate\.svelte$/.test(file)) return add(line, `${prop} lets the ink through by itself, use data-ink or a quiet Text: ${value}`);
    // The accent is for the ring round what the keyboard is on, and the shimmer's share for the shimmer.
    if (/var\(--accent\)/.test(value)) return add(line, `${prop} takes the accent, which is only for the focus ring: ${value}`);
    if (/var\(--opacity-shimmer\)/.test(value) && !file.endsWith('effects/Shimmer.svelte')) return add(line, `${prop} takes the light of the shimmer, which is only for the shimmer: ${value}`);
    // A strip only shows more or less of its picture, a week shows one picture through many holes, and a blurred one goes on past its box.
    if (prop === 'object-fit' && value === 'cover' && !/(elements\/(Strip|Weeks)|materials\/Blurred)\.svelte$/.test(file)) return add(line, 'a picture that fills its box has data-cover');
    if (!file.endsWith('layout/Chat.svelte') && /\b(16 ?\/ ?9|9 ?\/ ?16|2 ?\/ ?3)\b/.test(value)) return add(line, `${prop} works out a shape by hand, take var(--shape-wide) or var(--shape-poster): ${value}`);
    if (/var\(--size-control\) - 2 \* var\(--space-nest\)/.test(value) && !file.startsWith('tokens/tokens')) return add(line, `${prop} works out a small control by hand, take var(--size-control-small): ${value}`);
    if (/100vw - 2 \* var\(--space-edge\)/.test(value) && !file.startsWith('tokens/tokens')) return add(line, `${prop} works out the page without its edges by hand, take var(--width-page): ${value}`);
    if (/var\(--aside\) \* (0?\.6|60)\b/.test(value)) return add(line, `${prop} steps back by hand, by var(--opacity-shade): ${value}`);
    // Text ends in dots in one way, and what is pointed at is tinted in one way.
    if (/^(text-overflow|(-webkit-)?line-clamp)$/.test(prop) && !file.endsWith('elements/Text.svelte')) return add(line, `${prop} is what Text does with lines`);
    if (/var\(--steps\b/.test(value) && !file.endsWith('elements/Surface.svelte')) return add(line, `${prop} counts how far something answers by hand, put data-tint on it`);
    if (prop === 'user-select' && !decl.parent!.some((one) => one.type === 'decl' && one.prop === '-webkit-user-select')) return add(line, 'Safari only knows -webkit-user-select, write both');
    // The one blur the browser draws.
    if (/^(-webkit-)?backdrop-filter$/.test(prop) && value === 'blur(var(--soft))' && file.endsWith('materials/Soft.svelte')) return;
    // And the one picture it blurs, as strong as that, and in black and white where it is of something that is not there.
    if (/^blur\(var\(--soft\)\) var\(--grey,\s*\)$/.test(value) && prop === 'filter' && file.endsWith('materials/Blurred.svelte')) return;
    // A picture that comes into focus is that same blur of the browser's, as strong as it is far.
    if (prop === 'filter' && file.endsWith('materials/Clearing.svelte')) return;
    // A mask has no colour: white stays and black goes, whichever of the two the ink is.
    if (prop === 'fill' && (value === 'white' || value === 'black') && file.endsWith('elements/Badge.svelte')) return;
    // How large subtitles are, their font and what they stand on is up to who reads them.
    if (file.endsWith('elements/Words.svelte') && /^(font-family|font-size|text-shadow)$/.test(prop)) return;
    // In a row the one that opens lies over its neighbours. That stays inside the row, and is worked out in this one place.
    if (prop === 'z-index' && value === 'calc(var(--near, 0) * 100)' && file.endsWith('layout/Section.svelte')) return;
    // The one in the hand lies over those it goes past. That stays inside the list.
    if (prop === 'z-index' && value === '1' && /elements\/(Lineup|Lane)\.svelte$/.test(file)) return;
    // Two pages in one layer, of which one lies over the other until it has made way.
    if (prop === 'z-index' && value === '1' && file.endsWith('layout/Pages.svelte')) return;
    // The next title lies over the one before until it is there. That stays inside the picture.
    if (prop === 'z-index' && value === '1' && file.endsWith('layout/Hero.svelte')) return;
    // What a `Graph` draws is there as much as it has come, and less while another part is pointed at. Both are worked out in this one place.
    if (prop === 'opacity' && value === 'calc(var(--own) * var(--strong) * (100% - var(--aside) * var(--opacity-shade)))' && file === 'elements/Graph.svelte') return;
    if (never.test(prop) && value !== 'none') return add(line, `${prop} is not for a piece to set`);
    if (tokenOnly[prop] && !tokenOnly[prop].test(value)) return add(line, `${prop} has to come from the system: ${value}`);
    for (const [found] of value.matchAll(px)) if (!plain.has(found)) add(line, `raw value ${found} in ${prop}`);
    if (colour.test(value)) add(line, `raw colour in ${prop}: ${value}`);
    for (const [, name] of value.matchAll(/var\(--([\w-]+)/g)) if (!tokens.has(name)) add(line, `--${name} is not in the system`);
  });
  return problems;
}

/** Tokens that are a solid grey. Only the ink and the canvas are solid without being a colour, everything between them is one of the two let through. */
export function greys(css: string): string[] {
  const found: string[] = [];
  postcss.parse(css).walkDecls(/^--/, ({ prop, value }) => {
    const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
    if (hex && prop !== '--ink' && prop !== '--canvas') {
      const parts = (hex.length === 3 ? [...hex].map((part) => part + part) : hex.match(/../g)!).map((part) => parseInt(part, 16));
      if (Math.max(...parts) - Math.min(...parts) < 48) found.push(prop);
    }
    if (/gr[ae]y/i.test(value) || (/color-mix\(/.test(value) && !/transparent/.test(value) && /--(ink|canvas)\b/.test(value))) found.push(prop);
  });
  return found;
}

/** How much heavier an icon's line is than the stems of the text beside it. 1 is the same. */
export function iconWeight(tokens: string, icon: string): number {
  const number = (text: string, pattern: RegExp) => Number(text.match(pattern)?.[1] ?? NaN);
  const weight = number(tokens, /--text-body:\s*(\d+)/), size = number(tokens, /--text-body:\s*\d+ ([\d.]+)px/);
  // A stem of Inter as a part of the text size, measured in fonts/InterVariable.woff2: 0.088 at 400 and 0.137 at 650, close to a straight line.
  const stem = size * (0.0879 + (weight - 400) * 0.000195);
  return (number(icon, /stroke-width:\s*([\d.]+)/) * number(tokens, /--size-icon:\s*([\d.]+)px/)) / 24 / stem;
}

type Node = { type: string; start: number; name?: string } & Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';

/** Nothing but an `<img>`, a `Shade` or a `Sky` in what a `Swap` draws: neither has anything to come into focus on. */
const onlyPicture = (swap: Node) => {
  const drawn = JSON.stringify(swap.fragment);
  return /"type":"(RegularElement"[^{}]*"name":"img|Component"[^{}]*"name":"(Shade|Sky|Wall|Blurred))"/.test(drawn) && !/"type":"(Component|RenderTag|RegularElement)"[^{}]*"name":"(?!(img|Shade|Sky|Wall|Blurred)")/.test(drawn) && !/"type":"RenderTag"/.test(drawn);
};

/** Nothing but a `Swap` or `Changing`: which of the two is a choice someone made, and each changes what it holds by itself. */
const changesItself = (branch: unknown): boolean => isNode(branch) && ((branch.nodes ?? []) as Node[]).every((node) => (node.type === 'Text' ? !String(node.data).trim() : node.type === 'IfBlock' ? changesItself(node.consequent) && !node.alternate : node.type === 'Component' && /^(Swap|Changing)$/.test(node.name!)));

/**
 * What stands in glass changes in one way: the old goes out of focus, the new comes into it, and the glass only takes
 * the next shape. `Swap` does that, and `Changing` for a few words. So in glass nothing is exchanged by hand. Gives back where it is, and what it is.
 */
export function swapsByHand(text: string): [at: number, what: string][] {
  const found: [number, string][] = [];
  const look = (value: unknown, glass: boolean): void => {
    if (Array.isArray(value)) return value.forEach((part) => look(part, glass));
    if (!isNode(value)) return;
    const node = value, attributes = (node.attributes ?? []) as Node[];
    const attribute = (name: string) => attributes.find((one) => one.type === 'Attribute' && one.name === name);
    const said = (name: string) => { const one = attribute(name); return one && text.slice(one.start, one.end as number); };
    if (node.type === 'Component' && node.name === 'Surface') glass ||= /glass|clear|=\{(?!'(fill|blur)')|^\{/.test(said('material') ?? '');
    // Only a picture has nothing to come into focus on. Everything else that fades is a second way of doing the same.
    if (node.type === 'Component' && node.name === 'Swap' && /fade/.test(said('by') ?? '') && !glass && !onlyPicture(node)) found.push([node.start, 'a fade of more than a picture']);
    if (glass && node.type === 'Component' && node.name === 'Swap') {
      if (/fade/.test(said('by') ?? '')) found.push([node.start, 'a fade']);
      return;
    }
    if (glass && node.type === 'KeyBlock') found.push([node.start, '{#key}']);
    if (glass && node.type === 'IfBlock' && node.alternate && ![node.consequent, node.alternate].every(changesItself)) found.push([node.start, '{#if} with {:else}']);
    if (glass && node.type === 'ExpressionTag' && (node.expression as Node).type === 'ConditionalExpression') found.push([node.start, 'one text or another']);
    const name = glass && node.type === 'Component' && node.name === 'Icon' && attribute('name');
    if (name && /\?.*:/s.test(text.slice(name.start, name.end as number))) found.push([name.start, 'one icon or another']);
    for (const part of [node.fragment, node.nodes, node.consequent, node.alternate, node.body, node.fallback]) look(isNode(part) || Array.isArray(part) ? part : undefined, glass);
  };
  look(parse(text, { modern: true }).fragment, false);
  return found;
}

/** What can be pressed answers in one way, `useAnswer`, and there is one count of how far. Two answer through the glass they lie in, and the way to close a side is only for a screen reader. */
const answersElsewhere: Record<string, RegExp> = { 'layout/Side.svelte': /class="close"/, 'elements/Surface.svelte': /class="under"/, 'elements/Segmented.svelte': /data-lg-segment/ };
function answersByHand(text: string): [at: number, what: string][] {
  const found: [number, string][] = [];
  for (const match of text.matchAll(/\[data-answer=/g)) found.push([match.index, 'how far something answers is counted in tokens/ink.css, use --steps']);
  for (const match of text.matchAll(/<(button|a)\s(?:\{[^{}]*(?:\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}[^{}]*)*\}|"[^"]*"|[^>{"])*>/g))
    if (!/\.watch\b/.test(match[0]) && !Object.values(answersElsewhere).some((known) => known.test(match[0]))) found.push([match.index, `<${match[1]}> does not answer a pointer, attach useAnswer().watch or use Surface`]);
  return found;
}

/** A button without glass has no background, ever: only what it says answers. So it is glass or nothing, and what is tinted under a pointer is a line in a list. */
export function filledButtons(text: string): number[] {
  const found: number[] = [];
  const look = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(look);
    if (!isNode(value)) return;
    const node = value, attributes = (node.attributes ?? []) as Node[];
    if (node.type === 'Component' && /^(Button|Surface)$/.test(node.name!)) {
      const material = attributes.find((one) => one.type === 'Attribute' && one.name === 'material');
      const presses = attributes.some((one) => one.type === 'Attribute' && /^(onclick|href|submit|menu)$/.test(one.name!));
      const filled = material ? /fill/.test(text.slice(material.start, material.end as number)) : node.name === 'Surface' && !attributes.some((one) => one.type === 'SpreadAttribute');
      if (presses && filled) found.push(node.start);
    }
    for (const part of [node.fragment, node.nodes, node.consequent, node.alternate, node.body, node.fallback]) look(part);
  };
  look(parse(text, { modern: true }).fragment);
  return found;
}

/** An icon alone stands in a circle. `Button bare` is one by itself, a Surface says so. */
export function loneIcons(text: string): number[] {
  const found: number[] = [];
  const inside = (value: unknown): string[] => {
    if (Array.isArray(value)) return value.flatMap(inside);
    if (!isNode(value)) return [];
    if (value.type === 'Text') return text.slice(value.start, value.end as number).trim() ? ['text'] : [];
    if (value.type === 'Component' && /^(Swap|Shimmer|Stack)$/.test(value.name!) || /^(Fragment|SnippetBlock|IfBlock|KeyBlock|RegularElement)$/.test(value.type)) return [value.fragment, value.nodes, value.consequent, value.alternate, value.body].flatMap(inside);
    return /^(Comment|ConstTag)$/.test(value.type) ? [] : [value.type === 'Component' ? value.name! : value.type];
  };
  const look = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(look);
    if (!isNode(value)) return;
    const node = value;
    if (node.type === 'Component' && node.name === 'Surface') {
      const shape = ((node.attributes ?? []) as Node[]).find((one) => one.type === 'Attribute' && one.name === 'shape');
      const holds = inside(node.fragment);
      if (holds.length && holds.every((one) => one === 'Icon') && (!shape || !/^shape="circle"$/.test(text.slice(shape.start, shape.end as number)))) found.push(node.start);
    }
    for (const part of [node.fragment, node.nodes, node.consequent, node.alternate, node.body, node.fallback]) look(part);
  };
  look(parse(text, { modern: true }).fragment);
  return found;
}

/** Rows of buttons with less than the gap between them. */
function buttonsTooClose(text: string): number[] {
  const found: number[] = [];
  for (const match of text.matchAll(/<Stack across gap="(?:nest|tight)">\s*(?:\{#(?:each|if)[^\n]*?\}\s*)?<Button\b/g)) found.push(match.index);
  return found;
}

/** Glass costs for as long as it exists, so a list of it is a `Lazy`. In a `Group` it flows together, which needs all of it. Gives back where one is not. */
export function glassLists(text: string): number[] {
  const found: number[] = [];
  const look = (value: unknown, listed: boolean): void => {
    if (Array.isArray(value)) return value.forEach((part) => look(part, listed));
    if (!isNode(value)) return;
    const node = value, component = node.type === 'Component' ? node.name : undefined;
    if (component === 'Group') return;
    if (component === 'Surface' && listed) {
      const material = ((node.attributes ?? []) as Node[]).find((one) => one.type === 'Attribute' && one.name === 'material');
      if (material && /glass|clear/.test(text.slice(material.start, material.end as number))) found.push(node.start);
    }
    // A fixed few cannot grow: `{#each ['a', 'b'] as …}` `{#each all.slice(0, 3) as …}` or `{#each all.slice(-3) as …}`.
    const of = node.expression as Node | undefined;
    const each = node.type === 'EachBlock' && !/^\[|\.slice\((\d+, \d+|-\d+)\)$/.test(text.slice(of!.start, of!.end as number));
    for (const part of [node.fragment, node.nodes, node.consequent, node.alternate, node.body, node.fallback]) look(part, listed || each);
  };
  look(parse(text, { modern: true }).fragment, false);
  return found;
}

/** Something out of sight that keeps a colour and leaves it to `visibility`: Safari on an iPhone paints it all the same, and what fills the screen covers the page. */
export function hiddenColours(text: string): number[] {
  return [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap((style) => [...style[1].matchAll(/\{([^{}]*)\}/g)]
    .filter(([, rule]) => /(?:^|[\s;])visibility: hidden/.test(rule) && /(?:^|[\s;])background(?:-color)?: (?!none|transparent)/.test(rule) && !/(?:^|[\s;])opacity: 0(?![.\d])/.test(rule))
    .map((match) => style.index + style[0].indexOf(style[1]) + match.index));
}

export function checkFile(file: string, text: string, where: Where, tokens: Set<string>): Problem[] {
  const problems: Problem[] = [];
  const add = (at: number, message: string) => problems.push({ file, line: lineOf(text, at), text: message });
  const markup = text.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, (part) => part.replace(/[^\n]/g, ' '));

  // `Along` puts the two side by side.
  for (const match of markup.matchAll(/<Text(?: as="\w+")? lines=\{1\}>[^<]*<\/Text>\s*(?:\{#if [^}]*\}\s*)?<Text(?: as="\w+")? role="small" quiet lines=\{1\}>/g)) if (!/(elements\/Named|layout\/Along)\.svelte$/.test(file)) add(match.index, 'a name and the line that belongs to it are a Named');

  if (where === 'page') {
    // The kit has a few doors, and what is behind them can move.
    for (const match of text.matchAll(/['"](?:\.\.\/)+coastal\/([^'"]+)['"]/g)) if (!/^(studio|tools|apart|plain|tokens\/tokens\.css(\?raw)?)$/.test(match[1]!)) add(match.index, `coastal/${match[1]} is inside the kit, take it from coastal, coastal/studio, coastal/tools, coastal/apart or coastal/plain`);
    const style = text.search(/<style[\s>]/);
    if (style >= 0) add(style, 'a page has no styling of its own, use or extend a piece');
    if (file.endsWith('.css')) add(0, 'a page has no styling of its own, use or extend a piece');
    for (const match of markup.matchAll(/\s(class|style)(=|:[\w-]+)/g)) add(match.index, `a page only arranges pieces, it never sets ${match[1]}`);
    // In a script `<string>` is a type.
    if (file.endsWith('.svelte')) for (const match of markup.replace(/<script[\s\S]*?<\/script>|<svelte:head>[\s\S]*?<\/svelte:head>/g, (part) => part.replace(/[^\n]/g, ' ')).matchAll(/<([a-z][\w-]*)[\s>/]/g)) {
      if (!['script', 'svelte', 'typeof'].includes(match[1])) add(match.index, `<${match[1]}> has no piece behind it`);
    }
  } else {
    for (const match of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      const local = new Set([...match[1].matchAll(/--([\w-]+)\s*:/g)].map(([, name]) => name));
      problems.push(...checkStyles(match[1], new Set([...tokens, ...shared, ...(file.endsWith('effects/Shimmer.svelte') ? given : []), ...local]), file, lineOf(text, match.index) - 1));
    }
    for (const match of markup.matchAll(/\sstyle(=|:([\w-]+))/g)) {
      if (match[2] === 'z-index' && file.endsWith('layout/Frame.svelte')) continue;
      // Only the browser knows how wide a piece in another layer is.
      if (match[2] === 'width' && file.endsWith('layout/Dock.svelte')) continue;
      // The curve is one formula, in tokens/materials.ts, and CSS cannot work it out.
      if (match[2] === 'background' && /(materials\/Shade|layout\/Hero|elements\/Divider)\.svelte$/.test(file)) continue;
      if (match[2] === 'mask-image' && /(materials\/Fade|layout\/Hero)\.svelte$/.test(file)) continue;
      // The blur on what is in it is that curve too, and the filter is its own.
      if (match[2] === 'filter' && file.endsWith('materials/Fade.svelte')) continue;
      // Someone picks these for their subtitles, from tokens/words.ts and tokens/tints.ts.
      if (/^(--much|--face|color)$/.test(match[2]) && file.endsWith('elements/Words.svelte')) continue;
      // The picture in a strip comes up on that same curve.
      if (match[2] === 'mask-image' && file.endsWith('layout/Edge.svelte')) continue;
      // The band is drawn on that same curve, and its colour can come out of a picture.
      if (/^(mask-image|--tint)$/.test(match[2]) && file.endsWith('effects/Shimmer.svelte')) continue;
      // The plain blur is as strong as the glass's, which is set in tokens/materials.ts, and fades on that curve.
      if (/^(--soft|mask-image)$/.test(match[2]) && file.endsWith('materials/Soft.svelte')) continue;
      if (match[2] === '--soft' && file.endsWith('materials/Blurred.svelte')) continue;
      // Only the list knows how much room it keeps for what is not there.
      if (/^--own-(before|after|whole|tall)$/.test(match[2]) && file.endsWith('layout/Lazy.svelte')) continue;
      // Every icon has its own place in a circle, from `elements/centre.ts`.
      if (/^--(across|down)$/.test(match[2]) && file.endsWith('elements/Icon.svelte')) continue;
      // Where a part of a drawing lies, how large it is and when it comes is what it says. Its look is not.
      if (/^(left|top|width|height|max-width|font-size|--(n|side|corner|strong|art))$/.test(match[2] ?? '') && file.startsWith('graphs/')) continue;
      add(match.index, 'no inline styles, use a token in the style block');
    }
    for (const match of text.matchAll(/(?:from|import)\s*\(?['"]([^'"]+)['"]/g)) {
      const from = match[1];
      if (file.endsWith('.test.ts') && from === 'bun:test') continue;
      // The one library the kit draws from, and one place that does it.
      if (from === '@hugeicons/core-free-icons' && file.endsWith('elements/Icon.svelte')) continue;
      if (!from.startsWith('.') && from !== 'svelte' && !from.startsWith('svelte/')) add(match.index, `the kit stands on its own, it cannot import ${from}`);
      if (from.startsWith('../../')) add(match.index, `the kit stands on its own, it cannot reach ${from}`);
    }
  }
  // A level of ink is worked out from the state, never picked, and only text and icons take it.
  if (file !== 'effects/Shimmer.svelte') for (const match of markup.matchAll(/\sdata-ink=(?!\{(?:ink|(?:[\w.]+ && )?inkOf\())/g)) add(match.index, 'data-ink takes inkOf(), so the same state looks the same everywhere');
  if (!/elements\/(Text|Icon|Sign)\.svelte$/.test(file)) for (const match of markup.matchAll(/\sdata-share\b/g)) add(match.index, 'only Text, Icon and Sign let their ink through');
  // Icons come from one library, through one piece.
  // The shapes of a `Graph` are numbers someone has, never a sign for something.
  if (!file.startsWith('graphs/')) for (const match of markup.matchAll(/<path\b/g)) add(match.index, 'no drawn icons, use Icon and take the picture from its library');
  // `Pages` has Svelte keep the page that leaves. It moves nothing with that.
  // Anything else that runs on its own is something the glass has to chase.
  if (where === 'page' || !/^tools\/|materials\/linked\.svelte\.ts$/.test(file)) for (const match of markup.matchAll(/\brequestAnimationFrame\b|\.animate\(|['"]svelte\/(?:transition|animate|motion)['"]|\s(?:transition|in|out|animate):\w+|\.style\.transition\b/g)) if (!(file.endsWith('layout/Pages.svelte') && match[0] === ' out:stays')) add(match.index, `${match[0].trim()} moves on its own, use materials/linked.svelte.ts so it stays with the glass`);
  // Where a phone begins is said once.
  for (const match of markup.matchAll(/\b(?:innerWidth|screen)(?:\.current)?\s*[<>]=?\s*[\d(]/g)) add(match.index, 'the size of a screen is in tokens/screen.ts, use screen.phone or screen.narrow');
  // Every watcher answers on its own, and the glass is drawn again for each.
  if (!/materials\/resized\.ts$/.test(file)) for (const match of markup.matchAll(/new ResizeObserver\b/g)) add(match.index, 'follow a size with resized() from materials/resized.ts, so the glass is drawn once for all that changed');
  // Whatever scrolls past under a pointer would answer on its way, and the glass is drawn for each.
  if (file !== 'materials/pointed.ts') for (const match of markup.matchAll(/['"]pointerenter['"]|\bonpointerenter\b|['"]mouseenter['"]|\bonmouse(?:enter|over)\b|:hover\b/g)) add(match.index, `${match[0]} answers to what only scrolls past, use pointed() from materials/pointed.ts`);
  if (file.endsWith('.svelte')) for (const [at, what] of swapsByHand(text)) add(at, /more than/.test(what) ? `${what}, use Swap as it is, or by="push" for a page` : `${what} in glass changes at once, use Swap so it comes into focus and the glass takes its shape`);
  if (file.endsWith('.svelte')) for (const [at, what] of answersByHand(text)) add(at, what);
  if (file.endsWith('.svelte')) for (const at of loneIcons(text)) add(at, 'an icon alone stands in a circle. Use a bare Button, or shape="circle"');
  if (file.endsWith('.svelte')) for (const at of filledButtons(text)) add(at, 'a button without glass never has a background. Give it material="glass", "clear" or "none", or "line" for a Surface in a list');
  if (file.endsWith('.svelte')) for (const at of hiddenColours(text)) add(at, 'Safari on an iPhone paints the background of something that is only hidden. Give it opacity: 0 as well, or no background');
  if (file.endsWith('.svelte')) for (const at of buttonsTooClose(text)) add(at, 'buttons beside each other stand --space-gap apart, so they never touch when they lift. Leave out gap');
  // Comings and goings run on one of the three approved movements, and say which.
  for (const match of markup.matchAll(/\bfade\(\(\) => /g)) if (!/^[^\n]*?, '(refocus|push|carry)'/.test(markup.slice(match.index))) add(match.index, 'a fade says which of the three movements it runs on: refocus, push or carry');
  if (file.endsWith('.svelte')) for (const at of glassLists(text)) add(at, 'a list of glass is a Lazy, so only what is on and near the screen exists');
  // How long a note stays is a token, wherever the note is written.
  for (const match of markup.matchAll(/\bstays: *[\d.]+|\bhold=\{[\d.]+\}/g)) add(match.index, `${match[0]} is a loose time, use lasts`);
  // One place turns a finish into settings, so a change there reaches every surface.
  if (!/materials\/materials(\.test)?\.ts$|tokens\/materials\.ts$/.test(file)) for (const match of markup.matchAll(/\boptics\b/g)) add(match.index, 'the glass is set in tokens/materials.ts, pick a finish by name');
  if (!text.startsWith('/*')) for (const match of markup.matchAll(/#[\da-f]{6}\b|\brgba?\(/gi)) add(match.index, `raw colour ${match[0]}`);
  return problems;
}

/** Names a surface hands to what stands inside it, so nesting works itself out, and how big a `Swap` with `fit` is on its way, so what is in it can go along. The pill of a `Chat` hands its bar how `broad` it may be. */
const shared = ['tone', 'share', 'share-quiet', 'least', 'steps', 'outer-corner', 'outer-height', 'outer-card', 'outer-rail', 'outer-gap', 'outer-room', 'outer-ink', 'outer-head', 'outer-foot', 'outer-under', 'between', 'sign', 'lead', 'corner', 'side', 'wide', 'high', 'broad'];
/** The colour the shimmer was given. */
const given = ['tint'];

/** Names a piece gives itself: one that nothing reads, and one that is a token's, which then means something else in there. */
export function idle(files: Map<string, string>, tokens: string[]): Problem[] {
  const all = [...files.values()].join('\n'), read = new Set([...all.matchAll(/(?:var\(\s*|['"`])(--[\w-]+)/g)].map((match) => match[1]!));
  return [...files].flatMap(([file, text]) => [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap((style) => [...style[1]!.matchAll(/(?<![\w(-])(--[\w-]+)\s*:/g)].flatMap((match): Problem[] => {
    const name = match[1]!, line = lineOf(text, style.index + style[0].indexOf('>') + 1 + match.index);
    // The vendored controls read theirs, and only the ink takes the colour of what is said.
    if (!/^--_?lg-/.test(name) && !read.has(name)) return [{ file, line, text: `${name} is set and nothing reads it` }];
    if (tokens.includes(name.slice(2)) && name !== '--ink' && !file.endsWith('effects/Shimmer.svelte')) return [{ file, line, text: `${name} is a token, a piece cannot give it another value` }];
    return [];
  })));
}

export const tokenNames = (css: string) => [...new Set([...css.matchAll(/^\s*--([\w-]+)\s*:|[{;]\s*--([\w-]+)\s*:/gm)].map((match) => match[1] ?? match[2]))];

/** Files that are imported by the same name when upper and lower case do not count, like `Hub.svelte` and `hub.svelte.ts`. A Mac cannot tell them apart. */
export function sameNames(files: string[]): Problem[] {
  const seen = new Map<string, string>();
  return files.flatMap((file) => {
    const name = file.replace(/\.[jt]s$/, '').toLowerCase(), other = seen.get(name);
    seen.set(name, other ?? file);
    return other ? [{ file, line: 0, text: `a Mac cannot tell it from ${other} in an import. Give one of them another name` }] : [];
  });
}
