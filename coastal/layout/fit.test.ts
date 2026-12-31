import { afterAll, expect, test } from 'bun:test';
import { fit } from './fit';

const kept = { getComputedStyle: globalThis.getComputedStyle, ResizeObserver: globalThis.ResizeObserver };
afterAll(() => void Object.assign(globalThis, kept));
/** What the browser says when something changed its size. There is one watcher for the whole page, so it is made once here too. */
let tell: (changes: { target: unknown }[]) => void = () => {};
const watcher = class { constructor(answer: typeof tell) { tell = answer; } observe() {} unobserve() {} disconnect() {} };
/** by hand: a card's usual width, and the room there is for some of them */
const USUAL = 150, GAP = 16;
const styleOf = (said: Map<string, string>) => ({ setProperty: (name: string, value: string) => void said.set(name, value), removeProperty: (name: string) => void said.delete(name) });
/** As much of a row of cards as `fit` asks about: a card is as wide as its usual size, as many times as the row says. */
function rowOf(room: number) {
  const said = new Map<string, string>(), own = new Map<string, string>(), times = () => Number(/calc\(([\d.]+)/.exec(said.get('--outer-card') ?? '')?.[1] ?? 1), card = { style: styleOf(own) };
  const node = { clientWidth: room, parentElement: null, firstElementChild: card, style: styleOf(said) };
  Object.assign(globalThis, {
    getComputedStyle: (of: unknown) => (of === card ? { width: `${USUAL * (own.size ? 1 : times())}px` } : { width: `${room}px`, paddingInlineStart: '0px', paddingInlineEnd: '0px', columnGap: `${GAP}px` }),
    ResizeObserver: watcher,
  });
  return { node: node as unknown as HTMLElement, times };
}
test('cards that are fitted again come out as large as before, however wide it is', () => {
  const other: number[] = [];
  for (let room = 320; room < 1920; room++) {
    const { node, times } = rowOf(room), sizes = new Set<number>();
    for (let i = 0; i < 4; i++) { const stop = fit(true)(node); sizes.add(times()); if (typeof stop === 'function') stop(); }
    if (sizes.size > 1) other.push(room);
  }
  expect(other).toEqual([]);
});
/** The same row in a browser: every size is rounded to a part of a px, `clientWidth` to a whole one, and what does not fit goes to the next line. */
function drawn(room: number, usual: number, part: number) {
  const said = new Map<string, string>(), own = new Map<string, string>(), snap = (px: number) => Math.round(px * part) / part, card = { style: styleOf(own) };
  const times = () => Number(/calc\(([\d.]+)/.exec(said.get('--outer-card') ?? '')?.[1] ?? 1), wide = () => snap(usual * (own.size ? 1 : times()));
  const node = { clientWidth: Math.round(room), parentElement: null, firstElementChild: card, style: styleOf(said) };
  Object.assign(globalThis, {
    getComputedStyle: (of: unknown) => (of === card ? { width: `${wide()}px` } : { width: `${room}px`, paddingInlineStart: '0px', paddingInlineEnd: '0px', columnGap: `${GAP}px` }),
    ResizeObserver: watcher,
  });
  return { node: node as unknown as HTMLElement, times, left: () => { const each = wide() + GAP, many = Math.floor((room + GAP + 1e-6) / each); return room + GAP - many * each; }, wide };
}
test('they come to rest and fill the line, also where a width is no whole number', () => {
  const restless: number[] = [], empty: number[] = [];
  for (const part of [60, 64]) for (let at = 900 * part; at < 1300 * part; at += 7) {
    const room = at / part, { node, times, left, wide } = drawn(room, 160.13, part), stop = fit(true)(node), again = () => tell([{ target: node }]);
    for (let i = 0; i < 6; i++) again();
    const before = times();
    again();
    if (times() !== before) restless.push(room);
    if (left() > wide() / 2) empty.push(room);
    if (typeof stop === 'function') stop();
  }
  expect({ restless: restless.length, empty: empty.length }).toEqual({ restless: 0, empty: 0 });
});
