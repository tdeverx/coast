import { clamp } from "../core/geometry";
import { rubberBand } from "../core/rubber-band";
import {
  createSpring,
  saveSprings,
  springSet,
  springTo,
  stepSpring,
  type SpringParams,
} from "../core/spring";
import { slider } from "./constants";
import { createThumbMachine, type ThumbFrame } from "./thumb";

export { snapValue, valueAt, valueFraction } from "./range";
export type { SliderRange } from "./range";

export interface SliderFrame extends ThumbFrame {
  /** Visual position along the rail, in px, before pulling past an end. */
  readonly position: number;
  readonly pull: number;
  readonly lensOffset: number;
}

export interface SliderMachine {
  press(now: number, rtl?: boolean, direct?: boolean, weight?: number, seek?: boolean): void;
  release(now: number): void;
  /** Both the snapped position and the optional excess beyond an end are in px. */
  advance(
    dt: number,
    now: number,
    position: number,
    excess?: number,
    size?: { width: number; height: number },
    rail?: number,
  ): SliderFrame;
  /** Normalized release target, or null when the gesture did not project. */
  project(velocity: number, rail: number, track: number): number | null;
  readonly pressed: boolean;
  /** Changes with every press and release. The target is the caller's to compare. */
  readonly revision: number;
  /** Remember the motion as it is; the returned function puts it back (see `forecast`). */
  save(): () => void;
}

export function createSliderMachine(
  options: { reducedMotion?: () => boolean } = {},
): SliderMachine {
  const thumb = createThumbMachine({ ...options, kind: "slider" });
  const travel = createSpring();
  let direction = 1;
  let direct = false;
  let follow: SpringParams = slider.follow;
  let initialized = false;
  let upperLimit = Infinity;
  let returning = false;
  let seeking = false;
  let seekTarget: number | null = null;
  let revision = 0;
  return {
    get pressed() {
      return thumb.pressed;
    },
    get revision() {
      return revision;
    },
    save() {
      const parts = [saveSprings([travel]), thumb.save()];
      const before = { initialized, upperLimit, returning, seeking, seekTarget };
      return () => {
        for (const restore of parts) restore();
        ({ initialized, upperLimit, returning, seeking, seekTarget } = before);
      };
    },
    press(now, rtl = false, followTouch = false, weight, seek = false) {
      if (thumb.pressed) return;
      revision += 1;
      const factor =
        weight !== undefined && Number.isFinite(weight) ? clamp(weight, 0, 2) : followTouch ? 0 : 1;
      direct = factor === 0;
      follow = { ...slider.follow, response: Math.max(0.001, slider.follow.response * factor) };
      direction = rtl ? -1 : 1;
      returning = false;
      seeking = seek;
      seekTarget = null;
      thumb.press(now);
    },
    project(velocity, rail, track) {
      const distance = slider.projection * velocity * direction;
      if (
        !initialized ||
        direct ||
        options.reducedMotion?.() ||
        rail <= 0 ||
        track <= 0 ||
        Math.abs(distance) < slider.minimumProjection
      )
        return null;
      return clamp(travel.value / rail + distance / track, 0, 1);
    },
    release(now) {
      revision += 1;
      returning = true;
      thumb.release(now);
    },
    advance(dt, now, position, excess = 0, size, rail = Infinity) {
      const reduced = options.reducedMotion?.() ?? false;
      // The input displacement spans the whole track. The travel spring
      // uses rail pixels, so convert before integrating and undo it for pull.
      const scale =
        !direct && Number.isFinite(rail) && rail > 0 && size ? (rail + size.width) / rail : 1;
      const target = position + (thumb.pressed && !reduced ? excess / scale : 0);
      if (seeking) {
        seekTarget ??= target;
        if (target !== seekTarget) seeking = false;
      }
      if (
        !initialized ||
        reduced ||
        direct ||
        (!thumb.pressed && !travel.active && !returning && !seeking)
      ) {
        springSet(travel, target);
      } else if (target !== travel.target) {
        const spring = seeking ? slider.seek : follow;
        springTo(travel, target, spring);
      }
      initialized = true;
      if (!thumb.pressed) {
        returning = false;
        seeking = false;
      }
      stepSpring(travel, dt);
      // The unbounded pan spring drives both the track and the lens. Apply
      // rubber-banding only to its presented overflow.
      // Callers of the standalone machine can omit the rail length and
      // supply only a signed excess, including while returning from a stop.
      if (Number.isFinite(rail)) upperLimit = rail;
      else if (excess > 0) upperLimit = position;
      else if (position > upperLimit) upperLimit = Infinity;
      const at = clamp(travel.value, 0, upperLimit);
      const pull = rubberBand((travel.value - at) * scale, slider.pullLimit);
      const frame = thumb.advance(
        dt,
        now,
        (at + pull * (slider.drift + slider.stretch / 2)) * direction,
        size,
      );
      return {
        ...frame,
        position: at,
        pull,
        lensOffset: frame.lensOffset ?? 0,
        moving: travel.active || frame.moving,
      };
    },
  };
}
