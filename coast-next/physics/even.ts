// One touch for glass of every size. A stand-in for vendor/motion/press.ts, only for this page.
//
// Two rules, and nothing asks what size a piece is before it picks a spring:
//  1. One spring down and one back. They are the ones the pill has today, as those were tuned by eye.
//  2. How far it goes is in px. Lifted, every piece moves its edges about as far.
import { clamp, fromBox } from '../../coastal/materials/liquid-glass/vendor/core/geometry';
import { createSpring, saveSprings, springSet, springTo, stepSpring, type Spring } from '../../coastal/materials/liquid-glass/vendor/core/spring';
import { press as config } from '../../coastal/materials/liquid-glass/vendor/motion/constants';
import type { PressFrame, PressMachine, PressOptions } from '../../coastal/materials/liquid-glass/vendor/motion/press';

export const even = {
  down: { response: 0.314, dampingRatio: 0.625 }, back: { response: 0.36, dampingRatio: 0.6 },
  /** How far each edge moves out for something a row high (60). Pointed at is half of it. */
  press: 4, hover: 0.5,
  /** A little less for smaller and a little more for larger glass: twice as high goes 1.23 times as far. */
  ease: 0.3, row: 60,
  /** A pull: how much of it is followed at first, and where it ends, in px. What gets longer gets this much narrower. */
  follow: 0.06, end: 14, narrow: 0.35,
  /** The fastest a split or join can push, in px per second: about 6 px of bounce. */
  push: 220,
} as const;

/** How far every edge goes when it is pressed, in px. */
export const reach = (width: number, height: number) => even.press * (Math.max(1, Math.min(width, height)) / even.row) ** even.ease;

/** `shape`: it keeps its proportions, and its edges go that far on average. Otherwise each edge goes just that far. */
export function createEvenMachine(shape: () => boolean, options: PressOptions = {}): PressMachine {
  let width = 0, height = 0, held = false, sampled = false, raised = false, revision = 0;
  let origin = { x: 0, y: 0 };
  // Growth is a share of a full press, the others are px: where the middle is, and how much longer it is.
  const growth = createSpring(), x = createSpring(), y = createSpring(), wide = createSpring(), high = createSpring(), light = createSpring();
  const channels = [growth, x, y, wide, high, light];
  const reduced = () => options.reducedMotion?.() ?? false;
  const rest = () => (raised ? even.hover : 0);
  function target(active: boolean, point = origin) {
    const spring = active ? even.down : even.back, end = Math.min(even.end * Math.min(1, reach(width, height) / even.press), options.pullLimit ?? Infinity);
    const amount = (p: number, start: number, length: number) => {
      const travel = p - start, inside = clamp(p, 0, length) - clamp(start, 0, length);
      const far = Math.max(0, Math.abs(travel) - 0.75 * Math.abs(inside));
      return Math.sign(travel) * end * Math.tanh((far * even.follow) / end);
    };
    const dx = amount(point.x, origin.x, width), dy = amount(point.y, origin.y, height);
    springTo(growth, active ? 1 : rest(), spring);
    springTo(x, dx, spring);
    springTo(y, dy, spring);
    springTo(wide, Math.abs(dx) - even.narrow * Math.abs(dy), spring);
    springTo(high, Math.abs(dy) - even.narrow * Math.abs(dx), spring);
    springTo(light, Number(active), { response: active ? 0.1 : 0.5, dampingRatio: 1 });
  }
  return {
    get pressed() { return held; },
    get revision() { return revision; },
    save() {
      const springs = saveSprings(channels), before = sampled;
      return () => { springs(); sampled = before; };
    },
    size(w, h) {
      if (width === w && height === h) return;
      revision += 1;
      width = w; height = h;
      if (held) target(true);
    },
    // Nothing goes by its size any more, so nothing has to say it is another one.
    like() {},
    press(point) {
      revision += 1;
      origin = point ?? { x: width / 2, y: height / 2 };
      sampled = false; held = true;
      target(true);
    },
    move(point) {
      if (!held || reduced()) return;
      revision += 1;
      target(true, point);
    },
    release() {
      if (!held) return;
      revision += 1;
      held = false;
      if (sampled || reduced()) target(false);
    },
    hover(on) {
      if (raised === on) return;
      raised = on;
      if (held) return;
      revision += 1;
      sampled = true;
      springTo(growth, rest(), on ? config.raise : config.drop);
    },
    nudge(vx, vy, hit = false) {
      const speed = Math.hypot(vx, vy);
      if (!speed || reduced()) return;
      revision += 1;
      if (!held) { sampled = true; target(false); }
      const kick = (s: Spring, by: number) => { s.velocity = clamp(s.velocity + by, -even.push, even.push); s.active = true; };
      const share = Math.min(1, even.push / speed), way = (hit ? -0.5 : 0.5) * share, ax = Math.abs(vx), ay = Math.abs(vy);
      kick(x, vx * share);
      kick(y, vy * share);
      kick(wide, way * (ax - even.narrow * ay));
      kick(high, way * (ay - even.narrow * ax));
    },
    advance(dt) {
      if (reduced()) for (const s of channels) springSet(s, s === light ? Number(held) : 0);
      else {
        for (const s of channels) stepSpring(s, dt);
        if (!sampled && dt > 0) {
          sampled = true;
          if (!held && light.target) target(false);
        }
      }
      if (!held && sampled) for (const s of [growth, x, y, wide, high]) if (Math.abs(s.value - s.target) < 0.01 && Math.abs(s.velocity) < 0.2) springSet(s, s.target);
      const out = 2 * reach(width, height) * growth.value, all = (2 * out) / Math.max(1, width + height);
      const w = Math.max(1, width + (shape() ? width * all : out) + wide.value), h = Math.max(1, height + (shape() ? height * all : out) + high.value);
      const body = fromBox({ x: width / 2 + x.value, y: height / 2 + y.value, width: w, height: h });
      const short = Math.min(width, height);
      return { body, scale: 1 + all, radiusScale: short > 0 ? Math.min(w, h) / short : 1, light: light.value, moving: channels.some((s) => s.active) } satisfies PressFrame;
    },
  };
}
