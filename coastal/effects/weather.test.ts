import { describe, expect, test } from 'bun:test';
import { hides, Marks, shapes, SPAN } from './marks';
import { makeLedge, outline, Weather, type WeatherKind } from './weather';

const sizes = { line: 2, tight: 4, nest: 8, gap: 16 };
function chance() { let seed = 7; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function sky(kind: WeatherKind, strength = 0.65) {
  const weather = new Weather(sizes, chance());
  Object.assign(weather, { kind, strength, width: 1440, height: 900 });
  weather.come(true);
  const card = makeLedge(3, 0, 3);
  weather.ledges.set('card', card);
  const stand = (box = { x: 300, y: 400, width: 173, height: 260 }, own?: { width: number; height: number }) => { weather.place(card, box, own); card.corner = 20; };
  stand();
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) { stand(card.box); weather.step(1 / 60); } };
  return { weather, card, stand, run };
}
const lies = (snow: Float32Array) => snow.reduce((sum, high) => sum + high, 0);

describe('snow', () => {
  test('comes to lie, no higher than it may, and not on the steep of a corner', () => {
    const { weather, card, run } = sky('snow');
    run(90);
    expect(lies(card.snow)).toBeGreaterThan(card.snow.length);
    expect(Math.max(...card.snow)).toBeLessThanOrEqual(weather.most * 1.05);
    expect(card.snow[0]).toBeLessThan(1.5);
  });
  test('stays as it lies on what is only lifted or pressed', () => {
    const { weather, card, run } = sky('snow');
    run(60);
    const before = card.snow.slice(), flakes = weather.flakes.length;
    // Lifted by a twentieth about its middle, on a bar that does not scroll.
    const own = { width: 173, height: 260 };
    weather.place(card, { x: 300 - 173 * 0.025, y: 400 - 260 * 0.025, width: 173 * 1.05, height: 260 * 1.05 }, own);
    expect(card.snow).toEqual(before);
    // Pulled: wider and lower than it is, and off to a side.
    weather.place(card, { x: 330, y: 410, width: 173 * 1.2, height: 260 * 0.9 }, own);
    expect(card.snow).toEqual(before);
    expect(weather.flakes.length).toBe(flakes);
    weather.place(card, { x: 300, y: 400, width: 173, height: 260 }, own);
    expect(card.snow).toEqual(before);
  });
  test('goes along with what moves, and is shaken off by what changes size by itself', () => {
    const { card, stand, run } = sky('snow');
    run(60);
    const before = lies(card.snow);
    stand({ ...card.box, y: 200 });
    expect(lies(card.snow)).toBe(before);
    stand({ ...card.box, x: 420, y: 230 });
    expect(lies(card.snow)).toBe(before);
    stand({ ...card.box, width: 230 });
    expect(lies(card.snow)).toBeLessThan(before);
  });
  test('hangs over the edge unevenly, no two alike, and by little on what is low', () => {
    const { weather, card, run } = sky('snow');
    run(60);
    const over = (ledge = card) => {
      const marks = new Marks(); weather.ledges = new Map([['card', ledge]]); marks.draw(weather, [], 1);
      return Array.from({ length: marks.count }, (_, i) => marks.data.subarray(i * SPAN, (i + 1) * SPAN)).filter((row) => row[8] === shapes.cap).map((row) => row[6]!);
    };
    const hangs = over(), middle = hangs.slice(8, -8);
    expect(Math.max(...middle)).toBeGreaterThan(3);
    expect(Math.min(...middle)).toBeLessThan(1.5);
    const other = makeLedge(3, 0, 40); weather.place(other, card.box);
    expect(other.lip).not.toEqual(card.lip);
    expect(Math.max(...over({ ...card, box: { ...card.box, height: 20 } }))).toBeLessThanOrEqual(2);
  });
  test('never settles flat, and never stays the same', () => {
    const { weather, card, run } = sky('snow');
    const middle = () => [...card.snow.slice(6, -6)], uneven = () => (Math.max(...middle()) - Math.min(...middle())) / Math.max(...middle());
    run(15); expect(uneven()).toBeGreaterThan(0.3);
    for (let i = 0; i < 5; i++) {
      run(40); expect(uneven()).toBeGreaterThan(0.3);
      const before = middle(); run(40);
      expect(Math.max(...middle().map((high, at) => Math.abs(high - before[at]!)))).toBeGreaterThan(weather.most * 0.1);
    }
  });
  test('melts in the rain and out of the weather', () => {
    const { weather, card, run } = sky('snow');
    run(60); weather.kind = 'rain'; run(8);
    expect(lies(card.snow)).toBe(0);
  });
  test('is there on what was out of sight meanwhile', () => {
    const { card, stand, run } = sky('snow');
    stand({ x: 300, y: 1500, width: 173, height: 260 }); run(40);
    expect(lies(card.snow)).toBe(0);
    stand({ x: 300, y: 500, width: 173, height: 260 }); run(0.1);
    expect(lies(card.snow)).toBeGreaterThan(20);
  });
});

test('rain leaves drops on what it hits, and never more than there is room for', () => {
  const { card, run } = sky('rain', 1);
  run(20);
  expect(card.beads.length).toBeGreaterThan(0);
  expect(card.beads.length).toBeLessThan(14);
});
test('there are as many as the strength says, also after a change, and none once it is gone', () => {
  for (const kind of ['snow', 'rain'] as const) {
    const { weather, run } = sky(kind, 1);
    run(5); const many = weather.flakes.length;
    expect(many).toBeGreaterThan(200); expect(many).toBeLessThan(750);
    weather.strength = 0.2; run(3);
    expect(weather.flakes.length).toBeLessThan(many / 3);
    weather.come(false); run(3);
    expect(weather.gone).toBe(true);
  }
});
test('a long pause does not come down all at once', () => {
  const { weather, run } = sky('rain'); run(1);
  const at = weather.now; weather.step(60);
  expect(weather.now - at).toBeLessThan(0.11);
});
test('the outline follows a round corner', () => {
  const box = { x: 0, y: 0, width: 100, height: 44 };
  expect(outline({ box, corner: 999 }, 50)).toBe(0);
  expect(outline({ box, corner: 999 }, 0)).toBe(22);
  expect(outline({ box, corner: 0 }, 0)).toBe(0);
});
test('glass and blur hide what is behind them, a blur only towards its edge', () => {
  const box = { x: 900, y: 0, width: 500, height: 900 }, strip = { box, corner: 0, layer: 4, share: 1, to: 'right' as const };
  expect(hides(strip, 905, 10)).toBeLessThan(0.01);
  expect(hides(strip, 1100, 10)).toBe(1);
  expect(hides(strip, 100, 10)).toBe(0);
  const { weather, card, run } = sky('snow'), marks = new Marks();
  card.layer = 1;
  run(5); marks.draw(weather, [strip], 1);
  expect(marks.runs.filter(({ takes }) => takes).length).toBe(2);
  expect(marks.runs.at(-1)!.to).toBe(marks.count);
});
