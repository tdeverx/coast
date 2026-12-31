import { expect, test } from 'bun:test';
import { pressed, type Keys } from './keyboard';

/** What has the keyboard, by what `closest` would find round it. */
class At { constructor(readonly inside: string[] = []) {} closest(those: string) { return those.split(', ').some((one) => this.inside.includes(one)) ? this : null; } }
globalThis.Element ??= At as unknown as typeof Element;
const on = (...inside: string[]) => Object.setPrototypeOf(Object.assign(Object.create(null), { inside, closest: At.prototype.closest }), globalThis.Element.prototype);
function press(key: string, more: Partial<KeyboardEvent> & { inside?: string[] } = {}) {
  const did: string[] = [], note = (what: string) => () => { did.push(what); };
  const keys: Keys = { ' ': note('play'), k: note('play'), ArrowLeft: note('back'), m: note('mute'), p: undefined };
  const { inside = [], ...rest } = more, event = { key, target: on(...inside), defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...rest } as unknown as KeyboardEvent;
  return { was: pressed(event, keys), did, kept: event.defaultPrevented };
}

test('a key does what it is for, large or small', () => {
  expect(press('k')).toEqual({ was: true, did: ['play'], kept: true });
  expect(press('M').did).toEqual(['mute']);
  expect(press(' ').did).toEqual(['play']);
});
test('what is not there does nothing, and the page has it', () => {
  for (const key of ['p', 'x']) expect(press(key)).toEqual({ was: false, did: [], kept: false });
});
test('nothing while someone types, or with a key of the browser', () => {
  expect(press('k', { inside: ['input'] }).was).toBe(false);
  expect(press('m', { inside: ['[contenteditable]'] }).was).toBe(false);
  expect(press('k', { metaKey: true }).was).toBe(false);
  expect(press('k', { defaultPrevented: true }).did).toEqual([]);
});
test('what has the keyboard comes first', () => {
  expect(press(' ', { inside: ['button'] }).was).toBe(false);
  expect(press('k', { inside: ['button'] }).did).toEqual(['play']);
  expect(press('ArrowLeft', { inside: ['[role=slider]'] }).was).toBe(false);
  expect(press('ArrowLeft', { inside: ['[data-arrows]'] }).was).toBe(false);
  expect(press('ArrowLeft', { inside: ['a'] }).did).toEqual(['back']);
});
test('held down, only the arrows go on', () => {
  expect(press('k', { repeat: true })).toEqual({ was: true, did: [], kept: true });
  expect(press('ArrowLeft', { repeat: true }).did).toEqual(['back']);
});
