// Adapted from unzoid/liquid-glass under MIT (../vendor/LICENSE).
import { createSpring, springSet, springTo, stepSpring, type Spring } from '../vendor/core/spring';
import { contentBlur, setFilter } from '../vendor/motion/menu';
import { panelSampleHz, playTracks } from '../vendor/scene/ios/panel';
import type { GlassScene, GlassSurfaceHandle, Rect, Shape } from '../vendor';
import { glideStyle, prefersReducedMotion, runMotion, type RefObject } from './motion-bridge';
import { holdControls } from './panel-morph';

// AlertController's critically damped spring reaches a residual of .001 at 404 ms.
// (1 + x) exp(-x) = .001, x = omega * duration.
const ALERT_DURATION = 0.404;
const ALERT = { dampingRatio: 1, response: (2 * Math.PI * ALERT_DURATION) / 9.233413476 };
const SHIFT_OPEN = { dampingRatio: 0.82, response: 0.32 };
const SHIFT_CLOSE = { dampingRatio: 0.96, response: 0.19 };
const ALPHA_OPEN = { dampingRatio: 1, response: 0.16 };
const ALPHA_CLOSE = { dampingRatio: 1, response: 0.135 };
const SCRIM_OPEN = { dampingRatio: 1, response: 0.22 };
const SCRIM_CLOSE = { dampingRatio: 1, response: 0.15 };

export interface DialogMotion {
  readonly scale: Spring;
  readonly shift: Spring;
  readonly alpha: Spring;
  readonly scrim: Spring;
}

function createDialogMotion(shiftFrom = 0): DialogMotion {
  return {
    scale: createSpring(shiftFrom ? 1 : 1.2),
    shift: createSpring(shiftFrom),
    alpha: createSpring(0),
    scrim: createSpring(0),
  };
}

function aimDialogMotion(motion: DialogMotion, opening: boolean, instant: boolean, shiftExit = 0) {
  const sheet = shiftExit !== 0;
  springTo(motion.scale, 1, ALERT);
  springTo(motion.shift, opening ? 0 : shiftExit, opening ? SHIFT_OPEN : SHIFT_CLOSE);
  springTo(motion.alpha, Number(opening), sheet ? (opening ? ALPHA_OPEN : ALPHA_CLOSE) : ALERT);
  springTo(motion.scrim, Number(opening), sheet ? (opening ? SCRIM_OPEN : SCRIM_CLOSE) : ALERT);
  if (instant) {
    springSet(motion.scale, motion.scale.target);
    springSet(motion.shift, motion.shift.target);
    springSet(motion.alpha, motion.alpha.target);
    springSet(motion.scrim, motion.scrim.target);
  }
}

function stepDialogMotion(motion: DialogMotion, dt: number): boolean {
  let moving = stepSpring(motion.scale, dt);
  moving = stepSpring(motion.shift, dt) || moving;
  moving = stepSpring(motion.alpha, dt) || moving;
  moving = stepSpring(motion.scrim, dt) || moving;
  return moving;
}

