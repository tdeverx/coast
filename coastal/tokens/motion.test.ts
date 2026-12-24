import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { motions, spring } from './motion';

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');
const used = Object.entries(motions).filter(([name]) => css.includes(`--motion-${name}:`));
test('push is in use', () => { expect(used.map(([name]) => name)).toContain('push'); });
test.each(used)('%s is the same in CSS', (name, feel) => {
  expect(css).toContain(`--motion-${name}: ${spring(feel).css};`);
  expect(css).toContain(`--motion-${name}: 0s;`);
});
