import type { EffectInk } from '../../coastal';
import type { Rgb } from '../../coastal/effects/loose';
import type { Landing } from '../../coastal/effects/ledges';
import type { Cover } from '../../coastal/effects/marks';
import type { Ledge } from '../../coastal/effects/weather';
import { Frost } from './frost';
import type { All, ItemName, Values } from './layers';
import { between, clamp, noise, smooth } from './noise';
import { Rope } from './rope';

/**
 * Rough versions of what the kit does not have yet, all on one canvas, to see whether an idea is any good. Not for the app:
 * what stays is made properly in the kit.
 */
type Piece = { of: 'leaves' | 'confetti'; x: number; y: number; vx: number; vy: number; depth: number; size: number; ink: EffectInk; flip: number; flips: number; turn: number; turns: number; sway: number; on?: Ledge | 'foot'; u: number; rest: number };
type Bead = { u: number; v: number; r: number; to: number; speed: number };
type Dressed = { frost?: Frost; beads: Bead[]; grown: number; snow?: Float32Array; rope?: Rope; hung?: string };
const NAMES = ['light', 'leaves', 'confetti', 'frost', 'drops', 'settled', 'lights'] as const;
const STEP = 5;

export class Sketch implements Landing {
  now = 0; width = 0; height = 0;
  ledges = new Map<unknown, Ledge>();
  place(ledge: Ledge, box: Ledge['box']) { ledge.box = box; }
  set!: All;
  #here = Object.fromEntries(NAMES.map((name) => [name, 0])) as Record<ItemName, number>;
  #pieces: Piece[] = [];
  #dressed = new Map<Ledge, Dressed>();
  #swags: Rope[] = []; #swagged = '';
  #next = { leaves: 1, confetti: 0.6 }; #gust = 0; #due = { leaves: 0, confetti: 0 };
  #pointer = { x: 0, y: 0, there: 0, seen: false };
  #sprites = new Map<string, HTMLCanvasElement>();
  #low = document.createElement('canvas');
  constructor(private context: CanvasRenderingContext2D, private inks: Record<EffectInk, Rgb>) {}

  #css = (ink: EffectInk, alpha = 1, by = 1) => `rgb(${this.inks[ink].map((part) => Math.round(255 * clamp(part * by))).join(' ')} / ${alpha})`;
  #sprite(name: string, size: number, draw: (context: CanvasRenderingContext2D) => void) {
    let one = this.#sprites.get(name);
    if (!one) { one = document.createElement('canvas'); one.width = one.height = size; const context = one.getContext('2d')!; context.translate(size / 2, size / 2); draw(context); this.#sprites.set(name, one); }
    return one;
  }

