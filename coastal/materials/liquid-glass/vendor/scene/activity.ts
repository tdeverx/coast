/**
 * Tracks animations that can move a glass surface: those running on a surface or on any element
 * containing one (a dialog scaling in, a sheet sliding up). While any runs, every frame
 * re-measures every surface; otherwise their last measurement is reused.
 *
 * CSS transitions and animations announce themselves with events, unless they began before the
 * scene was there to listen (a page entrance, on a slow load). Those, and animations started
 * from script (`element.animate()`, and libraries built on it), are looked up with
 * `document.getAnimations()`: at most once per 16 ms while the loop runs, and immediately on the
 * next frame after press, click, key, or DOM mutation. The same scan also feeds the page capture
 * so `getAnimations()` runs at most once.
 *
 * Animations inside a surface don't move it; the capture handles what they repaint.
 */

import { glideAnimationId } from "./ios/glide";
import { panelAnimationId } from "./ios/panel";

export interface Activity {
  /** Whether anything that may move a surface is running. Call it from the frame loop. */
  readonly active: boolean;
  /** Whether anything already known to move a surface is running, without scanning the DOM. */
  peek(): boolean;
  /**
   * Whether anything that may move a surface is running. With `idle`, script animations are
   * scanned on the slower idle cadence unless input or a DOM mutation hinted a change.
   */
  check(idle: boolean): boolean;
  /** Bypass the scan throttle on the next check (e.g. after a DOM mutation). */
  hint(): void;
  /** Running non-CSS animations from the shared `document.getAnimations()` scan. */
  scriptedAnimations(): readonly Animation[];
  destroy(): void;
}

/** Script animations are looked up at most this often (ms) while active. */
export const SCAN_EVERY_MS = 16;
/** Script animations are looked up at most this often (ms) while idle without input or mutations. */
export const IDLE_SCAN_MS = 250;

/**
 * Whether an animation is one the page (or the app) started from script. Not the scene's own
 * playback of styles it wrote inline (`ios/glide`), whose every value a mutation already
 * announced.
 */
export const isScripted = (animation: Animation): boolean =>
  !("animationName" in animation || "transitionProperty" in animation) &&
  animation.id !== glideAnimationId &&
  animation.id !== panelAnimationId;

