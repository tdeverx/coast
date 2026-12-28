import { expect, test } from 'bun:test';
import { createLensMachine } from './vendor/motion/lens';

const segments = [0, 1, 2].map((i) => ({ x: 4 + i * 100, y: 4, width: 100, height: 36 }));
const layout = { bar: { x: 0, y: 0, width: 308, height: 44 }, segments, dpr: 2 };
/** Every picture of a switch from the first to the last, in shares of the way there. */
function played(options: Parameters<typeof createLensMachine>[2], by: 'tap' | 'key') {
  const machine = createLensMachine(layout, 0, options), frames: { at: number; clear: number }[] = [];
  let now = 1000;
  machine.advance(0, now);
  if (by === 'tap') { machine.press(2, { x: 254, y: 22 }, now); machine.release(true, now); } else machine.select(2, true, now);
  for (let i = 0; i < 180; i += 1) {
    now += 1000 / 120;
    const { lens, lensAlpha } = machine.advance(1 / 120, now);
    frames.push({ at: (lens.x + lens.width / 2 - 54) / 200, clear: lensAlpha });
  }
  return frames;
}
test('a switch goes like the segmented control it comes from, by finger and by key', () => {
  const theirs = played({ profile: 'segmented' }, 'tap');
  for (const by of ['tap', 'key'] as const) played({ profile: 'tabBar', calm: true }, by).forEach(({ at, clear }, i) => {
    expect(Math.abs(at - theirs[i].at)).toBeLessThan(0.05);
    expect(Math.abs(clear - theirs[i].clear)).toBeLessThan(0.01);
  });
});
test('asked for no movement, it is there at once', () => {
  expect(played({ profile: 'tabBar', calm: true, reducedMotion: () => true }, 'key')[0]).toEqual({ at: 1, clear: 0 });
});
test('the clear glass grows with the size of its bar, as much as in the reference at its own', () => {
  const tallest = (high: number, inset: number) => {
    const bar = { x: 0, y: 0, width: 5 * high, height: high }, pill = high - 2 * inset;
    const machine = createLensMachine({ bar, segments: [0, 1].map((i) => ({ x: inset + i * 2 * high, y: inset, width: 2 * high, height: pill })), dpr: 2 }, 0, { profile: 'tabBar', calm: true });
    let now = 1000, body = bar.height, lens = 0;
    machine.press(0, { x: high, y: high / 2 }, now);
    for (let i = 0; i < 240; i += 1) { now += 1000 / 120; const frame = machine.advance(1 / 120, now); body = frame.bar.height; lens = frame.lens.height; }
    return lens / body;
  };
  expect(tallest(62, 4)).toBeCloseTo(70 / 62, 2);
  for (const high of [28, 44, 60]) expect(tallest(high, 4)).toBeCloseTo(70 / 62, 2);
});
test('held in the middle, the glass stays there and takes the width of what flows under it', () => {
  const many = (by: number) => ({ bar: { x: 0, y: 0, width: 200, height: 44 }, segments: [0, 1, 2].map((i) => ({ x: i * 100 - by, y: 4, width: i === 1 ? 60 : 100, height: 36 })), dpr: 2 });
  const machine = createLensMachine(many(0), 0, { profile: 'tabBar', calm: true });
  machine.hold(true); machine.up(true, 1000);
  let now = 1000;
  for (let by = 0; by <= 30; by += 1) {
    now += 1000 / 120; machine.layout(many(by)); machine.flow(1);
    const { lens } = machine.advance(1 / 120, now);
    expect(lens.x + lens.width / 2).toBeCloseTo(100, 6);
  }
  machine.select(1, true, now); machine.up(false, now);
  let frame = machine.advance(0, now);
  expect(frame.lensAlpha).toBeGreaterThan(0.5);
  for (let i = 0; i < 240; i += 1) { now += 1000 / 120; frame = machine.advance(1 / 120, now); }
  expect(frame.lensAlpha).toBe(0);
  expect(frame.pill.width).toBeCloseTo(60, 0);
  expect(frame.moving).toBe(false);
});
test('held in steps it stands on one and goes on to the next, and what only slides there stays flat', () => {
  const machine = createLensMachine(layout, 0, { profile: 'tabBar', calm: true, steps: true });
  let now = 1000;
  const rest = () => { let frame = machine.advance(0, now); for (let i = 0; i < 240; i += 1) { now += 1000 / 120; frame = machine.advance(1 / 120, now); } return frame; };
  const middle = ({ lens }: ReturnType<typeof rest>) => lens.x + lens.width / 2;
  machine.press(0, { x: 54, y: 22 }, now);
  machine.move({ x: 190, y: 22 });
  const held = rest();
  expect(held.lensAlpha).toBe(1);
  const on = middle(held);
  machine.move({ x: 120, y: 22 });
  expect(Math.abs(middle(rest()) - on)).toBeLessThan(5);
  expect(machine.release(true, now)).toBe(1);
  rest();
  machine.select(2, true, now, false);
  now += 1000 / 120;
  expect(machine.advance(1 / 120, now).lensAlpha).toBe(0);
  expect(Math.round(middle(rest()))).toBe(254);
});
