/**
 * Moves DOM content at the display's rate on iOS.
 *
 * WebKit paints a page whenever its main thread gets to it, while the glass worker presents at an
 * even pace, so a style written on every tick shows unevenly beside the glass. The compositor
 * does move an animated transform or opacity by itself, but only once it has had the animation for
 * a few frames: one that is replaced on every rendering update never gets that far, and shows
 * what the page painted, late.
 *
 * So motion is handed over whole. What moves here is driven by springs, whose future is known
 * until the next input: the caller passes the frames to come (a `GlidePlan`) with each value it
 * writes, and they become one animation that runs until the motion ends. Only a new plan (the
 * finger moved, the spring got a new target) changes it, by replacing the keyframes of the same
 * animation, with the values of the last few ticks in front so that it carries on from what is
 * on screen.
 *
 * The inline style is always the newest value and the animation only lies over it: once it has
 * ended or been cancelled, the element shows what was last written. Values without a plan are
 * written inline and nothing more, and so is everything where the page itself is painted at the
 * display's rate (rAF less than 11 ms apart), since the inline style gets there as fast.
 */

import { loop } from "../pacer";

export const glide = {
  /**
   * How long after its tick a value shows, ms: when the glass of that tick does, so that the two
   * move together. By filming an iPhone 15 Pro (iOS 27), what the page paints in a rendering
   * update shows 32 ms after its vsync, and glass is painted in the one after its tick.
   */
  latencyMs: 32 + 1000 / loop.iosHz,
  /** Values further apart than this (a tick and a half) had a rest between them, ms. */
  restMs: 1500 / loop.iosHz,
  /** How far apart the frames of a plan are, ms: as close as the compositor shows them. */
  tickMs: 1000 / 120,
  /** Rendering updates this close together already paint every display frame, ms. */
  fastFrameMs: 11,
} as const;

/** `Animation.id` of the playback animations, for whoever lists the page's animations. */
export const glideAnimationId = "lg-glide";

export interface GlideStyle {
  readonly transform?: string;
  readonly opacity?: string;
  readonly translate?: string;
  readonly scale?: string;
}

