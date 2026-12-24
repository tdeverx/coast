import type { Radii, Rect, Shape } from "../protocol";
import { clamp, fitRadii, fromBox, scaleRadii } from "../core/geometry";
import { createSpring, saveSprings, springSet, springTo, stepSpring, type Spring } from "../core/spring";
import { press as config } from "./constants";
import { shape } from "./shape";

export interface PressOptions {
  /** Scale at full press. Default: from the button's dimensions. */
  readonly scale?: number;
  /** Limit the pull on actions sharing a larger surface. */
  readonly pullLimit?: number;
  readonly reducedMotion?: () => boolean;
}

export interface PressFrame {
  readonly body: Rect;
  readonly scale: number;
  /** Corner scale including the pull. Defaults to the uniform press scale. */
  readonly radiusScale?: number;
  readonly light: number;
  readonly moving: boolean;
}

interface Size { width: number; height: number }

export interface PressMachine {
  /** The button's own size, in its px. */
  size(width: number, height: number): void;
  /** Coast: answer as something of this size does, so what grows and shrinks under the hand lifts by the same px throughout. Left out, as its own size. */
  like(size?: Size): void;
  press(point?: { x: number; y: number }): void;
  /** Where the finger is now, in the button's px. */
  move(point: { x: number; y: number }): void;
  release(): void;
  /** Coast: lifts it while a pointer is over it. It stays up through a press and drops when the pointer leaves. */
  hover(on: boolean): void;
  /** Hand it a push, in px per second: it goes along and springs back as after a press. Pulled it stretches that way, `hit` it is squashed.
   *  `as` is the size of what carries it along: it then bounces exactly as that does, and not as something of its own size. */
  nudge(x: number, y: number, hit?: boolean, as?: { width: number; height: number }): void;
  advance(dt: number): PressFrame;
  readonly pressed: boolean;
  /** Changes whenever input changes where the motion is heading. */
  readonly revision: number;
  /** Remember the motion as it is; the returned function puts it back (see `forecast`). */
  save(): () => void;
}

// FlexInteraction's automatic variant interpolates lift by the short side,
// spring response by the long side. Compact buttons use the ultra-small preset.
function flexSize(width: number, height: number) {
  const long = Math.max(width, height);
  const compact = long < 120;
  const t = compact ? 0 : clamp((Math.min(width, height) - 44) / 116, 0, 1);
  const spring = compact ? 0 : clamp((long - 44) / 116, 0, 1);
  return {
    scale: long > 0 ? 1 + (16 - 12 * t) / long : 1,
    threshold: compact ? 2000 : 6000 + 18000 * t,
    tracking: { response: 0.262 + 0.052 * spring, dampingRatio: 0.625 },
    release: { response: 0.4 - 0.04 * spring, dampingRatio: 0.375 + 0.225 * spring },
  };
}

export function pressScale(width: number, height = 0): number {
  return flexSize(width, height).scale;
}

/** Farthest vertical edge of a centred shape carried by a pressing platter, from its centre. */
export function pressedHalfHeight(width: number, height: number, half: number, travel: number) {
  const { scale, threshold } = flexSize(width, height);
  const pull = (length: number) =>
    Math.min(config.pullLimit / Math.max(1, length), travel / threshold);
  const dy = pull(height);
  // A tracking step overshoots by 8.1% (damping .625). Leave 25% for a full
  // reversal and recoil. Strain can also rebound from a horizontal pull.
  const sy = 1 + 1.25 * (scale - 1 + dy) + 0.25 * pull(width);
  // The press scales the translation as well as the shape.
  return (half + 1.25 * dy * height) * sy;
}

