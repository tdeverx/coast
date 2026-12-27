/**
 * The lens follows the grab continuously. The track previews a binary choice,
 * and only release commits it. A tap carries the lifted lens to the other side.
 */

import { clamp } from "../core/geometry";
import { rubberBand } from "../core/rubber-band";
import { createSpring, saveSprings, springSet, springTo, stepSpring } from "../core/spring";
import { thumb as config } from "./constants";
import { createThumbMachine } from "./thumb";
import type { ThumbFrame } from "./thumb";

export interface SwitchLayout {
  /** The switch's width, px. */
  readonly width: number;
  /** How far the thumb travels from off to on, px. */
  readonly travel: number;
  readonly rtl: boolean;
  readonly thumbSize?: { width: number; height: number };
}

export interface SwitchFrame extends ThumbFrame {
  /** 0 off, 1 on, with a little elastic travel past each end. */
  readonly position: number;
  /** The thumb's offset from its off place, px (negative in right-to-left). */
  readonly offset: number;
  /** The side to show as chosen: where a drag would land, else the checked state. */
  readonly on: boolean;
  readonly well: number;
}

export interface SwitchMachine {
  layout(layout: SwitchLayout): void;
  /** The checked state from outside. Animated unless `animate` is false. */
  setChecked(checked: boolean, animate?: boolean): void;
  /** A press at `x` (px from the switch's left edge). */
  press(x: number, now: number): void;
  drag(x: number): void;
  /**
   * The press ended. With `commit`, returns the state the switch lands on: a drag lands where it
   * was taken, a tap toggles. Without, it returns to the current state and returns null.
   */
  release(commit: boolean, now: number): boolean | null;
  advance(dt: number, now: number): SwitchFrame;
  readonly pressed: boolean;
  /** Changes whenever input changes where the motion is heading. */
  readonly revision: number;
  /** Remember the motion as it is; the returned function puts it back (see `forecast`). */
  save(): () => void;
}

export function createSwitchMachine(
  checked: boolean,
  options: { reducedMotion?: () => boolean } = {},
): SwitchMachine {
  let layout: SwitchLayout = { width: 0, travel: 0, rtl: false };
  let current = checked;
  const position = createSpring(checked ? 1 : 0);
  const thumb = createThumbMachine(options);
  const well = createSpring(Number(checked));
  let drag: { x: number; anchor: number; start: boolean; moved: boolean; landing: boolean } | null =
    null;
  const reduced = () => options.reducedMotion?.() ?? false;
  let revision = 0;

  function goTo(target: number) {
    if (position.target !== target) revision += 1;
    if (reduced()) springSet(position, target);
    else if (position.target !== target) springTo(position, target, config.travel);
  }
  function preview(on: boolean) {
    if (well.target !== Number(on))
      springTo(well, Number(on), on ? config.wellOn : config.wellOff, 0);
  }
  return {
    get pressed() {
      return thumb.pressed;
    },
    get revision() {
      return revision;
    },
    save() {
      const parts = [saveSprings([position, well]), thumb.save()];
      return () => {
        for (const restore of parts) restore();
      };
    },
    layout(next) {
      revision += 1;
      layout = next;
    },
    setChecked(next, animate = true) {
      current = next;
      if (drag) return;
      if (animate) {
        goTo(Number(next));
        preview(next);
      } else {
        revision += 1;
        springSet(position, Number(next));
        springSet(well, Number(next));
      }
    },
    press(x, now) {
      if (drag) return;
      revision += 1;
      drag = { x, anchor: x, start: current, moved: false, landing: current };
      thumb.press(now);
    },
    drag(x) {
      if (!drag || layout.travel <= 0) return;
      const sign = layout.rtl ? -1 : 1;
      const delta = (x - drag.x) * sign;
      // The thumb follows immediately, but incidental pointer motion still
      // counts as a tap. Once a drag starts, returning to the origin stays a drag.
      drag.moved ||= Math.abs(delta) > config.tapSlop;
      // Each change starts a fresh 25-point threshold in the opposite direction.
      if ((x - drag.anchor) * sign * (drag.landing ? -1 : 1) > config.dragCommit) {
        drag.landing = !drag.landing;
        drag.anchor = x;
        preview(drag.landing);
      }
      const raw = Number(drag.start) * layout.travel + delta;
      const edge = clamp(raw, 0, layout.travel);
      const pull = reduced() ? 0 : rubberBand(raw - edge, config.pullLimit);
      goTo((edge + pull) / layout.travel);
    },
    release(commit, now) {
      if (!drag) return null;
      const result = commit ? (drag.moved ? drag.landing : !current) : current;
      revision += 1;
      drag = null;
      thumb.release(now);
      goTo(Number(result));
      preview(result);
      return commit ? result : null;
    },
    advance(dt, now) {
      if (reduced()) {
        springSet(position, position.target);
        springSet(well, well.target);
      }
      stepSpring(position, dt);
      stepSpring(well, dt);
      // The well uses the 0.001 settling residual of UiUi's replacement animation.
      if (Math.abs(well.value - well.target) < 0.001 && Math.abs(well.velocity) < 0.01)
        springSet(well, well.target);
      const offset = position.value * layout.travel * (layout.rtl ? -1 : 1);
      const frame = thumb.advance(dt, now, offset, layout.thumbSize);
      return {
        ...frame,
        position: position.value,
        offset,
        well: well.value,
        on: drag?.landing ?? current,
        moving: position.active || well.active || frame.moving,
      };
    },
  };
}
