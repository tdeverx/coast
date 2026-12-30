import type { Radii, Rect, Shape } from "../protocol";
import { clamp, fitRadii, fromBox, scaleRadii } from "../core/geometry";
import { springSet, springTo, type SpringParams } from "../core/spring";
import { press as config } from "./constants";
import { carries, characterOf, createGive, fastest, snaps, touch, type Character } from "./physics";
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
  /**
   * Coast: something else takes hold of it, like the thread of glass that pulls away from it: it gives that way and stretches along, as under
   * a finger. In px per second, and it goes just as far as a push of that speed. A hand that is on it goes first.
   * `as` is the size of what sets it off: it then gives exactly as that does, and not as something of its own size.
   */
  pull(x: number, y: number, as?: Size): void;
  /** Coast: and that lets go. It springs back from where it is with the speed it has, as after a press. */
  letGo(as?: Size): void;
  /** Coast: it gets a speed, in px per second, goes along and springs back as after a press. Its own speed stretches it. `hit` by something, it is squashed first. */
  push(x: number, y: number, hit?: boolean, as?: Size): void;
  advance(dt: number): PressFrame;
  readonly pressed: boolean;
  /** Changes whenever input changes where the motion is heading. */
  readonly revision: number;
  /** Remember the motion as it is; the returned function puts it back (see `forecast`). */
  save(): () => void;
}

// FlexInteraction's automatic variant. The numbers and what size does to them are the touch preset (physics.ts).
function flexSize(width: number, height: number) {
  const long = Math.max(width, height), like = characterOf(touch, width, height);
  return { ...like, scale: long > 0 ? 1 + like.far / long : 1, threshold: like.stiff };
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
  const give = createGive({ growth: 1, x: 0, y: 0, strain: 0, light: 0 });
  const { growth, x, y, strain, light } = give.springs;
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
    const spring = active ? spec.hold : back;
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
    give.pull({ growth: active ? (options.scale ?? spec.scale) : rest(), x: dx * width, y: dy * height, strain: Math.abs(dx) - Math.abs(dy) }, spring);
    // Coast: the last of it is less than a step of a colour.
    springTo(light, Number(active), { response: active ? 0.1 : 0.5, dampingRatio: 1, rest: { displacement: 0.002, speed: 0.05 } });
  }
  /** A force from outside, never more than takes it as far as a press would, also when several arrive together. */
  function force(vx: number, vy: number, { width: w, height: h }: Size) {
    const like = characterOf(touch, w, h), long = Math.max(w, h), most = fastest(like), share = Math.min(1, most / (Math.hypot(vx, vy) || 1));
    return { like, most, long, x: vx * share, y: vy * share, strain: ((Math.abs(vx) - Math.abs(vy)) * share) / long / 2 };
  }
  /** Whoever held it lets go, and it goes back on that spring. */
  function loose(back: SpringParams) {
    sampled = true;
    target(false, origin, back);
  }
  /** The further it was pulled, the harder it goes back, never faster than a push makes it. A finger and a thread let go alike. */
  function snap({ width: w, height: h }: Size, like: Character) {
    const long = Math.max(1, w, h), back = snaps(Math.hypot(x.value / Math.max(1, w), y.value / Math.max(1, h)) * like.stiff, like.release), most = fastest(like);
    give.push('x', -x.value * back, most);
    give.push('y', -y.value * back, most);
    give.push('strain', -strain.value * back, most / long / 2);
  }
  return {
    get pressed() {
      return held;
    },
    get revision() {
      return revision;
    },
    save() {
      const springs = give.save();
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
      if (sampled && !reduced()) snap({ width, height }, spec);
    },
    hover(on) {
      if (raised === on) return;
      raised = on;
      if (held) return;
      revision += 1;
      sampled = true;
      springTo(growth, rest(), on ? config.raise : config.drop);
    },
    pull(vx, vy, as = { width, height }) {
      if (held || reduced() || !Math.max(as.width, as.height)) return;
      revision += 1;
      sampled = true;
      const by = force(vx, vy, as), far = carries(by.like.release);
      give.pull({ x: by.x * far, y: by.y * far, strain: by.strain * far }, by.like.hold);
    },
    letGo(as = { width, height }) {
      if (held || reduced()) return;
      revision += 1;
      const like = characterOf(touch, as.width, as.height);
      loose(like.release);
      snap(as, like);
    },
    push(vx, vy, hit = false, as = { width, height }) {
      if (reduced() || !Math.max(as.width, as.height) || !(vx || vy)) return;
      revision += 1;
      const by = force(vx, vy, as);
      if (!held) loose(by.like.release);
      give.push('x', by.x, by.most);
      give.push('y', by.y, by.most);
      give.push('strain', hit ? -by.strain : by.strain, by.most / by.long / 2);
    },
    advance(dt) {
      if (reduced()) {
        give.rest();
        springSet(light, Number(held));
      } else {
        give.step(dt);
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
        moving: give.moving,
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