/** The rest of a motion as it stands now. */
export interface GlidePlan {
  /** The same for as long as nothing changes the motion's course. */
  readonly key: string | number;
  /** The styles of the ticks to come, `tickMs` apart, the last one at rest. */
  frames(): readonly GlideStyle[];
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const properties = ["transform", "opacity", "translate", "scale"] as const;

export interface Glide {
  /**
   * Write motion styles as of `at` (the tick's time, ms), with the rest of the motion if it is
   * known. Null ends its playback at once and leaves its inline styles alone.
   */
  set(element: HTMLElement, style: GlideStyle | null, at: number, plan?: GlidePlan): void;
  destroy(): void;
}

interface Sample {
  at: number;
  style: GlideStyle;
}

interface Track {
  /** What was written lately, oldest first: from the value on screen to the newest. */
  readonly past: Sample[];
  plan: GlidePlan;
  animation: Animation | null;
  /** What `animation` plays, and when its last frame is due, in tick time. */
  course: readonly Sample[];
  until: number;
  /** Whether the motion has changed course since `animation` was made. */
  stale: boolean;
}

export const writeInline = (element: HTMLElement, style: GlideStyle) => {
  const s = element.style;
  if (style.transform !== undefined && s.transform !== style.transform)
    s.transform = style.transform;
  if (style.opacity !== undefined && s.opacity !== style.opacity) s.opacity = style.opacity;
  if (style.translate !== undefined && s.translate !== style.translate)
    s.translate = style.translate;
  if (style.scale !== undefined && s.scale !== style.scale) s.scale = style.scale;
};

/** Styles written inline and nothing more: everywhere the page paints every display frame. */
export const inlineGlide: Glide = {
  set(element, style) {
    if (style) writeInline(element, style);
  },
  destroy() {},
};

/** How many rendering updates back the page's rate is judged from. */
const timedFrames = 5;

const median = (values: readonly number[]): number =>
  [...values].sort((a, b) => a - b)[values.length >> 1] ?? Infinity;

/** How far playback may be from a sample it leaves out: a length, px, and any other number. */
const slack = { px: 0.04, number: 0.0003 } as const;
const numbers = /(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)([a-z%]*)/gi;

/** Every number in a sample's `keys`, with its slack; null where a value is only a keyword. */
function readSample(style: GlideStyle, keys: readonly (keyof GlideStyle)[]) {
  const values: number[] = [];
  const slacks: number[] = [];
  let shape = "";
  for (const key of keys) {
    const text = shownBy(style, key);
    shape += `${text.replace(numbers, "#")};`;
    for (const [, value, unit] of text.matchAll(numbers)) {
      values.push(Number(value));
      slacks.push(unit === "px" ? slack.px : slack.number);
    }
  }
  return { values, slacks, shape };
}

/**
 * The samples to keep as keyframes: a straight line between two of them passes every one left
 * out, near enough not to be seen. WebKit works out how far an animation reaches on every
 * rendering update, in time that grows with the square of its keyframes, so the hundred or so
 * ticks of a spring are worth thinning.
 */
function thin(samples: readonly Sample[], keys: readonly (keyof GlideStyle)[]): Sample[] {
  const read = samples.map((sample) => readSample(sample.style, keys));
  const straight = (from: number, to: number): boolean => {
    const a = read[from]!;
    const b = read[to]!;
    if (a.shape !== b.shape) return false;
    const span = samples[to]!.at - samples[from]!.at;
    for (let i = from + 1; i < to; i += 1) {
      const { values, shape } = read[i]!;
      if (shape !== a.shape) return false;
      const t = (samples[i]!.at - samples[from]!.at) / span;
      for (let n = 0; n < values.length; n += 1) {
        const line = a.values[n]! + (b.values[n]! - a.values[n]!) * t;
        if (Math.abs(values[n]! - line) > a.slacks[n]!) return false;
      }
    }
    return true;
  };
  const kept = [samples[0]!];
  for (let from = 0; from < samples.length - 1;) {
    let to = from + 1;
    while (to + 1 < samples.length && straight(from, to + 1)) to += 1;
    kept.push(samples[to]!);
    from = to;
  }
  return kept;
}

/** What a style shows for `key`: a cleared one is no transform and full opacity. */
const shownBy = (style: GlideStyle, key: keyof GlideStyle): string =>
  style[key] || (key === "opacity" ? "1" : "none");

/** The keyframes that play `samples` back, or null when they hold one value throughout. */
export function glideKeyframes(samples: readonly Sample[]): Keyframe[] | null {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last || !(last.at > first.at)) return null;
  const varying = properties.filter(
    (key) =>
      first.style[key] !== undefined &&
      samples.some((s) => shownBy(s.style, key) !== shownBy(first.style, key)),
  );
  if (!varying.length) return null;
  const span = last.at - first.at;
  return thin(samples, varying).map((s) => {
    const frame: Keyframe = { offset: (s.at - first.at) / span };
    for (const key of varying) frame[key] = shownBy(s.style, key);
    return frame;
  });
}

