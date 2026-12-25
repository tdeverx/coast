// Circles that belong together: they gather in the middle and keep out of each other's way. Soft pushes with enough friction to settle,
// so nothing bounces or trembles, and once they lie still there is nothing left to work out.
/** One circle: how big it should be, in px from the middle. */
export type Body = { id: string; r: number };
/** The room they have. `name` is what stands under each, `gap` what stays free between two. In px. */
export type Room = { wide: number; high: number; name: number; gap: number };
type Ball = Body & { size: number; x: number; y: number; vx: number; vy: number };

const DT = 1 / 120, GATHER = 15, PUSH = 340, DRAG = 9, DAMP = 24, GROW = 0.045;

/** How big everyone is, as shares of the height there is: the more there are, the smaller. */
export const sizeOf = (many: number) => (many < 4 ? 0.184 : many < 7 ? 0.152 : many < 10 ? 0.12 : 0.1);
/** The nearer someone is to you, from 0 to 1, the bigger. Whoever says nothing about it is as big as you. */
export const nearer = (near = 5 / 6) => 0.7 + 0.36 * near;

export class Gathering {
  balls: Ball[] = [];
  asleep = true;
  #room: Room = { wide: 0, high: 0, name: 0, gap: 0 };
  #held?: { ball: Ball; x: number; y: number };
  #still = 0; #awake = 0; #owed = 0;

  /** Who there is now. Whoever was there goes on from where they are, and the first ones already lie still. */
  set(bodies: Body[], room: Room) {
    const first = !this.balls.length, { wide, high } = room;
    this.#room = room;
    this.balls = bodies.map((body, i) => {
      const angle = (i / bodies.length) * 2 * Math.PI - 1.9;
      return Object.assign(this.balls.find(({ id }) => id === body.id) ?? { x: wide / 2 + Math.cos(angle) * body.r * 1.6, y: high / 2 + Math.sin(angle) * body.r * 1.6, vx: 0, vy: 0, size: first ? body.r : 0 }, body);
    });
    if (this.#held && !this.balls.includes(this.#held.ball)) this.#held = undefined;
    this.#wake();
    if (first) this.settle();
  }
  /** Takes one along, to a place, as far as the room goes. */
  hold(id: string, x: number, y: number) {
    const ball = this.balls.find((one) => one.id === id), { wide, high, name } = this.#room;
    if (!ball) return;
    const within = (at: number, all: number) => Math.max(ball.r, Math.min(all - ball.r, at));
    this.#held = { ball, x: within(x, wide), y: within(y, high - name) };
    this.#wake();
  }
  drop() { this.#held = undefined; this.#wake(); }
  /** Goes on by so many seconds. Gives back whether there is more to come. */
  step(seconds: number) {
    this.#owed = Math.min(this.#owed + seconds, 0.1);
    for (; this.#owed >= DT && !this.asleep; this.#owed -= DT) this.#move();
    return !this.asleep;
  }
  /** Straight to where they end up. */
  settle() { for (let i = 0; i < 1200 && !this.asleep; i++) this.#move(); }

  #wake() { this.asleep = !this.balls.length; this.#still = this.#awake = 0; }
  #move() {
    const { balls } = this, { wide, high, name, gap } = this.#room, held = this.#held;
    for (const ball of balls) {
      ball.size += (ball.r - ball.size) * GROW;
      if (ball === held?.ball) continue;
      // To the middle, and back in from where the room ends.
      const past = (from: number, to: number) => Math.max(0, from) - Math.max(0, to);
      ball.vx += ((wide / 2 - ball.x) * GATHER + past(ball.size - ball.x, ball.x + ball.size - wide) * PUSH) * DT;
      ball.vy += (((high - name) / 2 - ball.y) * GATHER + past(ball.size - ball.y, ball.y + ball.size + name - high) * PUSH) * DT;
    }
    balls.forEach((one, i) => balls.slice(i + 1).forEach((other) => {
      const dx = other.x - one.x, dy = other.y - one.y, far = Math.hypot(dx, dy) || 1, over = one.size + other.size + gap + name * Math.sqrt(Math.abs(dy) / far) - far;
      if (over <= 0) return;
      const nx = dx / far, ny = dy / far, all = one.size ** 2 + other.size ** 2 || 1, mine = other === held?.ball ? 1 : one === held?.ball ? 0 : other.size ** 2 / all, near = (other.vx - one.vx) * nx + (other.vy - one.vy) * ny;
      // It eases in as they meet, and takes the speed out of the meeting instead of giving it back.
      const force = Math.max(0, over * PUSH - near * DAMP * Math.min(1, over / 12)) * DT;
      one.vx -= nx * force * mine; one.vy -= ny * force * mine;
      other.vx += nx * force * (1 - mine); other.vy += ny * force * (1 - mine);
    }));
    let fastest = 0;
    for (const ball of balls) {
      if (ball === held?.ball) { const share = 1 - Math.exp(-26 * DT); ball.vx = ball.vy = 0; ball.x += (held.x - ball.x) * share; ball.y += (held.y - ball.y) * share; }
      else { const slow = Math.exp(-DRAG * DT); ball.vx *= slow; ball.vy *= slow; ball.x += ball.vx * DT; ball.y += ball.vy * DT; }
      fastest = Math.max(fastest, Math.hypot(ball.vx, ball.vy), Math.abs(ball.r - ball.size) * 4);
    }
    // A tight group can creep for a long time, so the longer it takes, the sooner it counts as still.
    this.#awake += DT;
    this.#still = !held && fastest < 1.5 + Math.max(0, this.#awake - 2) * 3 ? this.#still + DT : 0;
    if (this.#still > 0.35) { for (const ball of balls) { ball.vx = ball.vy = 0; ball.size = ball.r; } this.asleep = true; }
  }
}
