import { saveSprings, stepSpring, type Spring } from "../../core/spring";
import { glide, type GlidePlan, type GlideStyle } from "./glide";

/** Longest motion looked ahead at once, seconds. Longer ones are continued from where they got to. */
const horizon = 1.2;
const tick = glide.tickMs / 1000;

/**
 * The frames `machine` will show if nothing else happens to it, 1/120 s apart, the last one at
 * rest. The machine itself ends as it began: this runs it ahead and puts it back.
 */
export function forecast<F extends { readonly moving: boolean }>(
  machine: { save(): () => void },
  advance: (dt: number, elapsed: number) => F,
): F[] {
  const restore = machine.save();
  const frames: F[] = [];
  try {
    for (let i = 1; i * tick <= horizon; i += 1) {
      const frame = advance(tick, i * tick);
      frames.push(frame);
      if (!frame.moving) break;
    }
  } finally {
    restore();
  }
  return frames;
}

/** `forecast` for motion that is nothing but springs; `read` turns them into a frame's values. */
export const forecastSprings = <T>(springs: readonly Spring[], read: () => T) =>
  forecast({ save: () => saveSprings(springs) }, (dt) => {
    let moving = false;
    for (const spring of springs) moving = stepSpring(spring, dt) || moving;
    return { value: read(), moving };
  });

/** The rest of a motion, as the frames it will show and as plans for the elements it moves. */
export interface Ahead<F> {
  /** Names the motion's course (see `GlidePlan`). */
  readonly key: string | number;
  /** Worked out at most once, and only if something needs them. */
  frames(): readonly F[];
  /** Turns each frame into one element's style, for `GlassScene.glide` to play. */
  plan(style: (frame: F) => GlideStyle): GlidePlan;
}

export function lookAhead<F>(key: string | number, frames: () => readonly F[]): Ahead<F> {
  let known: readonly F[] | null = null;
  const all = () => (known ??= frames());
  return { key, frames: all, plan: (style) => ({ key, frames: () => all().map(style) }) };
}
