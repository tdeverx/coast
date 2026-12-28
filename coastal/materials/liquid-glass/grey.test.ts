import { expect, test } from 'bun:test';
import { greyOf } from './vendor/capture/soft';
import { DisplayList } from './vendor/render/display-list';
import type { BitmapItem } from './vendor/protocol';

test('how much colour CSS takes off, with what is round it, and nothing for any other filter', () => {
  expect(greyOf('none')).toBe(0); expect(greyOf('blur(4px) saturate(0.5)')).toBe(0); expect(greyOf('grayscale(1)')).toBe(1);
  expect(greyOf('blur(18px) grayscale(0.5)')).toBe(0.5); expect(greyOf('grayscale(50%)', 0.5)).toBe(0.75); expect(greyOf('none', 0.4)).toBeCloseTo(0.4, 6);
});

test('glass over a picture is drawn again when that turns grey, from the copy it has', () => {
  const list = new DisplayList(), atlas = { generation: 0, release() {}, put() {}, place: () => ({ x: 0, y: 0, pageWidth: 256, pageHeight: 256, page: 0 }), get: () => ({ x: 0, y: 0, pageWidth: 256, pageHeight: 256, page: 0 }) } as never;
  const item = (grey?: number): BitmapItem => ({ kind: 'bitmap', key: 1, owner: 0, order: 0, scroller: 0, clip: 0, opacity: 1, rect: { x: 0, y: 0, width: 100, height: 200 }, radii: [0, 0, 0, 0], bitmap: 1, source: { x: 0, y: 0, width: 10, height: 20 }, ...(grey ? { grey } : {}) });
  const say = (one: BitmapItem) => list.apply({ reset: false, scrollers: [], clips: [], upsert: [one], remove: [], bitmaps: [], releaseBitmaps: [], backdrop: [0, 0, 0, 0] }, atlas);
  const over = () => list.pageStamp([10, 10, 50, 50], new Float32Array(4));
  say(item());
  const before = over();
  say(item(1));
  expect(over()).toBeGreaterThan(before);
});
