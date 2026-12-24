import { expect, test } from 'bun:test';
import { createPressMachine } from './vendor/motion/press';

type Machine = ReturnType<typeof createPressMachine>;
const PILL = { width: 360, height: 60 };
const made = ({ width, height }: { width: number; height: number }) => { const machine = createPressMachine(); machine.size(width, height); return machine; };
/** Its middle and its size in every picture, out of its place. */
const played = (machine: Machine, size: { width: number; height: number }, pictures = 600, each?: (i: number) => void) => {
  const all: { x: number; y: number; wide: number; high: number }[] = [];
  for (let i = 0; i < pictures; i++) {
    each?.(i);
    const { body, moving } = machine.advance(1 / 120);
    if (!moving && !each) break;
    all.push({ x: body.x + body.width / 2 - size.width / 2, y: body.y + body.height / 2 - size.height / 2, wide: body.width / size.width, high: body.height / size.height });
  }
  return all;
};
const xs = (all: { x: number }[]) => all.map(({ x }) => x);

const BUTTON = { width: 72, height: 44 };

test('hit it goes the way that came, is squashed first, comes back past its place and ends exactly in it', () => {
  const machine = made(BUTTON);
  machine.push(300, 0, true);
  const all = played(machine, BUTTON);
  expect(all[0].x).toBeGreaterThan(0);
  expect(all[4].wide).toBeLessThan(1);
  expect(Math.max(...xs(all))).toBeGreaterThan(2);
  expect(Math.min(...xs(all))).toBeLessThan(-0.5);
  expect(all.length).toBeLessThan(300);
  expect(machine.advance(1 / 120).body).toEqual({ x: 0, y: 0, ...BUTTON });
});

test('pulled it stretches that way as far as a push of that speed takes it, and let go it recoils the other way', () => {
  for (const size of [{ width: 44, height: 44 }, PILL]) {
    const pulled = made(size), pushed = made(size);
    pulled.pull(240, 0);
    const held = played(pulled, size, 200, () => {});
    expect(held.at(-1)!.wide).toBeGreaterThan(1);
    pushed.push(240, 0);
    const far = Math.max(...played(pushed, size).map(({ x, wide }) => x / wide));
    expect(held.at(-1)!.x / held.at(-1)!.wide / far).toBeCloseTo(1, 1);
    pulled.letGo();
    expect(Math.min(...xs(played(pulled, size)))).toBeLessThan(-0.3);
  }
});

test('its own speed stretches it, a hit squashes it', () => {
  const [own, hit] = [false, true].map((hit) => { const machine = made(BUTTON); machine.push(300, 0, hit); return played(machine, BUTTON)[4].wide; });
  expect(own).toBeGreaterThan(1);
  expect(hit).toBeLessThan(1);
});

test('a thread that snaps springs back exactly as a finger that lets go from the same place', () => {
  const size = { width: 44, height: 44 }, dragged = made(size), pulled = made(size);
  dragged.press({ x: 22, y: 22 });
  // The light and the lift belong to a press, so only the way is the same.
  dragged.move({ x: 142, y: 22 });
  const drag = played(dragged, size, 240, () => {}), far = drag.at(-1)!.x / drag.at(-1)!.wide;
  // As hard as takes it to that same place: the further out, the harder it goes back.
  const reach = (machine: Machine) => { const at = played(machine, size, 240, () => {}).at(-1)!; return at.x / at.wide; };
  const tried = made(size); tried.pull(50, 0);
  pulled.pull((50 * far) / reach(tried), 0);
  expect(reach(pulled)).toBeCloseTo(far, 3);
  dragged.release(); pulled.letGo();
  const a = played(dragged, size).slice(0, 100), b = played(pulled, size).slice(0, 100);
  b.forEach(({ x, wide }, i) => expect(x / wide / far).toBeCloseTo(a[i].x / a[i].wide / far, 2));
});

test('a hand that is on it goes first', () => {
  const machine = made(BUTTON);
  machine.press({ x: 36, y: 22 });
  const { x } = played(machine, BUTTON, 60, () => {}).at(-1)!;
  machine.pull(300, 0); machine.letGo();
  expect(played(machine, BUTTON, 30, () => {}).at(-1)!.x).toBeCloseTo(x, 3);
  expect(machine.pressed).toBe(true);
});

test('what opens out under the hand lifts by the same px, small or large', () => {
  const machine = createPressMachine(), large = { width: 360, height: 202 };
  machine.like(large);
  machine.size(173, 60);
  machine.hover(true);
  const settle = () => { for (let i = 0; i < 400; i++) machine.advance(1 / 120); return machine.advance(1 / 120).body; };
  expect(settle().width - 173).toBeCloseTo(4, 1);
  machine.size(large.width, large.height);
  expect(settle().width - 360).toBeCloseTo(4, 1);
});

test('however many arrive at once, it goes no further than a press', () => {
  const machine = made(BUTTON);
  for (let i = 0; i < 3; i++) machine.push(5000, 0, true);
  expect(Math.max(...xs(played(machine, BUTTON)))).toBeLessThan(16);
});

test('glass that goes along bounces as what it goes along with, not as something of its own size', () => {
  const places = (size: { width: number; height: number }) => {
    const machine = made(size);
    return played(machine, size, 120, (i) => { if (!i) machine.pull(-400, 0, PILL); if (i === 40) machine.letGo(PILL); if (i === 80) machine.push(300, 0, true, PILL); });
  };
  const pill = places(PILL), circle = places({ width: 60, height: 60 });
  circle.forEach(({ x, high }, i) => { expect(x).toBeCloseTo(pill[i].x, 3); expect(high).toBeCloseTo(pill[i].high, 3); });
});

test('the further it was pulled, the harder it goes back', () => {
  const past = (hand: number) => {
    const machine = made(PILL), middle = { x: PILL.width / 2, y: PILL.height / 2 };
    machine.press(middle);
    played(machine, PILL, 60, () => machine.move({ x: middle.x + hand, y: middle.y }));
    const out = xs(played(machine, PILL, 1, () => {})).at(-1)!;
    machine.release();
    return -Math.min(...xs(played(machine, PILL))) / out;
  };
  expect(past(80)).toBeGreaterThan(past(20));
  expect(past(320)).toBeGreaterThan(1.5 * past(20));
});
