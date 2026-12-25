// Circles that keep out of each other's way. Some belong together and gather in the middle; the rest
// wait round the edge. Everything here is a soft push with enough friction to settle, so nothing
// bounces, buzzes or keeps wobbling, and once it has settled the clock stops.
export type Body = { id: string; r: number; inside: boolean; /** Waiting to come in: sits right at the ring. */ near?: boolean };
type Ball = Body & { size: number; x: number; y: number; vx: number; vy: number; hx: number; hy: number };
export type Ring = { x: number; y: number; r: number };
export type Room = { w: number; h: number; /** Space each circle needs under it for a name. */ name: number; gap: number; /** The smallest the ring may be. 0 for no ring. */ ring: number };

const DT = 1 / 120, GATHER = 15, HOME = 11, PUSH = 340, WALL = 340, DRAG = 9, DAMP = 24;

export class Drift {
  balls: Ball[] = []; ring: Ring = { x: 0, y: 0, r: 0 }; room: Room; held: Ball | null = null; asleep = false;
  #rv = 0; #still = 0; #awake = 0; #px = 0; #py = 0; #over = false; #owed = 0;
  constructor(room: Room) { this.room = room; }
  get over() { return this.#over; }
  /** Take a new list. Anyone already here stays where they are and moves from there. */
  set(bodies: Body[], room: Room) {
    this.room = room; const { w, h } = room, first = !this.balls.length, cx = w / 2, cy = h / 2; let out = 0; const waiting = bodies.filter(b => !b.inside).length, n = bodies.length;
    this.ring.x = cx; this.ring.y = cy; if (first) this.ring.r = room.ring;
    this.balls = bodies.map((b, i) => {
      const was = this.balls.find(o => o.id === b.id), a = b.inside ? i / n * 6.283 - 1.9 : 0; let hx = cx, hy = cy;
      if (!b.inside) { const t = (out++ + .5) / waiting * 6.283 - 1.571 + .35; hx = cx + Math.cos(t) * (w / 2 - b.r - 24); hy = cy + Math.sin(t) * (h / 2 - b.r - room.name - 12); }
      return Object.assign(was ?? { x: b.inside ? cx + Math.cos(a) * b.r * 1.6 : hx, y: b.inside ? cy + Math.sin(a) * b.r * 1.6 : hy, vx: 0, vy: 0, size: b.r }, b, { hx, hy }) as Ball;
    });
    if (this.held) this.held = this.balls.find(b => b.id === this.held!.id) ?? null;
    this.wake(); if (first) { for (let i = 0; i < 900; i++) this.#step(); this.wake(); }
  }
  wake() { this.asleep = false; this.#still = this.#awake = 0; }
  hold(id: string, x: number, y: number) { this.held = this.balls.find(b => b.id === id) ?? null; this.drag(x, y); }
  drag(x: number, y: number) { this.#px = x; this.#py = y; this.wake(); }
  /** Let go. Says whether someone from outside was let go of over the ring. */
  drop() { const b = this.held, hit = !!b && this.#over; this.held = null; this.#over = false; if (b) { const v = Math.hypot(b.vx, b.vy), k = v ? Math.min(1, 700 / v) * .45 : 0; b.vx *= k; b.vy *= k; } this.wake(); return hit ? b!.id : undefined; }
  /** Move on by this many seconds. Returns false once there is nothing left to do. */
  advance(seconds: number) { if (this.asleep) return false; this.#owed = Math.min(this.#owed + seconds, .1); for (; this.#owed >= DT; this.#owed -= DT) this.#step(); return true; }
  #step() {
    const { w, h, name, gap } = this.room, { balls, ring, held } = this; let quick = 0;
    for (const b of balls) {
      b.size += (b.r - b.size) * .045; let ax = 0, ay = 0;
      if (b === held) continue;
      if (b.inside) { ax = (ring.x - b.x) * GATHER; ay = (ring.y - b.y) * GATHER; }
      else {
        let hx = b.hx, hy = b.hy; const dx = b.x - ring.x, dy = b.y - ring.y, d = Math.hypot(dx, dy) || 1, clear = ring.r + b.size + 14 + name * Math.max(0, -dy / d);
        if (b.near) { const a = Math.atan2(b.hy - ring.y, b.hx - ring.x); hx = ring.x + Math.cos(a) * clear; hy = ring.y + Math.sin(a) * clear; }
        ax = (hx - b.x) * HOME; ay = (hy - b.y) * HOME;
        if (ring.r && d < clear) { const p = (clear - d) * PUSH * .5; ax += dx / d * p; ay += dy / d * p; }
      }
      const l = b.size + 8 - b.x, r = b.x + b.size + 8 - w, t = b.size + 8 - b.y, m = b.y + b.size + name + 4 - h;
      if (l > 0) ax += l * WALL; if (r > 0) ax -= r * WALL; if (t > 0) ay += t * WALL; if (m > 0) ay -= m * WALL;
      b.vx += ax * DT; b.vy += ay * DT;
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.size + b.size + gap + name * Math.sqrt(Math.abs(dy) / d) - d;
      if (over <= 0) continue;
      const nx = dx / d, ny = dy / d, all = a.size ** 2 + b.size ** 2, ma = b === held ? 1 : a === held ? 0 : b.size ** 2 / all, near = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      // The push eases in as they meet, and takes the speed out of the meeting instead of returning it.
      const f = Math.max(0, over * PUSH - near * DAMP * Math.min(1, over / 12)) * DT;
      if (a !== held) { a.vx -= nx * f * ma; a.vy -= ny * f * ma; } if (b !== held) { b.vx += nx * f * (1 - ma); b.vy += ny * f * (1 - ma); }
    }
    const slow = Math.exp(-DRAG * DT);
    for (const b of balls) {
      if (b === held) { const k = 1 - Math.exp(-26 * DT), x = b.x + (this.#px - b.x) * k, y = b.y + (this.#py - b.y) * k; b.vx = b.vx * .8 + (x - b.x) / DT * .2; b.vy = b.vy * .8 + (y - b.y) / DT * .2; b.x = x; b.y = y; }
      else { b.vx *= slow; b.vy *= slow; b.x += b.vx * DT; b.y += b.vy * DT; }
      quick = Math.max(quick, Math.hypot(b.vx, b.vy), Math.abs(b.r - b.size) * 4);
    }
    if (ring.r) {
      let want = this.room.ring; for (const b of balls) if (b.inside && b !== held) want = Math.max(want, Math.hypot(b.x - ring.x, b.y - ring.y) + b.size + name + 12);
      this.#over = !!held && !held.inside && Math.hypot(held.x - ring.x, held.y - ring.y) < ring.r + held.size * .4; if (this.#over) want += 16;
      want = Math.min(want, Math.min(w, h) / 2 - 8); this.#rv += ((want - ring.r) * 60 - this.#rv * 15.5) * DT; ring.r += this.#rv * DT; quick = Math.max(quick, Math.abs(this.#rv));
    }
    // A tight group can creep for ages, so the longer it takes the sooner it counts as settled.
    this.#awake += DT; this.#still = quick < 1.5 + Math.max(0, this.#awake - 2) * 3 && !held ? this.#still + DT : 0; if (this.#still > .35) { for (const b of balls) b.vx = b.vy = 0; this.asleep = true; }
  }
}
