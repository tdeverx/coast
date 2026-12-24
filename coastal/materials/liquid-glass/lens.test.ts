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