  move(x: number, y: number, vx: number, vy: number) {
    this.#pointer.x = x; this.#pointer.y = y; this.#pointer.seen = true;
    const { set } = this, fast = Math.hypot(vx, vy);
    for (const piece of this.#pieces) if (set[piece.of].reacts) {
      const far = Math.hypot(piece.x - x, piece.y - y) / 80;
      if (far > 1 || fast < 60) continue;
      if (piece.on) { piece.on = undefined; piece.rest = 0; piece.vy = -between(60, 180); }
      piece.vx += clamp(vx, -900, 900) * 0.3 * (1 - far); piece.vy += clamp(vy, -900, 900) * 0.3 * (1 - far); piece.flips += (1 - far) * 4;
    }
    if (set.lights.reacts) { for (const rope of this.#swags) rope.push(x, y, clamp(vx, -900, 900), clamp(vy, -900, 900)); }
    for (const [{ box }, one] of this.#dressed) {
      if (set.lights.reacts) one.rope?.push(x, y, clamp(vx, -900, 900), clamp(vy, -900, 900));
      const u = x - box.x, v = y - box.y;
      if (u < -50 || v < -50 || u > box.width + 50 || v > box.height + 50) continue;
      if (set.frost.reacts) one.frost?.melt(u, v);
      if (set.drops.reacts) one.beads = one.beads.filter((bead) => Math.hypot(bead.u - u, bead.v - v) > 26);
      if (set.settled.reacts && one.snow && Math.abs(v) < 34) one.snow.forEach((high, i, all) => { const far = Math.abs(i * STEP - u) / 34; if (far < 1) all[i] = high * (0.25 + 0.75 * far); });
    }
  }
  leave() { this.#pointer.seen = false; }

  step(dt: number, blown: (wind: number) => number) {
    this.now += dt;
    for (const name of NAMES) this.#here[name] = clamp(this.#here[name] + (this.set[name].on ? dt / 1.2 : -dt / 0.9));
    this.#pointer.there += ((this.#pointer.seen ? 1 : 0) - this.#pointer.there) * Math.min(1, dt * 4);
    this.#gust = Math.max(0, this.#gust - dt / 2.4);
    for (const of of ['leaves', 'confetti'] as const) this.#send(of, this.set[of], dt, blown(this.set[of].wind));
    this.#fly(dt, blown);
    this.#dress(dt, blown(this.set.lights.wind));
  }

  #piece(of: Piece['of'], x: number, y: number, vx: number, vy: number) {
    const { colours } = this.set[of], depth = Math.random();
    this.#pieces.push({ of, x, y, vx, vy, depth, size: (of === 'leaves' ? between(15, 24) : between(6, 10)) * (0.6 + 0.6 * depth), ink: colours[Math.floor(Math.random() * colours.length)] ?? 'gold', flip: between(0, 6.28), flips: of === 'leaves' ? between(1, 2.6) : between(5, 11), turn: between(0, 6.28), turns: between(-1.4, 1.4), sway: between(0, 6.28), u: 0, rest: 0 });
  }
  #send(of: Piece['of'], { on, amount, timing }: Values, dt: number, wind: number) {
    if (!on || !this.width) return;
    const much = amount / 100, { width, height } = this;
    const fall = (many: number) => { this.#due[of] += many; while (this.#due[of] > 1) { this.#due[of]--; const back = (wind * height) / 95; this.#piece(of, between(Math.min(0, -back), width + Math.max(0, -back)), -30, wind, 60); } };
    if (timing === 'steady') return fall(dt * much * (of === 'leaves' ? 11 : 60) * (width / 1200));
    this.#next[of] -= dt;
    if (of === 'leaves') {
      if (this.#next.leaves < 0) { this.#next.leaves = between(5, 8); this.#gust = 1; }
      if (this.#gust > 0.35) for (let i = 0; i < 1 + much * 2; i++) if (Math.random() < dt * 26 * much) this.#piece(of, wind < 0 ? width + 30 : -30, between(-0.1, 0.75) * height, Math.sign(wind || 1) * between(300, 620), between(-60, 60));
      return;
    }
    if (this.#next.confetti > 0) return;
    this.#next.confetti = between(4.5, 7);
    for (const [x, way] of [[0.02, 1], [0.98, -1]] as const) for (let i = 0; i < 20 + 150 * much; i++) { const turn = between(0.18, 0.62), speed = between(0.75, 1.9) * height; this.#piece(of, x * width, height + 10, way * Math.sin(turn) * speed, -Math.cos(turn) * speed); }
  }

  #fly(dt: number, blown: (wind: number) => number) {
    const { height, width } = this, winds = { leaves: blown(this.set.leaves.wind), confetti: blown(this.set.confetti.wind) }, open = [...this.ledges.values()].filter(({ dry, box }) => !dry && box.width > 30 && box.width < 0.9 * width && box.y > 0 && box.y < height), lying = new Map<Ledge | 'foot', Piece[]>();
    const slow = Math.min(dt, 0.05);
    for (const piece of this.#pieces) {
      const set = this.set[piece.of];
      if (piece.on) {
        const { on } = piece;
        piece.rest += dt;
        if (!set.on || !set.builds || (on !== 'foot' && (on.dry || ![...this.ledges.values()].includes(on)))) { if (Math.random() < dt * 3) { piece.on = undefined; piece.rest = -1; } }
        if (piece.on && on !== 'foot') { piece.x = on.box.x + piece.u * on.box.width; piece.y = on.box.y - 2 - piece.depth * 3; }
        if (piece.on) { const all = lying.get(on) ?? []; all.push(piece); lying.set(on, all); }
        continue;
      }
      const leaf = piece.of === 'leaves', far = 0.55 + 0.6 * piece.depth, was = piece.y, k = leaf ? 1.5 : 1.7;
      piece.sway += slow * (leaf ? 1.9 : 3.1);
      const side = (winds[piece.of] + (leaf ? Math.sign(winds.leaves || 1) * 340 * this.#gust * (set.timing === 'bursts' ? 1 : 0) : 0)) * far + Math.sin(piece.sway) * (leaf ? 70 : 34), down = (leaf ? 74 + 46 * Math.cos(2 * piece.sway) : 130) * far;
      piece.vx += (side - piece.vx) * k * slow; piece.vy += (down - piece.vy) * k * slow;
      piece.x += piece.vx * slow; piece.y += piece.vy * slow;
      piece.flip += piece.flips * slow; piece.flips += ((leaf ? 1.8 : 7) - piece.flips) * slow; piece.turn += piece.turns * slow + (leaf ? Math.cos(piece.sway) * slow : 0);
      if (piece.rest < 0 || piece.depth < 0.45 || piece.vy < 0) continue;
      for (const ledge of open) {
        const { box } = ledge;
        if (was > box.y || piece.y < box.y || piece.x < box.x + 6 || piece.x > box.x + box.width - 6) continue;
        if (set.builds && Math.random() < 0.7) { piece.on = ledge; piece.u = (piece.x - box.x) / box.width; piece.rest = 0; piece.turn = between(-0.5, 0.5); }
        else if (set.reacts && Math.random() < 0.6) { piece.y = box.y - 1; piece.vy *= -0.45; piece.vx += between(-50, 50); }
        break;
      }
      if (!piece.on && set.builds && piece.y > height - 5) { piece.on = 'foot'; piece.y = height - between(1, 12); piece.rest = 0; piece.turn = between(-0.6, 0.6); }
    }
    // Only so many lie anywhere. The one that has been there longest goes on its way.
    for (const [on, all] of lying) { const most = (on === 'foot' ? width / 6 : on.box.width / 7) * (0.3 + this.set[all[0]!.of].amount / 100); if (all.length > most) { const one = all[0]!; one.on = undefined; one.rest = -1; } }
    this.#pieces = this.#pieces.filter(({ x, y, on }) => on || (y < height + 40 && x > -400 && x < width + 400)).slice(-1400);
  }

  /** What can wear something: all that has a body, but not what is as wide as the screen. */
  #wears = () => [...this.ledges.values()].filter(({ box, share }) => share > 0.3 && box.width > 24 && box.width < 0.9 * this.width && box.y < this.height + 60 && box.y + box.height > -60 && box.x < this.width && box.x + box.width > 0);
  #dress(dt: number, wind: number) {
    const { frost, drops, settled, lights } = this.set, here = this.#here, there = new Set(this.ledges.values()), seconds = this.now;
    for (const ledge of this.#dressed.keys()) if (!there.has(ledge)) this.#dressed.delete(ledge);
    const gap = Math.round(46 - 26 * (lights.amount / 100));
    for (const ledge of this.#wears()) {
      const { box } = ledge;
      let one = this.#dressed.get(ledge);
      if (!one) this.#dressed.set(ledge, (one = { beads: [], grown: 0 }));
      if (here.frost) {
        const wide = Math.round(box.width), high = Math.round(box.height);
        // Lifted or pressed it is the same thing with the same ice.
        if (!one.frost || Math.abs(one.frost.width - wide) > 0.12 * wide || Math.abs(one.frost.height - high) > 0.12 * high) { const before = one.frost?.grown ?? 0; one.frost = new Frost(wide, high, ledge.seed); one.frost.grown = before; }
        one.frost.step(dt, frost.amount / 100, frost.builds);
      } else one.frost = undefined;
      if (here.drops) this.#bead(one, box, dt, drops); else one.beads = [];
      if (here.settled) {
        const many = Math.ceil(box.width / STEP) + 1, tall = (6 + 26 * (settled.amount / 100)) * Math.min(1, 0.25 + box.width / 200);
        if (!one.snow || Math.abs(one.snow.length - many) > 0.12 * many) one.snow = new Float32Array(many);
        const snow = one.snow;
        for (let i = 0; i < snow.length; i++) {
          const x = i * STEP, end = Math.min(x, (snow.length - 1) * STEP - x), to = tall * (0.45 + 0.75 * noise(x / 46 + ledge.seed * 3, 1)) * smooth(-2, Math.min(38, box.width / 3), end);
          snow[i] = settled.builds ? snow[i]! + (to - snow[i]!) * Math.min(1, dt * 0.22) : settled.reacts ? snow[i]! + (to - snow[i]!) * Math.min(1, dt * 2) : to;
        }
      } else one.snow = undefined;
      const hangs = here.lights && box.width > 110 && box.height > 140;
      if (hangs) {
        const key = `${gap} ${Math.round(box.width / 24)}`, inset = Math.min(14, ledge.corner * 0.6);
        if (one.hung !== key) { one.hung = key; one.rope = new Rope(box.x + inset, box.y + 3, box.x + box.width - inset, box.y + 3, Math.min(34, box.width * 0.13), gap, Math.floor(ledge.seed)); }
        one.rope!.step(dt, box.x + inset, box.y + 3, box.x + box.width - inset, box.y + 3, wind * 9, seconds);
      } else { one.rope = undefined; one.hung = undefined; }
    }
    if (here.lights) {
      const many = Math.max(2, Math.round(this.width / 300)), key = `${gap} ${this.width}`, wide = this.width / many;
      if (this.#swagged !== key) { this.#swagged = key; this.#swags = Array.from({ length: many }, (_, i) => new Rope(i * wide, -4, (i + 1) * wide, -4, 58, gap, i * 3)); }
      this.#swags.forEach((rope, i) => rope.step(dt, i * wide, -4, (i + 1) * wide, -4, wind * 9, seconds));
    } else { this.#swags = []; this.#swagged = ''; }
  }
  #bead(one: Dressed, box: Ledge['box'], dt: number, { amount, builds }: Values) {
    const most = Math.min(150, (box.width * box.height) / 620) * (0.15 + amount / 100);
    one.grown = builds ? Math.min(1, one.grown + dt / 14) : 1;
    const want = most * one.grown;
    if (one.beads.length < want) for (let i = 0; i < (builds ? 1 : 200) && one.beads.length < want; i++) if (!builds || Math.random() < dt * most * 0.25) { const to = 1.1 + 4.2 * Math.random() ** 2.4; one.beads.push({ u: between(3, box.width - 3), v: between(3, box.height - 3), r: builds ? 0.3 : to, to, speed: 0 }); }
    for (const bead of one.beads) {
      bead.r += (bead.to - bead.r) * Math.min(1, dt * 1.2);
      if (builds) bead.to += dt * 0.05 * bead.r;
      if (bead.r > 5.4) bead.speed = Math.min(190, bead.speed + dt * 130 * (0.4 + noise(bead.u, bead.v / 18)));
      if (!bead.speed) continue;
      bead.v += bead.speed * dt; bead.u += Math.sin(bead.v / 13 + bead.to) * dt * 7;
      for (const other of one.beads) if (other !== bead && other.r > 0 && Math.hypot(other.u - bead.u, other.v - bead.v) < bead.r + other.r) { bead.to = Math.min(7, bead.to + other.r * 0.12); other.r = -1; }
      if (Math.random() < dt * 9) { bead.to -= 0.12; one.beads.push({ u: bead.u + between(-1, 1), v: bead.v - bead.r - 2, r: 0.9, to: between(0.7, 1.4), speed: 0 }); }
    }
    one.beads = one.beads.filter((bead) => bead.r > 0 && bead.v < box.height - 2).slice(-220);
  }

  draw(page: Ledge[], covers: Cover[], density: number) {
    const { context, width, height } = this, here = this.#here, wide = Math.round(width * density), high = Math.round(height * density);
    if (context.canvas.width !== wide || context.canvas.height !== high) { context.canvas.width = wide; context.canvas.height = high; }
    context.setTransform(density, 0, 0, density, 0, 0); context.globalCompositeOperation = 'source-over'; context.globalAlpha = 1; context.clearRect(0, 0, width, height);
    if (here.light) this.#light(here.light);
    const cut = (boxes: Pick<Ledge, 'box' | 'corner' | 'share'>[], by: number) => {
      context.globalCompositeOperation = 'destination-out';
      for (const { box, corner, share } of boxes) { context.globalAlpha = by * share; context.beginPath(); context.roundRect(box.x, box.y, box.width, box.height, Math.min(corner, box.width / 2, box.height / 2)); context.fill(); }
      context.globalCompositeOperation = 'source-over'; context.globalAlpha = 1;
    };
    const things = page.filter(({ box }) => box.width < 0.9 * width), glass = covers.filter(({ to }) => !to);
    // The light itself is behind what stands on the page. A little of it falls on that too.
    if (here.light) cut(things, 0.75);
    this.#some((piece) => piece.depth < 0.45);
    if (this.#pieces.length) cut(things, here.light ? 0.6 : 1);
    this.#some((piece) => piece.depth >= 0.45);
    if (here.lights) { for (const rope of this.#swags) this.#rope(rope, here.lights); for (const { rope } of this.#dressed.values()) if (rope) this.#rope(rope, here.lights); }
    cut(glass, 0.95);
    for (const [ledge, one] of this.#dressed) this.#on(ledge, one, density);
  }
  #light(here: number) {
    const { width, height, now } = this, { amount, colours, reacts } = this.set.light, much = here * (amount / 100), low = this.#low, { x, y, there } = this.#pointer, lean = reacts ? there : 0;
    // Nothing in it is sharp, so few points do.
    const wide = Math.ceil(width / 6), high = Math.ceil(height / 6);
    if (low.width !== wide || low.height !== high) { low.width = wide; low.height = high; }
    const at = low.getContext('2d')!;
    at.setTransform(1 / 6, 0, 0, 1 / 6, 0, 0); at.globalCompositeOperation = 'source-over'; at.clearRect(0, 0, width, height);
    const dusk = at.createLinearGradient(0, 0, 0, height);
    dusk.addColorStop(0, `rgb(0 0 0 / ${0.1 * much})`); dusk.addColorStop(1, `rgb(0 0 0 / ${0.6 * much})`);
    at.fillStyle = dusk; at.fillRect(0, 0, width, height);
    const glow = (cx: number, cy: number, reach: number, ink: EffectInk, alpha: number) => {
      const fill = at.createRadialGradient(cx, cy, 0, cx, cy, reach);
      for (let i = 0; i <= 8; i++) fill.addColorStop(i / 8, this.#css(ink, alpha * (0.5 + 0.5 * Math.cos((Math.PI * i) / 8)) ** 1.4));
      at.fillStyle = fill; at.fillRect(0, 0, width, height);
    };
    colours.forEach((ink, i) => {
      const part = (i + 0.5) / colours.length, cx = width * (0.08 + 0.84 * part) + Math.sin(now * 0.11 + i * 2) * 0.06 * width, cy = height * (-0.06 + 0.07 * Math.sin(now * 0.17 + i));
      glow(cx + (x - cx) * 0.22 * lean, cy + (y - cy) * 0.22 * lean, Math.max(width, height) * (colours.length > 2 ? 0.5 : 0.66), ink, 0.78 * much);
      if (lean > 0.01 && !i) glow(x, y, 0.24 * Math.max(width, height), ink, 0.3 * much * lean);
    });
    this.context.imageSmoothingQuality = 'high'; this.context.drawImage(low, 0, 0, width, height);
  }
  #some(which: (piece: Piece) => boolean) {
    const { context } = this;
    for (const piece of this.#pieces) {
      if (!which(piece)) continue;
      const lies = !!piece.on, flat = lies ? 0.38 : Math.cos(piece.flip), light = lies ? 0.85 : 0.68 + 0.32 * Math.abs(Math.cos(piece.flip + 0.6));
      context.save(); context.translate(piece.x, piece.y); context.globalAlpha = 0.5 + 0.5 * piece.depth;
      if (piece.of === 'leaves') {
        context.rotate(lies ? piece.turn * 0.4 : piece.turn); context.scale(1, lies ? flat : (Math.abs(flat) < 0.12 ? 0.12 : flat));
        const leaf = this.#sprite(`leaf ${piece.ink} ${Math.round(light * 5)}`, 64, (at) => this.#leaf(at, piece.ink, Math.round(light * 5) / 5));
        context.drawImage(leaf, -piece.size, -piece.size, 2 * piece.size, 2 * piece.size);
      } else {
        context.rotate(piece.turn); context.scale(1, lies ? flat : flat || 0.05); context.fillStyle = this.#css(piece.ink, 1, light + (Math.abs(flat) > 0.93 && !lies ? 0.4 : 0));
        context.fillRect(-piece.size / 2, -piece.size * 0.32, piece.size, piece.size * 0.64);
      }
      context.restore();
    }
  }
  #leaf(at: CanvasRenderingContext2D, ink: EffectInk, light: number) {
    const fill = at.createLinearGradient(-26, -8, 26, 10);
    fill.addColorStop(0, this.#css(ink, 1, 0.5 * light)); fill.addColorStop(0.55, this.#css(ink, 1, 0.82 * light)); fill.addColorStop(1, this.#css(ink, 1, light));
    at.fillStyle = fill; at.beginPath(); at.moveTo(-24, 0); at.bezierCurveTo(-13, -16, 8, -16, 26, 0); at.bezierCurveTo(8, 14, -13, 15, -24, 0); at.fill();
    at.strokeStyle = this.#css(ink, 0.9, 0.42 * light); at.lineWidth = 1.6; at.lineCap = 'round'; at.beginPath(); at.moveTo(-31, 3); at.quadraticCurveTo(-8, -1, 23, 0);
    for (const x of [-13, -3, 7]) { at.moveTo(x, 0); at.lineTo(x + 7, -8); at.moveTo(x, 0); at.lineTo(x + 7, 7); }
    at.stroke();
  }
  #rope(rope: Rope, here: number) {
    const { context, now } = this, { colours, timing } = this.set.lights, { points } = rope;
    context.globalAlpha = here; context.strokeStyle = 'rgb(92 104 100)'; context.lineWidth = 1.4; context.beginPath(); context.moveTo(points[0]!.x, points[0]!.y);
    for (const { x, y } of points) context.lineTo(x, y);
    context.stroke();
    for (const bulb of rope.bulbs) {
      const { x, y } = rope.place(bulb.at), ink = colours[bulb.ink % colours.length] ?? 'gold', lit = timing === 'bursts' ? 0.12 + 0.88 * Math.max(0, Math.sin(now * 2.1 + bulb.beat)) ** 2 : 0.86 + 0.14 * Math.sin(now * 0.8 + bulb.beat);
      const glow = this.#sprite(`glow ${ink}`, 96, (at) => { const fill = at.createRadialGradient(0, 0, 0, 0, 0, 48); fill.addColorStop(0, this.#css(ink, 0.85)); fill.addColorStop(0.22, this.#css(ink, 0.34)); fill.addColorStop(0.55, this.#css(ink, 0.09)); fill.addColorStop(1, this.#css(ink, 0)); at.fillStyle = fill; at.fillRect(-48, -48, 96, 96); });
      const body = this.#sprite(`bulb ${ink}`, 48, (at) => {
        at.fillStyle = 'rgb(58 66 64)'; at.fillRect(-5, -17, 10, 8);
        const fill = at.createRadialGradient(-2, 1, 0, 0, 2, 14); fill.addColorStop(0, 'white'); fill.addColorStop(0.3, this.#css(ink, 1, 1.25)); fill.addColorStop(1, this.#css(ink, 1, 0.8));
        at.fillStyle = fill; at.beginPath(); at.moveTo(0, 18); at.bezierCurveTo(-13, 8, -10, -10, 0, -10); at.bezierCurveTo(10, -10, 13, 8, 0, 18); at.fill();
      });
      context.globalCompositeOperation = 'lighter'; context.globalAlpha = here * lit; context.drawImage(glow, x - 30, y - 24, 60, 60); context.globalCompositeOperation = 'source-over';
      context.globalAlpha = here * (0.4 + 0.6 * lit); context.drawImage(body, x - 9, y - 3, 18, 18);
    }
    context.globalAlpha = 1;
  }
  #on(ledge: Ledge, one: Dressed, density: number) {
    const { context } = this, { box, corner } = ledge, here = this.#here, round = Math.min(corner, box.width / 2, box.height / 2);
    if ((one.frost && here.frost) || (one.beads.length && here.drops)) {
      context.save(); context.beginPath(); context.roundRect(box.x, box.y, box.width, box.height, round); context.clip();
      if (one.frost) { context.globalAlpha = here.frost * ledge.share; context.imageSmoothingQuality = 'high'; context.drawImage(one.frost.canvas, box.x, box.y, box.width, box.height); }
      if (one.beads.length) {
        context.globalAlpha = here.drops * ledge.share;
        // Like a lens: what is over it is seen at its foot.
        const drop = this.#sprite('drop', 48, (at) => {
          const fill = at.createLinearGradient(0, -20, 0, 20); fill.addColorStop(0, 'rgb(0 6 14 / .5)'); fill.addColorStop(0.45, 'rgb(150 180 205 / .12)'); fill.addColorStop(1, 'rgb(240 248 255 / .62)');
          at.fillStyle = fill; at.beginPath(); at.arc(0, 0, 20, 0, 6.3); at.fill(); at.strokeStyle = 'rgb(0 8 16 / .28)'; at.lineWidth = 1.5; at.stroke();
          at.fillStyle = 'rgb(255 255 255 / .92)'; at.beginPath(); at.ellipse(-7, -9, 4.6, 3, -0.6, 0, 6.3); at.fill();
        });
        for (const { u, v, r, speed } of one.beads) { const s = (r * 24) / 20, long = 1 + Math.min(0.5, speed / 260); context.drawImage(drop, box.x + u - s, box.y + v - s * long, 2 * s, 2 * s * long); }
      }
      context.restore();
    }
    const { snow } = one;
    if (!snow || !here.settled) return;
    const last = snow.length - 1, x = (i: number) => box.x + (i / last) * box.width, down = (i: number) => { const near = Math.min(x(i) - box.x, box.x + box.width - x(i)); return near < round ? round - Math.sqrt(Math.max(0, round * round - (round - near) ** 2)) : 0; };
    const most = Math.max(...snow), fill = context.createLinearGradient(0, box.y - most, 0, box.y + 5);
    fill.addColorStop(0, 'rgb(255 255 255)'); fill.addColorStop(0.6, 'rgb(232 240 252)'); fill.addColorStop(1, 'rgb(168 190 222)');
    context.save(); context.globalAlpha = here.settled * ledge.share; context.fillStyle = fill; context.lineWidth = 1 / density; context.beginPath(); context.moveTo(x(0), box.y + down(0));
    for (let i = 0; i <= last; i++) context.lineTo(x(i), box.y + down(i) - snow[i]!);
    // It hangs over the edge a little.
    for (let i = last; i >= 0; i--) context.lineTo(x(i), box.y + down(i) + Math.min(4, snow[i]! * (0.15 + 0.25 * noise(i / 3 + ledge.seed, 5))));
    context.fill(); context.restore();
  }
}
