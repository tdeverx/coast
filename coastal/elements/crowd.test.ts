import { expect, test } from 'bun:test';
import { Gathering, nearer, sizeOf } from './crowd';

const room = { wide: 360, high: 316, name: 20, gap: 8 };
const crowd = (many: number) => Array.from({ length: many }, (_, i) => ({ id: String(i), r: room.high * sizeOf(many) * nearer(i / many) }));

test.each([1, 2, 3, 5, 8, 12])('%i of them lie still, apart and in the room', (many) => {
  const all = new Gathering();
  all.set(crowd(many), room);
  expect(all.asleep).toBe(true);
  all.balls.forEach((one, i) => {
    // A name may be a hair over the end, never a face.
    expect(one.x - one.r).toBeGreaterThan(-4); expect(one.x + one.r).toBeLessThan(room.wide + 4);
    expect(one.y - one.r).toBeGreaterThan(-4); expect(one.y + one.r).toBeLessThan(room.high);
    for (const other of all.balls.slice(i + 1)) expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(one.r + other.r);
  });
});
test.each([2, 3, 4, 5, 6, 7])('no face of %i lies over the name of another', (many) => {
  const all = new Gathering(), tall = { ...room, name: 36 };
  all.set(crowd(many).map((one) => ({ ...one, w: 2 * (one.r + room.gap) })), tall);
  for (const one of all.balls) for (const other of all.balls) if (one !== other) {
    // What of the name is nearest to the other one’s middle. The pushes are soft, and a line of text is higher than its letters, so 3 px of the line may be under it and none of the letters are.
    const x = Math.max(0, Math.abs(other.x - one.x) - one.w! / 2), y = Math.max(one.y + one.r - other.y, 0, other.y - (one.y + one.r + tall.name));
    expect(Math.hypot(x, y)).toBeGreaterThan(other.r - 3);
  }
});
test('whoever comes grows in, and the others only make room', () => {
  const all = new Gathering(), [first, second, third] = crowd(3);
  all.set([first!, second!], room);
  const { x, y } = all.balls[0]!;
  all.set([first!, second!, third!], room);
  expect([all.balls[0]!.x, all.balls[0]!.y, all.balls[2]!.size]).toEqual([x, y, 0]);
  let seconds = 0;
  while (all.step(1 / 60)) seconds += 1 / 60;
  expect(seconds).toBeLessThan(5);
  expect(all.balls[2]!.size).toBe(third!.r);
});
test('nobody is nobody', () => { const all = new Gathering(); all.set([], room); expect(all.step(1)).toBe(false); });
test('whoever is taken along stays in the room', () => {
  const all = new Gathering();
  all.set(crowd(3), room);
  all.hold('0', -500, 900);
  for (let i = 0; i < 120; i++) all.step(1 / 60);
  const [one] = all.balls;
  expect(one!.x).toBeCloseTo(one!.r, 0); expect(one!.y).toBeCloseTo(room.high - room.name - one!.r, 0);
});
