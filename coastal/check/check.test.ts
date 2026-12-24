import { expect, test } from 'bun:test';
import { checkFile, checkStyles } from './rules';

const tokens = new Set(['space-gap', 'radius', 'ink', 'motion', 'opacity-hover', 'text-body']);
const styles = (css: string) => checkStyles(css, tokens).length;
const file = (text: string, where: 'kit' | 'page', name = 'x.svelte') => checkFile(name, text, where, tokens).length;

test('tokens pass', () => {
  expect(styles('a { gap: var(--space-gap); color: var(--ink); border-radius: var(--radius); font: var(--text-body); opacity: 0; width: 100%; transition: opacity var(--motion); }')).toBe(0);
});
test.each([
  'a { padding: 12px }', 'a { gap: 1rem }', 'a { color: #fff }', 'a { color: white }', 'a { background: rgb(0 0 0 / .5) }',
  'a { opacity: .2 }', 'a { z-index: 3 }', 'a { font-size: var(--ink) }', 'a { font: 700 14px Inter }', 'a { border-radius: 50% }',
  'a { transition: opacity 200ms }', 'a { color: var(--made-up) }', '@media (max-width: 640px) { a { width: 100% } }', 'a { height: calc(100% - 3px) }',
  'a { box-shadow: var(--ink) }', 'a { width: 40% }',
])('%s fails', (css) => { expect(styles(css)).toBe(1); });

test('a page cannot carry styling', () => {
  expect(file('<Surface><Text>Fine</Text></Surface>', 'page')).toBe(0);
  expect(file('<Surface class="big" />', 'page')).toBe(1);
  expect(file('<Surface style="padding: 0" />', 'page')).toBe(1);
  expect(file('<div></div>', 'page')).toBe(1);
  expect(file('<Surface /><style>a { width: 100% }</style>', 'page')).toBe(1);
  expect(file('a { width: 100% }', 'page', 'x.css')).toBe(1);
});
test('the kit never imports the app', () => {
  expect(file("<script>import a from '#lib/a';</script>", 'kit')).toBe(1);
  expect(file("<script>import a from '../../src/a';</script>", 'kit')).toBe(1);
  expect(file("<script>import a from '../tokens/layers';</script>", 'kit')).toBe(0);
});
test('only the frame stacks', () => {
  expect(file('<div style:z-index={1}></div>', 'kit', 'elements/x.svelte')).toBe(1);
  expect(file('<div style:z-index={1}></div>', 'kit', 'layout/Frame.svelte')).toBe(0);
});
