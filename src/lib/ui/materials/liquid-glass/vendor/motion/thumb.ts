import type { Rect, Shape } from "../protocol";
import { resolveRadii, scaleRect } from "../core/geometry";
import { createDeform } from "./deform";
import { createLensLift } from "./lift";
import { shape } from "./shape";

export interface ThumbFrame {
  /** 0..1: how far the thumb has lifted into its lens. */
  readonly progress: number;
  /** Stretch along the path, as a fraction of the lifted length. */
  readonly stretch: number;
  /** Visual shift from the fill along the screen axis, in px. */
  readonly lensOffset?: number;
  /** Size follows a separate spring and may overshoot. */
  readonly expansion?: number;
  readonly crossScale?: number;
  readonly moving: boolean;
}

export interface ThumbMachine {
  press(now: number): void;
  release(now: number): void;
  /** `position` is where the thumb is along its path (px), for its speed. */
  advance(
    dt: number,
    now: number,
    position: number,
    size?: { width: number; height: number },
  ): ThumbFrame;
  readonly pressed: boolean;
  /** Remember the motion as it is; the returned function puts it back (see `forecast`). */
  save(): () => void;
}

const standard = { width: 37, height: 24 };
export function createThumbMachine(
  options: { reducedMotion?: () => boolean; kind?: ThumbKind } = {},
): ThumbMachine {
  const lift = createLensLift(true);
  const flex = createDeform();
  let pressed = false;
  return {
    get pressed() {
      return pressed;
    },
    save() {
      const parts = [lift.save(), flex.save()];
      return () => {
        for (const restore of parts) restore();
      };
    },
    press(now) {
      if (pressed) return;
      pressed = true;
      lift.press(now);
    },
    release(now) {
      if (!pressed) return;
      pressed = false;
      lift.release(now);
    },
    advance(dt, now, position, size = standard) {
      const reduced = options.reducedMotion?.() ?? false;
      if (reduced) lift.reset(pressed);
      else lift.advance(now);
      if (reduced || (!lift.raised && !lift.moving)) flex.reset();
      else {
        const slider = options.kind === "slider";
        flex.advance(
          dt,
          position,
          size.width * (lift.raised ? (slider ? 1.55 : 58 / 37) : 1),
          size.height * (lift.raised ? (slider ? 1.55 : 115 / 72) : 1),
        );
      }
      return {
        progress: lift.progress,
        stretch: flex.sx - 1,
        ...(lift.expansion !== lift.progress && { expansion: lift.expansion }),
        ...((flex.sy !== 1 || flex.sx !== 1) && { crossScale: flex.sy }),
        ...(flex.offset !== 0 && { lensOffset: flex.offset }),
        moving: lift.moving || flex.moving,
      };
    },
  };
}

/** Which control a thumb belongs to: their lenses grow differently. */
export type ThumbKind = "switch" | "slider";

/** The lens around a thumb of `size`, in the thumb's px. */
export function thumbLensRect(
  size: { width: number; height: number },
  frame: ThumbFrame,
  vertical = false,
  kind: ThumbKind = "switch",
): Rect {
  const length = vertical ? size.height : size.width;
  const thickness = vertical ? size.width : size.height;
  const offset = frame.lensOffset ?? 0;

  const expansion = frame.expansion ?? frame.progress;
  const growAlong = (kind === "slider" ? 0.275 : 10.5 / 37) * length * expansion;
  const growAcross = (kind === "slider" ? 0.275 : 43 / 144) * thickness * expansion;
  const grown: Rect = vertical
    ? {
        x: -growAcross,
        y: offset - growAlong,
        width: size.width + growAcross * 2,
        height: size.height + growAlong * 2,
      }
    : {
        x: offset - growAlong,
        y: -growAcross,
        width: size.width + growAlong * 2,
        height: size.height + growAcross * 2,
      };
  const along = 1 + frame.stretch;
  const across = frame.crossScale ?? 1 / along;
  return vertical ? scaleRect(grown, across, along) : scaleRect(grown, along, across);
}

/** The thumb's lens as a shape, or nothing while the thumb rests. */
export function thumbShapes(
  size: { width: number; height: number },
  frame: ThumbFrame,
  vertical = false,
  kind: ThumbKind = "switch",
): Shape[] {
  if (frame.progress <= 0.001) return [];
  const rect = thumbLensRect(size, frame, vertical, kind);
  return [
    shape(kind === "slider" ? "slider" : "thumb", rect, resolveRadii("capsule", rect), {
      alpha: Math.min(1, frame.progress),
      lift: frame.progress,
      expansion: kind === "switch" ? frame.expansion : undefined,
    }),
  ];
}
