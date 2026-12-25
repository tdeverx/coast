import { expect, test } from 'bun:test';
import { drift, type Floater, type Room } from './drift';

const room: Room = { wide: 360, high: 308, gap: 8, under: 18 };
const five = (): Floater[] => [0, 1, 2, 3, 4].map((i) => ({ x: Math.cos(i * 1.3) * 90, y: Math.sin(i * 1.3) * 90, speedX: 0, speedY: 0, radius: 30, grows: i ? 32 : 42, first: !i, held: false }));
const rest = (all: Floater[], most = 600) => { let steps = 0; while (drift(all, room, 1 / 60) && steps < most) steps++; return steps; };

test('they come to rest, inside the room and clear of each other', () => {
  const all = five();
  expect(rest(all)).toBeLessThan(600);
  for (const [i, a] of all.entries()) {
    expect(Math.abs(a.x) + a.radius).toBeLessThanOrEqual(room.wide / 2 + 0.01);
    for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.radius + b.radius);
  }
});
test('the first one ends up nearest the middle', () => {
  const all = five();
  rest(all);
  const far = all.map(({ x, y }) => Math.hypot(x, y));
  expect(Math.min(...far)).toBe(far[0]);
});
test('a hand pushes the others and is never pushed itself', () => {
  const all = five();
  rest(all);
  Object.assign(all[1], { held: true, x: all[2].x, y: all[2].y + 1 });
  const { x, y } = all[1], before = { ...all[2] };
  drift(all, room, 0.1);
  expect([all[1].x, all[1].y]).toEqual([x, y]);
  expect(Math.hypot(all[2].x - before.x, all[2].y - before.y)).toBeGreaterThan(5);
});
