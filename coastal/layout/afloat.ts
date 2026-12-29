import { throws } from '../tokens/hands';

type Way = { x: number; y: number };
/** Where something stands that was dragged away: at a side of the screen, and how far down between as high and as low as it may, from 0 to 1. So on another screen it is still the same place. */
export type Spot = { side: 'left' | 'right'; down: number };
/** Where it may stand, in px from where it stands by itself: how far to either side, and how high and how low. */
export type Room = { left: number; right: number; top: number; bottom: number };

const within = (share: number) => Math.min(1, Math.max(0, share));
/** That place on this screen. */
export const standing = ({ side, down }: Spot, { left, right, top, bottom }: Room): Way => ({ x: side === 'left' ? left : right, y: top + down * Math.max(0, bottom - top) });
/**
 * Where it lands when a hand lets go of it `at` a place at a `speed` in px per second: it goes on for a moment, then to the nearest side, as far down as it got.
 * Nearer to `home` than `near` it goes back there, and that is nowhere.
 */
export function landing(at: Way, speed: Way, room: Room, home: Way, near: number): Spot | undefined {
  const x = at.x + speed.x * throws.free, y = at.y + speed.y * throws.free, { left, right, top, bottom } = room;
  if (Math.hypot(x - home.x, y - home.y) < near) return;
  return { side: x < (left + right) / 2 ? 'left' : 'right', down: bottom > top ? within((y - top) / (bottom - top)) : 0 };
}
/** by hand: a share of the way down, for one press of an arrow key */
const STEP = 0.25;
/** The same with the arrow keys: away from home to a side or down, from there on, and up from the top on the right back home. Nothing for any other key, and where one goes nowhere the same again. */
export function stepped(spot: Spot | undefined, key: string): { to: Spot | undefined } | undefined {
  if (!spot) return key === 'ArrowLeft' ? { to: { side: 'left', down: 0 } } : key === 'ArrowDown' ? { to: { side: 'right', down: 0 } } : undefined;
  if (key === 'ArrowLeft' || key === 'ArrowRight') return { to: { ...spot, side: key === 'ArrowLeft' ? 'left' : 'right' } };
  if (key === 'ArrowDown') return { to: { ...spot, down: within(spot.down + STEP) } };
  if (key === 'ArrowUp') return { to: spot.down || spot.side === 'left' ? { ...spot, down: within(spot.down - STEP) } : undefined };
}
