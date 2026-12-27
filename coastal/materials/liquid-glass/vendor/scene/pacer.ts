/**
 * The frame loop: plain requestAnimationFrame, one tick per display frame.
 *
 * On iOS glass is drawn 60 times a second at most. A phone can do more, but not for long: once
 * warm, or with a page of content that moves under the glass, frames start to miss their refresh,
 * and glass that shows 40 to 100 times a second by turns looks worse than an even 60. There a tick
 * also starts the rendering update that puts the previous frame's pictures on screen, so the
 * worker has all the time until the next one, and page and glass always show together.
 *
 * At most two frames are in flight (posted − presented), so the worker never queues stale frames.
 *
 * With nothing moving for 400 ms the loop parks: no timers, no rAF. It wakes on any request,
 * and an IntersectionObserver tripwire wakes it as soon as the page scrolls.
 */

import { TelemetryCounter, frameGapMs } from "./telemetry";
import type { Telemetry } from "./telemetry";
import { createTripwire } from "./tripwire";

export const loop = {
  /** The fastest the loop draws, and what it draws at on iOS. */
  maxHz: 120,
  iosHz: 60,
  parkAfterMs: 400,
  framesInFlight: 2,
  /** Keep real time at 30 Hz and across missed frames. Bound long stalls
   * to the 100 ms window used by the substepped motion machines. */
  stepCapMs: 100,
} as const;

/** Draws at least three quarters of a frame apart are a frame apart, give or take. */
export const minFrameMs = (1000 / loop.maxHz) * 0.75;

const iosFrameMs = 1000 / loop.iosHz;

export interface PacerOptions {
  /** Draw at `loop.iosHz`: on iOS WebKit. */
  readonly gesture: boolean;
  readonly telemetry: Telemetry;
  /** Read inputs for this tick (controllers). Runs every tick, drawn or not. */
  sample(now: number): void;
  /**
   * `draw`: something changed or is moving, so a frame is due. `awake`: keep ticking even
   * without drawing (a finger is down, the page may still be scrolling).
   */
  wants(now: number): { draw: boolean; awake: boolean };
  /** Frames posted and not yet presented. */
  inFlight(): number;
  /** Draw a frame; `dt` is seconds of motion to advance. Returns whether a frame was posted. */
  draw(now: number, dt: number): boolean;
  /** Advance motion without posting a frame, while the worker is behind. */
  step(now: number, dt: number): void;
  /** The loop is parking. */
  park(): void;
}

export interface Pacer {
  wake(): void;
  /**
   * Coast: the page has just changed, and the glass is to be drawn with it. What changes before the screen's next picture
   * is made waits for that, and is drawn once however much it was. Only what changes after it is drawn at once.
   */
  drawWithPage(): void;
  /** Draw now, without waiting for the next frame: the first frame of a scene that just started. */
  drawNow(): void;
  readonly running: boolean;
  destroy(): void;
}

