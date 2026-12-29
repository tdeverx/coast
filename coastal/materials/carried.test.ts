import { expect, test } from 'bun:test';
import { carries, laid } from './carried';

const own = { x: 0, y: 0, width: 140, height: 44 }, larger = { x: -4, y: -1, width: 148, height: 46 }, spot = { x: 4, y: 4 };
/** Words that say what was written on them, as a box in the body: laid out at 48, 4 and 36 px large. */
function words() {
  const style = { transform: '', transformOrigin: '', removeProperty(name: string) { if (name === 'transform') style.transform = ''; else style.transformOrigin = ''; } };
  const icon = { x: 48, y: 4, width: 36, height: 36 };
  const seen = () => {
    const [x = 0, y = 0, across = 1, down = 1] = (style.transform.match(/-?[\d.]+/g) ?? []).map(Number);
    return { x: x + icon.x * across, y: y + icon.y * down, width: icon.width * across, height: icon.height * down };
  };
  return { node: { style } as unknown as HTMLElement, style, icon, seen };
}

// The icons did not follow the bar they stand in. Glass takes its words along by itself, these two never did.
for (const [who, id] of [['a body that is no glass', 0], ['a body drawn by its group', -3]] as const)
  test(`${who} takes its words along as it grows and is pulled`, () => {
    const { node, icon, seen, style } = words();
    for (const body of [larger, { x: 12, y: 0, width: 150, height: 43 }]) {
      carries(node, { id }, body, own, spot);
      const now = seen();
      // As far along the body as before, and as large a part of it.
      expect((now.x - body.x) / body.width).toBeCloseTo(icon.x / own.width, 3);
      expect((now.y - body.y) / body.height).toBeCloseTo(icon.y / own.height, 3);
      expect(now.width / body.width).toBeCloseTo(icon.width / own.width, 3);
      const back = laid(node, now);
      expect(back.x).toBeCloseTo(icon.x, 1);
      expect(back.width).toBeCloseTo(icon.width, 1);
    }
    expect(style.transformOrigin).toBe('-4px -4px');
    carries(node, { id }, own, own, spot);
    expect(style.transform + style.transformOrigin).toBe('');
  });

test('glass of its own draws the words, so they are not carried twice', () => {
  const { node, icon, seen, style } = words();
  carries(node, { id: 0 }, larger, own, spot);
  carries(node, { id: 7 }, larger, own, spot);
  expect(style.transform).toBe('');
  expect(laid(node, seen())).toEqual(icon);
});

test('jelly hands on the body in every picture it draws, whoever draws it', async () => {
  const source = await Bun.file(new URL('./jelly.svelte.ts', import.meta.url)).text();
  expect(source).toMatch(/if \(words\) carries\(words, handle, shapes\[0\]!\.rect/);
});
