import { expect, test } from 'bun:test';
import { Ledger } from './vendor/capture/ledger';
import type { BitmapStore } from './vendor/capture/bitmaps';
import type { Draft, ElementRecord } from './vendor/capture/types';
import { DisplayList } from './vendor/render/display-list';
import type { DisplayListPatch, Item } from './vendor/protocol';

const store = { acquire() {}, release() {} } as unknown as BitmapStore;
const box = (key: number, x: number): Draft => ({
  kind: 'box', key, owner: 1, order: Number.NaN, scroller: 1, clip: 0, opacity: 1, rect: { x, y: 0, width: 100, height: 100 }, radii: [0, 0, 0, 0],
  fill: [0, 0, 0, 0.6], border: [0, 0, 0, 0], borderColor: [0, 0, 0, 0], shadows: [],
}) as unknown as Draft;
const page = (drafts: Draft[]) => ({ drafts, children: [], context: true, z: 0 }) as unknown as ElementRecord;
const patch = (upsert: Item[]): DisplayListPatch => ({ reset: false, scrollers: [], clips: [], upsert, remove: [], bitmaps: [], releaseBitmaps: [], backdrop: [0, 0, 0, 0] });

test('what stands on glass that slides keeps its place when only the paint order changes', () => {
  const ledger = new Ledger(store), list = new DisplayList();
  const atlas = { generation: 0, release() {}, put() {} } as never;
  const at = (x: number) => list.assignAnchors([{ id: 1, screen: { x, y: 0, width: 100, height: 100 }, size: { width: 100, height: 100 } }], new Float32Array(8));
  const anchor = (key: number) => (list as unknown as { anchors: Map<number, number[]> }).anchors.get(key)?.[0];
  const say = (drafts: Draft[]) => { ledger.markStructural(); ledger.commit(page(drafts)); const { upsert } = ledger.take(); list.apply(patch(upsert), atlas); return upsert; };

  const first = box(1, 80), second = box(2, 80);
  ledger.adopt(first); ledger.adopt(second);
  say([first, second]); at(80);

  // The glass has come to rest at 0 by now, and the two only trade places.
  const told = say([second, first]); at(0);
  expect(told.length).toBeGreaterThan(0);
  expect(told.every((item) => item.reordered)).toBe(true);
  expect([anchor(1), anchor(2)]).toEqual([80, 80]);

  // Read again where it is now, it belongs there.
  const fresh = box(1, 0);
  ledger.adopt(fresh);
  expect(say([fresh, second]).find((item) => item.key === 1)?.reordered).toBeUndefined();
  at(0);
  expect(anchor(1)).toBe(0);
});

test('what stays where it is while the corner of its glass moves is placed anew', () => {
  const ledger = new Ledger(store), first = box(1, 80);
  const say = (draft: Draft) => { ledger.adopt(draft); ledger.markStructural(); ledger.commit(page([draft])); return ledger.take().upsert.length; };
  ledger.stands(1, 0, 0);
  expect(say(first)).toBe(1);
  expect(say(box(1, 80))).toBe(0);
  ledger.stands(1, 40, 0);
  expect(say(box(1, 80))).toBe(1);
  expect(say(box(1, 80))).toBe(0);
});
