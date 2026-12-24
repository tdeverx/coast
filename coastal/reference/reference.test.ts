import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'bun:test';
import { pieces } from '../check/pieces';
import { blocks, plain } from './markdown';
import { brings, entries, knob, tokens, values } from './read';

const option = (type: string, fallback = '') => ({ name: 'x', type, required: false, fallback, note: '' });

test('an option knows how it is set by hand', () => {
  expect(values("boolean | 'tight'")).toEqual([false, true, 'tight']);
  expect(values('Snippet')).toBeUndefined();
  expect(knob(option("'small' | 'normal'", "'normal'"))).toMatchObject({ takes: 'choice', values: ['small', 'normal'], start: 'normal' });
  expect(knob(option('boolean', '$bindable(true)'))).toMatchObject({ takes: 'switch', start: true });
  expect(knob(option('number', '$bindable(0)'))).toMatchObject({ takes: 'number', start: 0 });
  expect(knob(option('IconName')).takes).toBe('icon');
  expect(knob(option('(id: string) => void')).takes).toBe('made');
});
test('docs are read in the few shapes they have', () => {
  expect(blocks('One\ntwo\n\n```svelte\n<A />\n\n<B />\n```\n\n- a\n- b `c`\n\n| A | B |\n| --- | --- |\n| `x \\| y` | z |')).toEqual([
    { kind: 'words', text: 'One two' }, { kind: 'code', text: '<A />\n\n<B />' }, { kind: 'list', items: ['a', 'b c'] }, { kind: 'table', head: ['A', 'B'], rows: [['x | y', 'z']] },
  ]);
  expect(plain('**Bold** and [Text](Text.md)')).toBe('Bold and Text');
});
test('a token knows what it is on a phone', () => {
  const [space] = tokens(':root {\n  /* Space */\n  --edge: 24px;  /* the side */\n}\n@media (max-width: 640px) {\n  :root {\n    --edge: 16px;\n  }\n}');
  expect(space).toEqual({ title: 'Space', values: [{ name: 'edge', value: '24px', phone: '16px', note: 'the side' }] });
});
test('a piece knows what it is made of', () => {
  expect(brings("  import Icon, { type IconName } from './Icon.svelte';\n  import type { X } from './Cell.svelte';\n  import { useMotion } from '../materials/linked.svelte';\n  import Swap from '../materials/Swap.svelte';")).toEqual(['Icon', 'Swap']);
  const button = entries().find(({ name }) => name === 'Button')!;
  expect(button.made).toContain('Surface');
  expect(button.used).toContain('Cell');
});
test('everything is in it, once, under a name of its own', () => {
  const all = entries(), ids = all.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const { name } of pieces()) expect(all.some((entry) => entry.name === name && entry.knobs)).toBe(true);
  // The names claude.ai and browsers keep for themselves after a `#`.
  for (const id of ids) expect(id).toMatch(/^(?!settings$|sidebar$|customize$|upgrade$|downloads$|comment-)[a-z][a-z-]*$/);
});
test('every piece has an example', () => {
  for (const { name } of pieces()) expect({ name, there: existsSync(join(import.meta.dirname, 'examples', `${name}.svelte`)) }).toEqual({ name, there: true });
});
