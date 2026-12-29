import { expect, test } from 'bun:test';
import { landing, standing, stepped, type Room } from './afloat';

// A screen of 1000 by 700 with something 360 wide and 200 high on it, at home at the top right.
const room: Room = { left: -592, right: 0, top: 72, bottom: 452 }, home = { x: 0, y: 0 }, still = { x: 0, y: 0 };
const drop = (x: number, y: number, speed = still) => landing({ x, y }, speed, room, home, 180);

test('let go near where it came from it goes back', () => {
  expect(drop(-60, 40)).toBeUndefined();
  expect(drop(-400, 300, { x: 1800, y: -1400 })).toBeUndefined();
});
test('anywhere else it lands at the nearest side, as far down as it was', () => {
  expect(drop(-200, 262)).toEqual({ side: 'right', down: 0.5 });
  expect(drop(-400, 262)).toEqual({ side: 'left', down: 0.5 });
  expect(standing(drop(-400, 262)!, room)).toEqual({ x: -592, y: 262 });
});
test('thrown, it goes on the way it went', () => {
  expect(drop(-200, 262, { x: -1000, y: 0 })?.side).toBe('left');
  expect(drop(-200, 262, { x: 0, y: 900 })?.down).toBeCloseTo((442 - 72) / 380, 5);
});
test('it never stands past what is above it or at the foot, on a small screen either', () => {
  expect(standing(drop(-500, 2000)!, room).y).toBe(452);
  expect(standing(drop(-500, -90)!, room).y).toBe(72);
  expect(standing({ side: 'left', down: 1 }, { ...room, bottom: 20 })).toEqual({ x: -592, y: 72 });
});
test('the arrow keys go to the same places, and up from the top right is home', () => {
  expect(stepped(undefined, 'ArrowLeft')).toEqual({ to: { side: 'left', down: 0 } });
  expect(stepped(undefined, 'ArrowUp')).toBeUndefined();
  expect(stepped({ side: 'left', down: 0.9 }, 'ArrowDown')).toEqual({ to: { side: 'left', down: 1 } });
  expect(stepped({ side: 'left', down: 0 }, 'ArrowRight')).toEqual({ to: { side: 'right', down: 0 } });
  expect(stepped({ side: 'right', down: 0 }, 'ArrowUp')).toEqual({ to: undefined });
  expect(stepped({ side: 'right', down: 0 }, 'Enter')).toBeUndefined();
});