/** `view` is the window of an iOS page (where `GestureEvent` exists). */
export function createGlide(view: Window, settled?: (element: HTMLElement) => void): Glide {
  const doc = view.document;
  if (typeof view.requestAnimationFrame !== "function" || !doc.timeline) return inlineGlide;
  const tracks = new Map<HTMLElement, Track>();
  let frame = 0;
  let destroyed = false;
  /** The page paints every display frame: playback would only delay it. */
  let fast = false;
  let lastFrameAt = -Infinity;
  const gaps: number[] = [];
  let probes = 0;

  const drop = (element: HTMLElement, track: Track) => {
    track.animation?.cancel();
    tracks.delete(element);
  };

  const play = (element: HTMLElement, track: Track) => {
    track.stale = false;
    const samples = [...track.past];
    let { at, style } = samples.at(-1)!;
    for (const next of track.plan.frames()) {
      at += glide.tickMs;
      style = { ...style, ...next };
      samples.push({ at, style });
    }
    track.until = at;
    track.course = samples;
    const keyframes = glideKeyframes(samples);
    if (!keyframes || typeof element.animate !== "function") {
      drop(element, track);
      return;
    }
    const first = samples[0]!;
    const duration = at - first.at;
    try {
      const { animation } = track;
      const effect = animation?.effect as KeyframeEffect | null | undefined;
      if (animation && effect) {
        effect.setKeyframes(keyframes);
        effect.updateTiming({ duration });
      } else {
        track.animation = element.animate(keyframes, {
          duration,
          // Until it starts (motion that began less than `latencyMs` ago), the first sample.
          fill: "backwards",
          id: glideAnimationId,
        });
      }
      track.animation!.startTime = first.at + glide.latencyMs;
    } catch {
      // Some engines accept the effect but reject setting the start time.
      drop(element, track);
    }
  };

  const schedule = () => {
    if (!frame && !destroyed) frame = view.requestAnimationFrame(flush);
  };

  const flush = (frameAt: number) => {
    frame = 0;
    const gap = frameAt - lastFrameAt;
    lastFrameAt = frameAt;
    // A longer gap is the time between two motions.
    if (gap > 0 && gap < 50) {
      gaps.push(gap);
      if (gaps.length > timedFrames) gaps.shift();
      if (gaps.length >= 3) fast = median(gaps) < glide.fastFrameMs;
    }
    // The first frames are only timed, so the first motion knows how the page is painted.
    if (++probes < 4) schedule();
    if (fast) {
      for (const [element, track] of tracks) drop(element, track);
      return;
    }
    const now = doc.timeline.currentTime;
    // What the compositor is showing now, in tick time.
    const shown = (typeof now === "number" ? now : frameAt) - glide.latencyMs;
    for (const [element, track] of tracks) {
      if (!element.isConnected) drop(element, track);
      else if (track.stale) play(element, track);
      else if (shown >= track.until) {
        const played = track.animation !== null;
        drop(element, track);
        // The last inline mutation could have been captured under the animation. There is no
        // style mutation when its end exposes the final value.
        if (played) settled?.(element);
      }
    }
    if (tracks.size > 0) schedule();
  };
  schedule();

  return {
    set(element, style, at, plan) {
      let track = tracks.get(element);
      if (style === null) {
        if (track) drop(element, track);
        return;
      }
      const before: Mutable<GlideStyle> | null = track ? null : { ...style };
      if (before)
        for (const key of properties)
          if (before[key] !== undefined) before[key] = element.style[key];
      writeInline(element, style);
      if (destroyed) return;
      // Keeps the rendering updates timed while fast, so playback returns if they slow down.
      schedule();
      if (fast) return;
      if (!plan) {
        // At the end of a plan its last frames are still to be shown; anywhere else the motion
        // was cut short.
        if (track && at < track.until - glide.latencyMs) drop(element, track);
        return;
      }
      if (!track) {
        // The page paints what is inline a refresh before the glass of this tick shows. So it
        // sets off from where it was, and plays from the start.
        const past = before ? [{ at: at - 1000 / loop.iosHz, style: before }] : [];
        track = { past, plan, animation: null, course: [], until: -Infinity, stale: true };
        tracks.set(element, track);
        past.push({ at, style: { ...before, ...style } });
        play(element, track);
        return;
      }
      const { past } = track;
      const last = past.at(-1);
      const next = last ? { ...last.style, ...style } : { ...style };
      if (last && at <= last.at) {
        // Written twice in one tick: the later value is the tick's.
        last.style = next;
        track.stale = true;
      } else {
        if (last && at - last.at > glide.restMs) {
          // Between ticks the animation went on by itself, unless it had nowhere to go: then the
          // value held until a tick ago rather than drifting here since.
          const from = past.length;
          for (const s of track.course) if (s.at > last.at && s.at < at) past.push(s);
          if (past.length === from) past.push({ ...last, at: at - glide.tickMs });
        }
        past.push({ at, style: next });
      }
      while (past.length > 2 && past[1]!.at < at - glide.latencyMs - glide.tickMs) past.shift();
      // A new course, or motion that went on past what was planned.
      if (track.plan.key !== plan.key || at > track.until) track.stale = true;
      track.plan = plan;
    },
    destroy() {
      destroyed = true;
      if (frame) view.cancelAnimationFrame(frame);
      frame = 0;
      for (const [element, track] of tracks) drop(element, track);
    },
  };
}
