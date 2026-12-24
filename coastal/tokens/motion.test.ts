import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { motions, spring } from './motion';

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');
test.each(Object.entries(motions))('%s is the same in CSS', (name, feel) => {
  expect(css).toContain(`--motion-${name}: ${spring(feel).css};`);
  expect(css).toContain(`--motion-${name}: 0s;`);
});
