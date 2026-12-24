import { expect, test } from 'bun:test';
import { DisplayList } from './vendor/render/display-list';
import type { Box } from './vendor/render/rect';
import type { DisplayListPatch, Item } from './vendor/protocol';

const film = { kind: 'bitmap', key: 1, owner: 0, order: 1, scroller: 0, clip: 0, opacity: 1, rect: { x: 0, y: 0, width: 100, height: 100 }, radii: [0, 0, 0, 0], bitmap: 7, source: { x: 0, y: 0, width: 100, height: 100 } } as unknown as Item;
const patch = (more: Partial<DisplayListPatch>): DisplayListPatch => ({ reset: false, scrollers: [], clips: [], upsert: [], remove: [], bitmaps: [], releaseBitmaps: [], backdrop: [0, 0, 0, 0], ...more });
const frame = patch({ bitmaps: [{ id: 7, image: {} as ImageBitmap, snapshot: false }] });

test('the next frame of a film changes only the glass that follows films', () => {
  const list = new DisplayList(), atlas = { generation: 0, release() {}, put() {}, get: () => null } as never, offsets = new Float32Array(8), over: Box = [10, 10, 50, 50];
  const stamps = () => [list.pageStamp(over, offsets), list.pageStamp(over, offsets, true)];
  list.apply(patch({ upsert: [film] }), atlas);
  list.instances(atlas);
  const [live, still] = stamps();
  // More than the list of changes is long, so that what falls off its end does not count either.
  for (let at = 0; at < 2000; at += 1) list.apply(frame, atlas);
  expect(stamps()[0]).toBeGreaterThan(live);
  expect(stamps()[1]).toBe(still);
  // Something else that changes there is seen by both.
  list.apply(patch({ upsert: [{ ...film, opacity: 0.5 }] }), atlas);
  expect(stamps()[1]).toBeGreaterThan(still);
});
