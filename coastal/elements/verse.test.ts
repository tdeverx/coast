import { expect, test } from 'bun:test';
import { lineAt } from './verse';

test('knows which line it is at', () => {
  const lines = [{ at: 10, text: 'one' }, { at: 20, text: 'two' }];
  expect([0, 10, 19.9, 20, 99].map((at) => lineAt(lines, at))).toEqual([-1, 0, 0, 1, 1]);
});
