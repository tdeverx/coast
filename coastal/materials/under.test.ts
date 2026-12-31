import { afterEach, expect, test } from 'bun:test';
import { under } from './under';

let change = () => {}, watched = 0;
const before = globalThis.MutationObserver;
globalThis.MutationObserver = class { constructor(say: () => void) { change = say; } observe() { watched += 1; } disconnect() { watched -= 1; } } as unknown as typeof MutationObserver;
afterEach(() => { globalThis.MutationObserver = before; });

test('hears at once and after that whether something has the whole screen over its layer', () => {
  let hidden = true;
  const layer = { hasAttribute: () => hidden }, said: boolean[] = [];
  const stop = under({ closest: () => layer } as unknown as Element, (is) => said.push(is));
  hidden = false; change();
  expect(said).toEqual([true, false]);
  stop();
  expect(watched).toBe(0);
  // Outside a `Frame` nothing lies over it.
  under({ closest: () => null } as unknown as Element, (is) => said.push(is))();
  expect(said).toHaveLength(2);
});