export function createPacer(options: PacerOptions): Pacer {
  const { gesture, telemetry } = options;
  // A phone with a 120 Hz display runs a late rendering update 25 ms after the last one, and the
  // next 8 ms after that to be back in step. Skipping it, as too soon, would make the one late
  // frame a missed one: so on iOS a frame may come as much sooner as the last one was late.
  // Either way the page's updates fall well before or well after what is asked for here, so that
  // their rounded times never decide.
  let behind = 0;
  const minFrame = () => (gesture ? iosFrameMs * 0.75 - behind : minFrameMs);
  let destroyed = false;
  let running = false;
  let frame = 0;
  let activeAt = 0;
  let lastDrawAt = -Infinity;
  let lastStepAt = performance.now();
  let lastPollAt = -Infinity;
  let wanted = false;
  let woken = false;
  const park = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    running = false;
    following = false;
    options.park();
    tripwire?.arm();
  };

  let steppedFor: CSSNumberish | null = null;
  // Coast: this picture had its frame, and the screen has yet to show it. A task only runs after that, an urgent one before
  // any timer: something a timer changes belongs to the next picture. A message where there are no urgent tasks.
  let making = false;
  let owed = false;
  // Whether the frame asked for is the next picture's. The first one after a rest may have been asked for by something
  // that runs as a picture is being made, and is then the one after it: until it came, changes are drawn at once.
  let following = false;
  const shown = new MessageChannel();
  const made = () => { making = false; };
  shown.port1.onmessage = made;
  const { scheduler } = globalThis as { scheduler?: { postTask?(run: () => void, options: { priority: string }): Promise<void> } };

  const tick = (vsyncAt?: number, immediate = false) => {
    frame = 0;
    if (vsyncAt !== undefined) {
      making = true;
      following = true;
      if (scheduler?.postTask) void scheduler.postTask(made, { priority: "user-blocking" });
      else shown.port2.postMessage(0);
    }
    if (owed) immediate = true;
    owed = false;
    if (destroyed || !running) return;
    // On rAF, use the frame's own timestamp: callbacks can run a couple of ms late after other
    // work, and measured by the clock a late tick followed by an on-time one would look closer
    // than `minFrame` and skip a frame. The timestamps are a whole display frame apart.
    const now = vsyncAt ?? performance.now();
    options.sample(now);
    if (!immediate) {
      const least = minFrame();
      if (wanted && now - lastDrawAt < least && now - lastStepAt < least) {
        schedule();
        return;
      }
      if (!wanted && !woken && now - lastPollAt < least && now - activeAt <= loop.parkAfterMs) {
        lastStepAt = Math.max(lastStepAt, now);
        schedule();
        return;
      }
    }
    woken = false;
    lastPollAt = now;
    const { draw: wants, awake } = options.wants(now);
    // Coast: motion takes one step for each picture on the screen, however often it is drawn. A second one
    // would change the page again, and what watches the page would ask for the next, over and over.
    const screen = document.timeline.currentTime;
    const again = immediate && screen !== null && screen === steppedFor;
    const dt = again ? 0 : Math.min(Math.max(0, now - lastStepAt), loop.stepCapMs) / 1000;
    if (
      wants &&
      (immediate || now - lastDrawAt >= minFrame()) &&
      options.inFlight() < loop.framesInFlight
    ) {
      if (!again) lastStepAt = Math.max(lastStepAt, now);
      steppedFor = screen;
      const previous = lastDrawAt;
      lastDrawAt = now;
      const late = now - previous - iosFrameMs + behind;
      behind = late > iosFrameMs ? 0 : Math.min(Math.max(late, 0), iosFrameMs / 2);
      const from = telemetry.timing ? performance.now() : undefined;
      if (options.draw(now, dt)) {
        if (from !== undefined) telemetry.worked(performance.now() - from);
        telemetry.tick(TelemetryCounter.frame);
        // A gap only counts while motion was continuous across it.
        if (wanted && now - previous >= frameGapMs && Number.isFinite(previous))
          telemetry.tick(TelemetryCounter.gap, now - previous);
      }
      activeAt = now;
    } else if (wants && now - lastStepAt >= minFrame()) {
      // The worker is behind, or still compiling its first frame: motion keeps time, and the next
      // posted frame shows where it got to instead of motion freezing until the worker catches up.
      lastStepAt = now;
      options.step(now, dt);
      activeAt = now;
    } else if (!wants && !awake) {
      // Idle time must not count as motion when something starts again.
      lastStepAt = Math.max(lastStepAt, now);
    }
    wanted = wants;
    if (!wants && !awake && now - activeAt > loop.parkAfterMs) park();
    else schedule();
  };

  const schedule = () => {
    if (destroyed) return;
    frame = requestAnimationFrame(tick);
  };

  const tripwire = createTripwire(() => pacer.wake());

  // A hidden page draws nothing; coming back wakes the loop to catch up.
  const onVisibility = () => {
    if (document.visibilityState === "visible") pacer.wake();
    else if (running) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      running = false;
      following = false;
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  const pacer: Pacer = {
    get running() {
      return running;
    },
    drawNow() {
      if (destroyed || document.visibilityState === "hidden") return;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      activeAt = performance.now();
      woken = true;
      running = true;
      tick(undefined, true);
    },
    drawWithPage() {
      if (running && frame && following && !making) owed = true;
      else pacer.drawNow();
    },
    wake() {
      if (destroyed || document.visibilityState === "hidden") return;
      activeAt = performance.now();
      woken = true;
      if (running) return;
      // Parked time is not motion time, and no gap spans it.
      lastStepAt = performance.now();
      wanted = false;
      running = true;
      schedule();
    },
    destroy() {
      destroyed = true;
      running = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      shown.port1.close();
      tripwire?.destroy();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
  return pacer;
}