export function createPressMachine(options: PressOptions = {}): PressMachine {
  let width = 0,
    height = 0;
  let spec = flexSize(width, height);
  let held = false,
    sampled = false,
    raised = false;
  let origin = { x: 0, y: 0 };
  let revision = 0;
  const growth = createSpring(1);
  const x = createSpring(),
    y = createSpring(),
    strain = createSpring(),
    light = createSpring();
  const channels = [growth, x, y, strain, light];
  let as: Size | undefined;
  const limit = () => options.pullLimit ?? config.pullLimit;
  /** The spec of its size, or of the size it answers as, with the lift that has in px. */
  const fit = () => {
    if (!as) return flexSize(width, height);
    const like = flexSize(as.width, as.height), long = Math.max(as.width, as.height);
    return { ...like, scale: 1 + ((like.scale - 1) * long) / Math.max(1, width, height) };
  };
  const reduced = () => options.reducedMotion?.() ?? false;
  const rest = () => (raised ? 1 + Math.min(spec.scale - 1, config.hover) : 1);
  function target(active: boolean, point = origin, back = spec.release) {
    const spring = active ? spec.tracking : back;
    function amount(p: number, start: number, length: number) {
      const travel = p - start;
      const inside = clamp(p, 0, length) - clamp(start, 0, length);
      return (
        Math.sign(travel) *
        Math.min(
          limit() / Math.max(1, length),
          (Math.abs(travel) - 0.75 * Math.abs(inside)) / spec.threshold,
        )
      );
    }
    const dx = amount(point.x, origin.x, width);
    const dy = amount(point.y, origin.y, height);
    springTo(growth, active ? (options.scale ?? spec.scale) : rest(), spring);
    springTo(x, dx * width, spring);
    springTo(y, dy * height, spring);
    springTo(strain, Math.abs(dx) - Math.abs(dy), spring);
    springTo(light, Number(active), { response: active ? 0.1 : 0.5, dampingRatio: 1 });
  }
  return {
    get pressed() {
      return held;
    },
    get revision() {
      return revision;
    },
    save() {
      const springs = saveSprings(channels);
      const before = sampled;
      return () => {
        springs();
        sampled = before;
      };
    },
    size(w, h) {
      if (width === w && height === h) return;
      revision += 1;
      width = w;
      height = h;
      spec = fit();
      if (held) target(true);
      else if (raised) springTo(growth, rest(), config.raise);
    },
    like(size) {
      as = size;
      spec = fit();
    },
    press(point) {
      revision += 1;
      origin = point ?? { x: width / 2, y: height / 2 };
      sampled = false;
      held = true;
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
    nudge(vx, vy, hit = false, as = { width, height }) {
      const like = flexSize(as.width, as.height);
      const long = Math.max(as.width, as.height), speed = Math.hypot(vx, vy);
      if (!long || !speed || reduced()) return;
      revision += 1;
      if (!held) {
        sampled = true;
        target(false, origin, like.release);
      }
      // Never further than a press would take it, also when several arrive together.
      const most = ((like.scale - 1) * long * 2 * Math.PI) / like.release.response;
      const kick = (s: Spring, by: number, limit: number) => {
        s.velocity = clamp(s.velocity + by, -limit, limit);
        s.active = true;
      };
      const share = Math.min(1, most / speed);
      kick(x, vx * share, most);
      kick(y, vy * share, most);
      kick(strain, ((hit ? -1 : 1) * (Math.abs(vx) - Math.abs(vy)) * share) / long / 2, most / long / 2);
    },
    advance(dt) {
      if (reduced()) {
        for (const s of channels) springSet(s, s === growth ? 1 : s === light ? Number(held) : 0);
      } else {
        for (const s of channels) stepSpring(s, dt);
        if (!sampled && dt > 0) {
          sampled = true;
          if (!held && light.target) target(false);
        }
      }
      // Measure the tail in screen pixels so the focus ring and the worker
      // return to rest together, even on a large surface.
      if (!held && sampled) {
        const extent = Math.max(width, height);
        for (const axis of [x, y, growth, strain]) {
          const unit = axis === x || axis === y ? 1 : extent;
          if (
            Math.abs(axis.value - axis.target) * unit < 0.01 &&
            Math.abs(axis.velocity) * unit < 0.2
          )
            springSet(axis, axis.target);
        }
      }
      const scale = growth.value;
      const sx = Math.max(0.01, scale + strain.value);
      const sy = Math.max(0.01, scale - strain.value);
      const body = fromBox({
        x: width / 2 + x.value * sx,
        y: height / 2 + y.value * sy,
        width: width * sx,
        height: height * sy,
      });
      const short = Math.min(width, height);
      return {
        body,
        scale,
        radiusScale: short > 0 ? Math.min(body.width, body.height) / short : 1,
        light: light.value,
        moving: channels.some((s) => s.active),
      };
    },
  };
}

/** Scale the resting corners with the stretched body, keeping adjacent corners within each edge. */
export const pressShapes = (frame: PressFrame, radii: Radii): Shape[] => [
  shape(
    "body",
    frame.body,
    fitRadii(scaleRadii(radii, frame.radiusScale ?? frame.scale), frame.body),
    {
      light: frame.light,
      stretchLabels: true,
    },
  ),
];
