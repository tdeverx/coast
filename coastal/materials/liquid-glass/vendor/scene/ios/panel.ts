import { fromDomRect } from "../../core/geometry";
import { stepSpring, type Spring } from "../../core/spring";
import type { Rect } from "../../protocol";
import type { GlassScene } from "../scene";

export const panelAnimationId = "lg-panel";

// Keep the worker drawing at the destination while WebKit scales the finished
// canvas with its labels. Otherwise each intermediate scale changes the backdrop.
export const panelBoxes = new WeakMap<HTMLElement, Rect>();

/** A popover's mask and an alert's content only clip and fade children already in place, and a menu
 * stepping back under a submenu keeps its picture. Both observers resume normal tracking when the
 * panel invalidates on release. */
export function isRevealStyle({ attributeName, target }: MutationRecord): boolean {
  return (
    attributeName === "style" &&
    target instanceof HTMLElement &&
    (target.hasAttribute("data-lg-receding") ||
      (target.matches("[data-lg-popover-clip],[data-lg-dialog-content]") &&
        target.parentElement?.hasAttribute("data-lg-revealing") === true))
  );
}

/** WebKit lays boxes out on a grid of 1/64 px. */
const snap = (value: number): number => Math.round(value * 64) / 64;

/**
 * Undo the panel's presentation scale for glass controls drawn inside it. The division leaves
 * them a hair off, differently at every scale, and the worker draws whatever moves again: snapped,
 * they stay where they are laid out.
 */
export function panelChildBox(child: DOMRect, panel: DOMRect, destination: Rect): Rect {
  if (!panel.width || !panel.height) return fromDomRect(child);
  const sx = destination.width / panel.width;
  const sy = destination.height / panel.height;
  return {
    x: snap(destination.x + (child.left - panel.left) * sx),
    y: snap(destination.y + (child.top - panel.top) * sy),
    width: snap(child.width * sx),
    height: snap(child.height * sy),
  };
}

export interface PanelTrack<T = number> {
  element: HTMLElement;
  frame: (progress: T) => Keyframe;
}

// These are interpolation knots. WebKit chooses the presentation cadence.
export const panelSampleHz = 60;

export function springSamples(state: Spring) {
  const sample = { ...state };
  const values = [sample.value];
  const hz = panelSampleHz;
  for (let i = 0; i < hz; i++) {
    stepSpring(sample, 1 / hz);
    values.push(sample.value);
    if (Math.abs(sample.target - sample.value) < 0.001 && Math.abs(sample.velocity) < 0.04) break;
  }
  values[values.length - 1] = state.target;
  return values;
}

export interface Playback {
  stop(): void;
  /** Have the first value show at `at` (`performance.now()` time), instead of right away. */
  startAt(at: number): void;
}

/** Play all tracks on one timeline, retaining the closing frame until unmount. */
export function playTracks<T>(
  scene: GlassScene,
  tracks: PanelTrack<T>[],
  values: T[],
  {
    releaseOnFinish,
    interrupt,
    done,
  }: {
    releaseOnFinish?: boolean;
    interrupt?: (seconds: number) => void;
    done?: () => void;
  } = {},
): Playback | null {
  if (!tracks.length || tracks.some(({ element }) => typeof element.animate !== "function"))
    return null;
  const animations: Animation[] = [];
  const panels = tracks
    .filter(({ element }) => element.matches("[data-lg-dialog-popup]"))
    .map(({ element }) => ({
      element,
      box: { ...(panelBoxes.get(element) ?? fromDomRect(element.getBoundingClientRect())) },
    }));
  const clear = () => {
    for (const animation of animations) {
      animation.onfinish = null;
      animation.cancel();
    }
    for (const { element, box } of panels) {
      if (panelBoxes.get(element) !== box) continue;
      panelBoxes.delete(element);
      scene.invalidate(element);
    }
  };
  for (const { element, box } of panels) panelBoxes.set(element, box);
  try {
    for (const { element, frame } of tracks) {
      animations.push(
        element.animate(values.map(frame), {
          id: panelAnimationId,
          duration: ((values.length - 1) * 1000) / panelSampleHz,
          fill: "both",
        }),
      );
    }
  } catch {
    clear();
    return null;
  }
  const lead = animations[0]!;
  let finished = false;
  lead.onfinish = () => {
    finished = true;
    // Keep a closing panel invisible until React has committed its removal.
    if (releaseOnFinish) clear();
    done?.();
  };
  scene.requestFrame();
  return {
    stop() {
      if (finished && releaseOnFinish) return;
      if (!finished) interrupt?.(Number(lead.currentTime) / 1000);
      clear();
    },
    startAt(at) {
      for (const animation of animations) animation.startTime = at;
    },
  };
}
