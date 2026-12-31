import { afterAll, expect, test } from 'bun:test';
import { fit } from './fit';

const kept = { getComputedStyle: globalThis.getComputedStyle, ResizeObserver: globalThis.ResizeObserver };
afterAll(() => void Object.assign(globalThis, kept));
/** by hand: a card's usual width, and the room there is for some of them */
const USUAL = 150, GAP = 16;
/** As much of a row of cards as `fit` asks about: a card is as wide as its usual size, as many times as the row says. */
function rowOf(room: number) {
  const said = new Map<string, string>(), times = () => Number(/calc\(([\d.]+)/.exec(said.get('--outer-card') ?? '')?.[1] ?? 1), card = {};
  const node = { clientWidth: room, parentElement: null, firstElementChild: card, style: { setProperty: (name: string, value: string) => void said.set(name, value), removeProperty: (name: string) => void said.delete(name) } };
  Object.assign(globalThis, {
    getComputedStyle: (of: unknown) => (of === card ? { width: `${USUAL * times()}px` } : { paddingInlineStart: '0px', paddingInlineEnd: '0px', columnGap: `${GAP}px` }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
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
