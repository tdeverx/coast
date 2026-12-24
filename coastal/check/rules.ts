import postcss from 'postcss';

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
  'opacity': /^(0|1|var\(--opacity-[\w-]+\))$/,
  'transition': /^(none|(?:(?:color|background) var\(--motion\)(?:,\s*)?)+)$/,
  'border-radius': /^(0|inherit|var\(--(radius|radius-round|corner|outer-corner)(, var\(--radius\))?\))$/,
  'aspect-ratio': /^var\(--shape-[\w-]+\)$/,
  'gap': /^var\(--space-[\w-]+\)$/,
};
const never = /^(z-index|font-(size|weight|family|style)|line-height|filter|backdrop-filter|box-shadow|text-shadow|animation.*|text-transform)$/;

/** The shimmer is hidden from the glass, so nothing has to chase it, and the browser may run it on its own. Only on its tokens. */
const unseen: Record<string, RegExp> = {
  'animation': /^[\w-]+ var\(--motion-shimmer\) linear infinite$/,
  'transition': /^opacity var\(--motion\)$/,
  'opacity': /^calc\(100% - var\(--opacity-shimmer\)\)$/,
};

const lineOf = (text: string, at: number) => text.slice(0, at).split('\n').length;

export function checkStyles(css: string, tokens: Set<string>, file = 'x', offset = 0): Problem[] {
  const problems: Problem[] = [];
  const add = (line: number, text: string): void => { problems.push({ file, line: line + offset, text }); };
  const root = postcss.parse(css);
  root.walkAtRules('media', (rule) => {
    if (/width|height/.test(rule.params)) add(rule.source!.start!.line, `screen sizes belong in the token file: @media ${rule.params}`);
  });
  root.walkDecls((decl): void => {
    const line = decl.source!.start!.line, { prop, value } = decl;
    // A piece may work out a name for itself, from tokens. It still may not hold a raw value.
    if (file.endsWith('materials/Shimmer.svelte') && unseen[prop]?.test(value)) return;
    if (never.test(prop) && value !== 'none') return add(line, `${prop} is not for a piece to set`);
    if (tokenOnly[prop] && !tokenOnly[prop].test(value)) return add(line, `${prop} has to come from the system: ${value}`);
    for (const [found] of value.matchAll(px)) if (!plain.has(found)) add(line, `raw value ${found} in ${prop}`);
    if (colour.test(value)) add(line, `raw colour in ${prop}: ${value}`);
    for (const [, name] of value.matchAll(/var\(--([\w-]+)/g)) if (!tokens.has(name)) add(line, `--${name} is not in the system`);
  });
  return problems;
}

export function checkFile(file: string, text: string, where: Where, tokens: Set<string>): Problem[] {
  const problems: Problem[] = [];
  const add = (at: number, message: string) => problems.push({ file, line: lineOf(text, at), text: message });
  const markup = text.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, (part) => part.replace(/[^\n]/g, ' '));

  if (where === 'page') {
    const style = text.search(/<style[\s>]/);
    if (style >= 0) add(style, 'a page has no styling of its own, use or extend a piece');
    if (file.endsWith('.css')) add(0, 'a page has no styling of its own, use or extend a piece');
    for (const match of markup.matchAll(/\s(class|style)(=|:[\w-]+)/g)) add(match.index, `a page only arranges pieces, it never sets ${match[1]}`);
    if (file.endsWith('.svelte')) for (const match of markup.matchAll(/<([a-z][\w-]*)[\s>/]/g)) {
      if (!['script', 'svelte'].includes(match[1])) add(match.index, `<${match[1]}> has no piece behind it`);
    }
  } else {
    for (const match of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      const local = new Set([...match[1].matchAll(/--([\w-]+)\s*:/g)].map(([, name]) => name));
      problems.push(...checkStyles(match[1], new Set([...tokens, ...shared, ...(file.endsWith('materials/Shimmer.svelte') ? given : []), ...local]), file, lineOf(text, match.index) - 1));
    }
    for (const match of markup.matchAll(/\sstyle(=|:([\w-]+))/g)) {
      if (match[2] === 'z-index' && file.endsWith('layout/Frame.svelte')) continue;
      // Only the browser knows how wide a piece in another layer is.
      if (match[2] === 'width' && file.endsWith('layout/Bar.svelte')) continue;
      // The curve is one formula, in tokens/materials.ts, and CSS cannot work it out.
      if (match[2] === 'background' && file.endsWith('materials/Shade.svelte')) continue;
      // The band is drawn on that same curve, and its colour can come out of a picture.
      if (/^(mask-image|--tint)$/.test(match[2]) && file.endsWith('materials/Shimmer.svelte')) continue;
      add(match.index, 'no inline styles, use a token in the style block');
    }
    for (const match of text.matchAll(/(?:from|import)\s*\(?['"]([^'"]+)['"]/g)) {
      const from = match[1];
      if (file.endsWith('.test.ts') && from === 'bun:test') continue;
      if (!from.startsWith('.') && from !== 'svelte' && !from.startsWith('svelte/')) add(match.index, `the kit stands on its own, it cannot import ${from}`);
      if (from.startsWith('../../')) add(match.index, `the kit stands on its own, it cannot reach ${from}`);
    }
  }
  // Anything else that runs on its own is something the glass has to chase.
  if (where === 'page' || !/^tools\/|materials\/linked\.svelte\.ts$/.test(file)) for (const match of markup.matchAll(/\brequestAnimationFrame\b|\.animate\(|['"]svelte\/(?:transition|animate|motion)['"]|\s(?:transition|in|out|animate):\w+|\.style\.transition\b/g)) add(match.index, `${match[0].trim()} moves on its own, use materials/linked.svelte.ts so it stays with the glass`);
  // One place turns a finish into settings, so a change there reaches every surface.
  if (!/materials\/materials(\.test)?\.ts$|tokens\/materials\.ts$/.test(file)) for (const match of markup.matchAll(/\boptics\b/g)) add(match.index, 'the glass is set in tokens/materials.ts, pick a finish by name');
  if (!text.startsWith('/*')) for (const match of markup.matchAll(/#[\da-f]{6}\b|\brgba?\(/gi)) add(match.index, `raw colour ${match[0]}`);
  return problems;
}

/** Names a surface hands to what stands inside it, so nesting works itself out. */
const shared = ['outer-corner', 'outer-height'];
/** The colour the shimmer was given. */
const given = ['tint'];

export const tokenNames = (css: string) => [...new Set([...css.matchAll(/^\s*--([\w-]+)\s*:|[{;]\s*--([\w-]+)\s*:/gm)].map((match) => match[1] ?? match[2]))];
