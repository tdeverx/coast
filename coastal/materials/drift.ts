/** One that floats, in px from the middle of what they float in. `grows` is the size it is on its way to. */
export type Floater = { x: number; y: number; speedX: number; speedY: number; radius: number; grows: number; /** Drawn to the middle harder than the others. */ first: boolean; /** In a hand, so only that moves it. */ held: boolean };
export type Room = { wide: number; high: number; /** Always between two of them. */ gap: number; /** More under each, for its name. */ under: number };

const STEP = 1 / 120;
/** How hard the middle draws, and how thick the air is. Thick enough that nothing swings past where it ends up. */
const DRAWS = 16, AIR = 9;
/** Slower than this, in px per second, is standing still. */
const RESTS = 3;
const between = (value: number, least: number, most: number) => (least > most ? 0 : Math.min(most, Math.max(least, value)));

/**
 * Everyone is drawn to the middle and nobody overlaps, so they push each other about and then come to rest.
 * Moves them on by `seconds`, and says whether anything still moves.
 */
export function drift(all: Floater[], room: Room, seconds: number) {
  // In a wide room they spread out sideways, in a high one up and down.
  const flat = Math.max(0.35, Math.min(1, room.high / room.wide)), tall = Math.max(0.35, Math.min(1, room.wide / room.high));
  let moves = false;
  for (let left = Math.min(seconds, 0.1); left > STEP / 2; left -= STEP) {
    moves = false;
    const from = all.map(({ x, y }) => ({ x, y }));
    for (const one of all) {
      one.radius += (one.grows - one.radius) * Math.min(1, STEP * AIR);
      if (Math.abs(one.grows - one.radius) < 0.1) one.radius = one.grows; else moves = true;
      if (one.held) continue;
      const draws = DRAWS * (one.first ? 3 : 1), air = Math.exp(-AIR * STEP);
      one.speedX = (one.speedX - one.x * draws * (one.first ? 1 : flat) * STEP) * air;
      one.speedY = (one.speedY - one.y * draws * (one.first ? 1 : tall) * STEP) * air;
      one.x += one.speedX * STEP;
      one.y += one.speedY * STEP;
    }
    for (let again = 0; again < 6; again++) {
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], x = b.x - a.x, y = b.y - a.y, far = Math.hypot(x, y) || 0.01;
        const over = a.radius + b.radius + room.gap + (room.under * Math.abs(y)) / far - far;
        if (over <= 0) continue;
        // The one in the middle gives way least, and a hand never does.
        const heavy = (one: Floater) => (one.held ? 0 : one.first ? 0.15 : 1), both = heavy(a) + heavy(b) || 1;
        const push = (over * 0.6) / far;
        a.x -= x * push * (heavy(a) / both); a.y -= y * push * (heavy(a) / both);
        b.x += x * push * (heavy(b) / both); b.y += y * push * (heavy(b) / both);
      }
      for (const one of all) if (!one.held) {
        one.x = between(one.x, one.radius - room.wide / 2, room.wide / 2 - one.radius);
        one.y = between(one.y, one.radius - room.high / 2, room.high / 2 - one.radius - room.under);
      }
    }
    // What it was pushed counts as its speed, so nobody shivers against a neighbour.
    all.forEach((one, i) => {
      if (one.held) return;
      one.speedX = (one.x - from[i].x) / STEP; one.speedY = (one.y - from[i].y) / STEP;
      if (Math.hypot(one.speedX, one.speedY) > RESTS) moves = true;
    });
  }
  return moves;
}