export function createActivity(doc: Document, onChange: () => void): Activity {
  const running = new Map<Element, Set<string>>();
  /** Animations of any kind that move a surface and were running at the last scan. */
  const scanned = new Set<Animation>();
  /** All running non-CSS animations found at the last scan (shared with page capture). */
  let allRunningScripted: Animation[] = [];
  /** Whether each animation seen so far moves a surface (its target doesn't change). */
  const seen = new WeakMap<Animation, boolean>();
  const abort = new AbortController();
  const options = { capture: true, passive: true, signal: abort.signal } as const;
  let scannedAt = -Infinity;
  let inputAt = -Infinity;
  let dirtyScan = false;
  let inputFrame = 0;

  const moves = (target: Element) =>
    !target.closest("[data-lg-ignore]") &&
    (target.hasAttribute("data-lg-surface") || target.querySelector("[data-lg-surface]") !== null);

  const start = (target: EventTarget | null, name: string) => {
    if (!(target instanceof Element) || !moves(target)) return;
    let names = running.get(target);
    if (!names) {
      names = new Set();
      running.set(target, names);
    }
    names.add(name);
    onChange();
  };
  const stop = (target: EventTarget | null, name: string) => {
    if (!(target instanceof Element)) return;
    const names = running.get(target);
    if (!names) return;
    names.delete(name);
    if (names.size === 0) running.delete(target);
    // One more frame at the final place.
    onChange();
  };

  const settle = (animation: Animation) => {
    if (!scanned.delete(animation)) return;
    // One more frame at the final place.
    onChange();
  };

  /** Prune disconnected CSS targets and stopped/disconnected script animations without scanning. */
  const prune = (): boolean => {
    if (running.size > 0) {
      // Elements removed mid-animation never send an end event.
      for (const element of running.keys()) if (!element.isConnected) running.delete(element);
    }
    if (scanned.size > 0) {
      // Paused ones and ones whose element left the page stop counting.
      for (const animation of scanned) {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
        if (animation.playState !== "running" || !target?.isConnected) scanned.delete(animation);
      }
    }
    return running.size > 0 || scanned.size > 0;
  };

  /** Look for animations that move surfaces. Returns whether a new one was found. */
  const scan = (): boolean => {
    scannedAt = performance.now();
    dirtyScan = false;
    allRunningScripted = [];
    if (typeof doc.getAnimations !== "function") {
      scanned.clear();
      return false;
    }
    let found = false;
    for (const animation of doc.getAnimations()) {
      if (animation.playState !== "running" || animation.id === panelAnimationId) continue;
      if (isScripted(animation)) allRunningScripted.push(animation);
      if (scanned.has(animation)) continue;
      let moving = seen.get(animation);
      if (moving === undefined) {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
        moving = target !== null && moves(target);
        seen.set(animation, moving);
        if (moving) {
          const done = () => settle(animation);
          animation.addEventListener("finish", done, { signal: abort.signal });
          animation.addEventListener("cancel", done, { signal: abort.signal });
          animation.addEventListener("remove", done, { signal: abort.signal });
        }
      }
      if (!moving) continue;
      scanned.add(animation);
      found = true;
    }
    // Paused ones and ones whose element left the page stop counting.
    for (const animation of scanned) {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      if (animation.playState !== "running" || !target?.isConnected) scanned.delete(animation);
    }
    return found;
  };

  const check = (idle: boolean): boolean => {
    const cadence = idle && !dirtyScan ? IDLE_SCAN_MS : SCAN_EVERY_MS;
    if (dirtyScan || performance.now() - scannedAt >= cadence) scan();
    return prune();
  };

  doc.addEventListener("transitionrun", (e) => start(e.target, `t:${e.propertyName}`), options);
  doc.addEventListener("transitionend", (e) => stop(e.target, `t:${e.propertyName}`), options);
  doc.addEventListener("transitioncancel", (e) => stop(e.target, `t:${e.propertyName}`), options);
  doc.addEventListener("animationstart", (e) => start(e.target, `a:${e.animationName}`), options);
  doc.addEventListener("animationend", (e) => stop(e.target, `a:${e.animationName}`), options);
  doc.addEventListener("animationcancel", (e) => stop(e.target, `a:${e.animationName}`), options);

  // Input is what starts script animations while nothing else moves: look once, the frame after.
  const onInput = () => {
    dirtyScan = true;
    inputAt = performance.now();
    if (inputFrame) return;
    inputFrame = requestAnimationFrame(() => {
      inputFrame = 0;
      if ((dirtyScan || scannedAt <= inputAt) && scan()) onChange();
    });
  };
  for (const type of ["pointerdown", "pointerup", "click", "keydown"] as const)
    doc.addEventListener(type, onInput, options);

  return {
    get active() {
      return check(false);
    },
    peek() {
      return prune();
    },
    check,
    hint() {
      dirtyScan = true;
    },
    scriptedAnimations() {
      if (dirtyScan || performance.now() - scannedAt >= SCAN_EVERY_MS) scan();
      else if (allRunningScripted.length > 0) {
        let write = 0;
        for (let i = 0; i < allRunningScripted.length; i += 1) {
          const animation = allRunningScripted[i]!;
          if (animation.playState === "running") {
            if (write !== i) allRunningScripted[write] = animation;
            write += 1;
          }
        }
        allRunningScripted.length = write;
      }
      return allRunningScripted;
    },
    destroy() {
      abort.abort();
      cancelAnimationFrame(inputFrame);
      inputFrame = 0;
      running.clear();
      scanned.clear();
      allRunningScripted = [];
    },
  };
}