// Keep a sheet's slide, fade and backdrop on the same timeline, with the original
// independent spring parameters. Sample a copy so reversals can resume in place.
function sheetFrames(state: DialogMotion, opening: boolean) {
  const sample = {
    scale: { ...state.scale },
    shift: { ...state.shift },
    alpha: { ...state.alpha },
    scrim: { ...state.scrim },
  };
  const read = () => ({
    transform: `translate3d(0,${sample.shift.value}px,0)`,
    opacity: clamp01(sample.alpha.value),
    backdrop: clamp01(sample.scrim.value),
  });
  const frames = [read()];
  for (let i = 0; i < panelSampleHz; i++) {
    stepDialogMotion(sample, 1 / panelSampleHz);
    const settled = opening
      ? Math.abs(sample.shift.value) < 0.05 &&
        Math.abs(sample.shift.velocity) < 1 &&
        sample.scrim.value >= 0.998 &&
        sample.alpha.value >= 0.998
      : sample.alpha.value <= 0.008 && sample.scrim.value <= 0.008;
    if (settled || i === panelSampleHz - 1) {
      for (const spring of Object.values(sample)) springSet(spring, spring.target);
      frames.push(read());
      break;
    }
    frames.push(read());
  }
  return frames;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function dialogBody(rect: Rect, radius: number, alpha: number): Shape {
  const corner = Math.min(radius, rect.width / 2, rect.height / 2);
  return {
    role: "body",
    rect,
    radii: [corner, corner, corner, corner],
    lift: 0,
    magnify: 1,
    alpha,
    merge: 0,
    tint: null,
    light: 0,
  };
}

export function animateDialog({
  node, inner, scrim, opening, placement, radius, scene, surface, motion, onClosed,
}: {
  node: HTMLElement; inner: HTMLElement; scrim: HTMLElement | null;
  opening: boolean; placement: 'top' | 'center' | 'bottom'; radius: number;
  scene: GlassScene | null; surface: GlassSurfaceHandle | null;
  motion: RefObject<DialogMotion | null>; onClosed: () => void;
}) {
    const sheet = placement === "bottom";
    const travel = sheet ? node.offsetHeight + 40 : undefined;
    const state = (motion.current ??= createDialogMotion(travel));
    const instant = prefersReducedMotion();
    const useGlassBody = Boolean(surface && scene && !scene.error);
    aimDialogMotion(state, opening, instant, travel);
    // On iOS the page paints at half the glass's rate, so only the glass of an alert moves: its
    // content fades in where it is laid out, always inside glass that starts out larger.
    const live = useGlassBody && !sheet && !instant && !!scene?.controllers;
    const release = live ? holdControls(scene, node) : () => {};

    const apply = () => {
      const s = sheet ? 1 : Math.max(0.01, state.scale.value);
      const dy = state.shift.value;
      const a = clamp01(state.alpha.value);
      const scrimAlpha = clamp01(state.scrim.value);
      const blur = sheet && opening ? 3.2 * (1 - a) : 0;

      if (scrim) glideStyle(scene, scrim, { opacity: String(scrimAlpha) });

      const still = opening && Math.abs(s - 1) < 0.0005 && Math.abs(dy) < 0.05 && a >= 0.998;

      if (useGlassBody && !sheet) {
        if (still) {
          surface?.setShapes([], "dialog");
        } else {
          const w = surface?.size.width || node.offsetWidth;
          const h = surface?.size.height || node.offsetHeight;
          const bw = w * s;
          const bh = h * s;
          const bx = (w - bw) / 2;
          const by = (h - bh) / 2 + dy;
          surface?.setShapes(
            [dialogBody({ x: bx, y: by, width: bw, height: bh }, radius * s, a)],
            "dialog",
          );
        }
        glideStyle(scene, node, null);
        if (node.style.transform) node.style.transform = "";
        if (node.style.opacity) node.style.opacity = "";
        // The content follows the body the worker draws.
        glideStyle(scene, inner, {
          transform:
            still || live ? "" : `translate3d(0,${dy.toFixed(2)}px,0) scale(${s.toFixed(4)})`,
          opacity: a >= 0.998 ? "" : String(a),
        });
        setFilter(inner, contentBlur(blur, a));
      } else {
        // A sheet travels beyond the canvas, so move the whole surface as in CSS fallback.
        glideStyle(scene, node, {
          transform: still ? "" : `translate3d(0,${dy.toFixed(2)}px,0) scale(${s.toFixed(4)})`,
          opacity: a >= 0.998 ? "" : String(a),
        });
        glideStyle(scene, inner, null);
        if (inner.style.transform) inner.style.transform = "";
        if (inner.style.opacity) inner.style.opacity = "";
        setFilter(inner, contentBlur(blur, a));
      }
    };

    const finish = () => {
      release();
      if (opening) {
        if (useGlassBody) surface?.setShapes([], "dialog");
        glideStyle(scene, node, null);
        if (scrim) glideStyle(scene, scrim, null);
        if (node.style.transform) node.style.transform = "";
        if (node.style.opacity) node.style.opacity = "";
        glideStyle(scene, inner, null);
        if (inner.style.transform) inner.style.transform = "";
        if (inner.style.opacity) inner.style.opacity = "";
        if (inner.style.filter) inner.style.filter = "";
        if (scrim) scrim.style.opacity = "1";
        return;
      }
      motion.current = null;
      onClosed();
    };

    if (sheet && !instant && scene?.controllers && !scene.error && scrim) {
      const frames = sheetFrames(state, opening);
      const playback = playTracks(
        scene,
        [
          { element: node, frame: ({ transform, opacity }) => ({ transform, opacity }) },
          { element: scrim, frame: (frame) => ({ opacity: frame.backdrop }) },
        ],
        frames,
        {
          releaseOnFinish: opening,
          interrupt: (seconds) => stepDialogMotion(state, seconds),
          done: () => {
            for (const spring of Object.values(state)) springSet(spring, spring.target);
            finish();
          },
        },
      );
      if (playback) return playback.stop;
    }
    apply();
    if (instant) {
      finish();
      return;
    }

    const start = performance.now();
    let last = start;
    const tick = (now: number) => {
      const dt = Math.max(0, (now - last) / 1000);
      last = Math.max(now, last);
      const moving = stepDialogMotion(state, dt);
      if (!sheet && (now - start) / 1000 >= ALERT_DURATION) {
        for (const spring of Object.values(state)) springSet(spring, spring.target);
        apply();
        finish();
        return false;
      }
      apply();
      if (
        !moving ||
        (sheet && !opening && state.alpha.value <= 0.008 && state.scrim.value <= 0.008)
      ) {
        finish();
        return false;
      }
      return true;
    };

    const stop = runMotion(scene, tick, sheet);
    return () => {
      stop();
      release();
    };
}
