import type {
  BackdropReading,
  FrameMessage,
  PageMessage,
  PreparedMotion,
  WorkerMessage,
} from "../protocol";
import { Renderer, type Timings } from "./renderer";

/**
 * The render worker. It owns one WebGL2 context on its own OffscreenCanvas and the placeholder
 * canvas of every glass surface. It never schedules work of its own: a `frame` message draws
 * (at most every 6.25 ms, so two frames per 120 Hz refresh never queue up), everything else
 * only updates state. Between messages it is idle.
 */

// Keep the worker's scope local to this module without adding WebWorker globals to Coast's DOM types.
const scope = globalThis as unknown as {
  postMessage(message: WorkerMessage, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<PageMessage>) => void): void;
  close(): void;
};

/** Slightly under a 120 Hz period, so timing jitter never makes the worker skip a refresh. */
const MIN_GAP_MS = 6.25;
/**
 * Held on iOS and never touched. WebKit reports every canvas that is resized and every bitmap
 * that is handed over to the garbage collector at its full size, several MB a frame, and collects
 * once what was reported passes the size of the heap. This worker's heap is so small that it
 * collected on nearly every frame of a moving menu, 2 to 4 ms each, for nothing. A buffer this
 * size counts as heap, so it collects a few times a second at most; as nothing is ever written
 * to it, it takes address space but no memory.
 */
const BALLAST_BYTES = 256 * 1024 * 1024;
const TELEMETRY_EVERY_MS = 250;
/** How often startup asks whether its shaders have linked, where it can without waiting. */
const START_POLL_MS = 2;
/**
 * Glass variants a scene may draw later are linked ahead of use (see `Renderer.warm`) from this
 * long after the first frame is presented, so they never hold back the first frames.
 */
const WARM_AFTER_MS = 32;
/** How often background links are looked in on. */
const WARM_POLL_MS = 16;
/**
 * Where links can't be watched, warming holds the worker for each link: it waits until no frame
 * has been drawn for this long (nothing is moving), and leaves as long between links.
 */
const WARM_IDLE_MS = 300;

const CONTEXT = {
  antialias: false,
  alpha: true,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: "high-performance",
  depth: false,
  stencil: false,
} as const;

let renderer: Renderer | null = null;
let canvas: OffscreenCanvas | null = null;
/** Whether the page puts what is drawn on its canvases itself (see `Picture`). */
let pictures = false;
let telemetry = false;
let ballast: ArrayBuffer | null = null;
let epoch = 0;
let latest: FrameMessage | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Draws the last frame again when it left something for later (see `Timings.held`). */
let heldTimer: ReturnType<typeof setTimeout> | undefined;
let lastDraw = -Infinity;
let startTimer: ReturnType<typeof setTimeout> | undefined;
let warmTimer: ReturnType<typeof setTimeout> | undefined;
/** Whether this scene has presented a frame (warming starts after it). */
let presentedOnce = false;
/** What the page says its surfaces can show (see `PreparedMotion`). */
let prepared: readonly PreparedMotion[] = [];
/**
 * The browser presents placeholder canvases in tasks of its own after a frame's task (WebKit
 * copies each canvas there), invisible to the timings above. A message posted at the end of a
 * frame is handled once those are done: its delay is `worker.commit`. Made once counting starts.
 */
let commitProbe: MessageChannel | null = null;

function probeCommit(): void {
  if (!commitProbe) {
    commitProbe = new MessageChannel();
    commitProbe.port1.onmessage = (event: MessageEvent<number>) => {
      if (telemetry) count("worker.commit", performance.now() - event.data);
    };
  }
  commitProbe.port2.postMessage(performance.now());
}

const reported = new Set<string>();

const counters = new Map<string, { count: number; ms: number }>();
let telemetryTimer: ReturnType<typeof setTimeout> | undefined;

/** How often to look whether the GPU has finished the last frame, while one waits for it. */
const BACKLOG_POLL_MS = 1;
/** How often to look for finished backdrop readbacks while any are pending. */
const READBACK_POLL_MS = 4;
/** A reading is sent again only once it moves this much (0..1), so a still page stays quiet. */
const READING_STEP = 0.02;
let readbackTimer: ReturnType<typeof setTimeout> | undefined;
const lastReadings = new Map<number, BackdropReading>();

function scheduleReadback(): void {
  if (readbackTimer !== undefined || !renderer || renderer.lost) return;
  const delay = renderer.nextReadingPollMs(READBACK_POLL_MS);
  if (delay >= 0) readbackTimer = setTimeout(pollReadings, delay);
}

/**
 * Send backdrop readings the GPU has finished, then keep polling (briefly) while more are on
 * their way. Readings that barely moved since the last one sent for that surface are dropped.
 */
function pollReadings(): void {
  readbackTimer = undefined;
  if (!renderer || renderer.lost) return;
  let readings: BackdropReading[];
  try {
    readings = renderer.readings();
  } catch (error) {
    fail(messageOf(error));
    return;
  }
  const fresh: BackdropReading[] = [];
  for (const reading of readings) {
    const last = lastReadings.get(reading.id);
    if (
      last &&
      Math.abs(last.luma - reading.luma) < READING_STEP &&
      Math.abs(last.contrast - reading.contrast) < READING_STEP &&
      Math.abs(last.bright - reading.bright) < READING_STEP &&
      Math.abs(last.detail - reading.detail) < READING_STEP
    )
      continue;
    lastReadings.set(reading.id, reading);
    fresh.push(reading);
  }
  if (fresh.length) post({ type: "backdrop", readings: fresh, epoch });
  scheduleReadback();
}

function post(message: WorkerMessage): void {
  scope.postMessage(message);
}

function fail(message: string): void {
  if (reported.has(message)) return;
  reported.add(message);
  post({ type: "error", message, epoch });
}

function start(options: { pictures: boolean; telemetry: boolean; epoch?: number }): void {
  pictures = options.pictures;
  telemetry = options.telemetry;
  epoch = options.epoch ?? 0;
  if (typeof OffscreenCanvas === "undefined") {
    fail("OffscreenCanvas is not available in workers here, so glass cannot be drawn");
    return;
  }
  if (pictures && !ballast) {
    try {
      ballast = new ArrayBuffer(BALLAST_BYTES);
    } catch {
      // Without the room for it, frames are only less even.
    }
  }
  canvas = new OffscreenCanvas(256, 256);
  const gl = canvas.getContext("webgl2", { ...CONTEXT, desynchronized: pictures });
  if (!gl) {
    fail("WebGL2 is not available in workers here, so glass cannot be drawn");
    return;
  }
  canvas.addEventListener("webglcontextlost", (event) => {
    // Without preventDefault the context would never be restored.
    event.preventDefault();
    renderer?.lose();
    // The restored context links its programs afresh: warm them again after its first frame.
    presentedOnce = false;
    if (warmTimer) clearTimeout(warmTimer);
    warmTimer = undefined;
    post({ type: "lost", epoch });
  });
  canvas.addEventListener("webglcontextrestored", () => {
    const restored = canvas?.getContext("webgl2", { ...CONTEXT, desynchronized: pictures }) ?? null;
    if (!renderer || !restored) return;
    try {
      renderer.restore(restored);
    } catch (error) {
      fail(messageOf(error));
      return;
    }
    // The page requests a fresh frame, including any input received during recovery.
    post({ type: "ready", epoch });
  });
  try {
    renderer = new Renderer(canvas, gl, pictures);
  } catch (error) {
    fail(messageOf(error));
    return;
  }
  pollStart();
}

/**
 * Ready once the startup shaders have linked. Where links can be watched, the worker keeps
 * handling messages meanwhile (canvases, display lists and their uploads) instead of blocking.
 */
function pollStart(): void {
  startTimer = undefined;
  const starting = renderer;
  if (!starting) return;
  let started: boolean;
  try {
    started = starting.start();
  } catch (error) {
    renderer = null;
    starting.dispose();
    fail(messageOf(error));
    return;
  }
  if (!started) {
    // A lost context drops what was linking; its restore reports ready instead.
    if (starting.startPending) startTimer = setTimeout(pollStart, START_POLL_MS);
    return;
  }
  post({ type: "ready", epoch });
}

/** Link what the scene may draw next, after its first frame, without holding back any frame. */
function scheduleWarm(delay: number): void {
  if (warmTimer !== undefined || !presentedOnce || !renderer || renderer.lost) return;
  warmTimer = setTimeout(warm, delay);
}

function warm(): void {
  warmTimer = undefined;
  if (!renderer || renderer.lost) return;
  if (!renderer.linksInBackground) {
    // Each link holds the worker: only while nothing is moving, and one at a time.
    const idle = performance.now() - lastDraw;
    if (latest || timer !== undefined || idle < WARM_IDLE_MS) {
      scheduleWarm(Math.max(WARM_POLL_MS, WARM_IDLE_MS - idle));
      return;
    }
  }
  let more: boolean;
  try {
    more = renderer.warm(prepared);
  } catch (error) {
    fail(messageOf(error));
    return;
  }
  if (more) scheduleWarm(renderer.linksInBackground ? WARM_POLL_MS : WARM_IDLE_MS);
}

/** Reset scene state while keeping the WebGL2 context and compiled shaders warm for reuse. */
function reset(nextEpoch: number): void {
  epoch = nextEpoch;
  if (timer) clearTimeout(timer);
  timer = undefined;
  clearTimeout(heldTimer);
  if (readbackTimer) clearTimeout(readbackTimer);
  readbackTimer = undefined;
  latest = null;
  lastDraw = -Infinity;
  if (warmTimer) clearTimeout(warmTimer);
  warmTimer = undefined;
  // What was linked stays linked; the next scene says what it needs.
  presentedOnce = false;
  prepared = [];
  lastReadings.clear();
  reported.clear();
  setTelemetry(false);
  renderer?.reset();
}

function schedule(): void {
  if (timer) return;
  const wait = lastDraw + MIN_GAP_MS - performance.now();
  if (wait <= 0) {
    draw();
    return;
  }
  timer = setTimeout(() => {
    timer = undefined;
    draw();
  }, wait);
}

function draw(): void {
  if (!latest) return;
  if (renderer && !renderer.lost && !renderer.ready) {
    // The GPU is behind: this frame waits for it, and gives way to any newer one meanwhile. It
    // costs hardly any throughput and is what keeps glass with the finger.
    timer = setTimeout(() => {
      timer = undefined;
      draw();
    }, BACKLOG_POLL_MS);
    return;
  }
  const frame = latest;
  latest = null;
  clearTimeout(heldTimer);
  const started = performance.now();
  lastDraw = started;
  let timings: Timings | null = null;
  if (renderer && !renderer.lost) {
    try {
      timings = renderer.render(frame);
    } catch (error) {
      fail(messageOf(error));
    }
  }
  scheduleReadback();
  // Acknowledging a blank frame would hide the CSS body and native labels.
  if (!timings || renderer?.lost) return;
  if (timings.held) {
    heldTimer = setTimeout(() => {
      latest ??= frame;
      schedule();
    }, timings.held);
  }
  const drawn = renderer?.takePictures() ?? [];
  const message: WorkerMessage = {
    type: "presented",
    sequence: frame.sequence,
    at: performance.timeOrigin + performance.now(),
    ...(timings.redrawn && { redrawn: timings.redrawn }),
    ...(drawn.length && { pictures: drawn }),
    epoch,
  };
  scope.postMessage(
    message,
    drawn.map(({ bitmap }) => bitmap),
  );
  if (!presentedOnce) {
    presentedOnce = true;
    scheduleWarm(WARM_AFTER_MS);
  }
  if (telemetry) {
    probeCommit();
    count("worker.present", performance.now() - started);
    count("worker.underlay", timings.underlay);
    count("worker.frost", timings.frost);
    count("worker.glass", timings.glass, timings.surfaces);
    count("worker.copy", timings.copy, timings.surfaces);
    // Counts only: placeholders redrawn in part, and kilopixels redrawn.
    if (timings.partial) count("worker.partial", 0, timings.partial);
    count("worker.kpx", 0, Math.round(timings.pixels / 1000));
    if (!telemetryTimer) telemetryTimer = setTimeout(report, TELEMETRY_EVERY_MS);
  }
}

function count(name: string, ms: number, times = 1): void {
  const entry = counters.get(name);
  if (entry) {
    entry.count += times;
    entry.ms += ms;
  } else counters.set(name, { count: times, ms });
}

function report(): void {
  telemetryTimer = undefined;
  if (!counters.size) return;
  const out: Record<string, { count: number; ms: number }> = {};
  for (const [name, entry] of counters) out[name] = { count: entry.count, ms: entry.ms };
  counters.clear();
  post({ type: "telemetry", counters: out, epoch });
}

/** Count, or stop counting and drop what was counted, as someone starts or stops reading it. */
function setTelemetry(enabled: boolean): void {
  if (enabled === telemetry) return;
  telemetry = enabled;
  if (enabled) return;
  counters.clear();
  if (telemetryTimer) clearTimeout(telemetryTimer);
  telemetryTimer = undefined;
}

function dispose(): void {
  if (timer) clearTimeout(timer);
  clearTimeout(heldTimer);
  if (startTimer) clearTimeout(startTimer);
  if (warmTimer) clearTimeout(warmTimer);
  if (telemetryTimer) clearTimeout(telemetryTimer);
  if (readbackTimer) clearTimeout(readbackTimer);
  renderer?.dispose();
  renderer = null;
  canvas = null;
  ballast = null;
  scope.close();
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function handle(message: PageMessage): void {
  switch (message.type) {
    case "start":
      start(message);
      return;
    case "attach":
      renderer?.attach(message.surface, message.canvas, message.cast);
      return;
    case "detach":
      renderer?.detach(message.surface);
      lastReadings.delete(message.surface);
      return;
    case "display":
      if (renderer) renderer.display(message.patch);
      else for (const upload of message.patch.bitmaps) upload.image.close();
      return;
    case "frame":
      // Filled in as frames arrive, not as they are drawn: a frame replaced before it is drawn
      // may be the one that carried a change. Without a renderer the worker has failed.
      if (!renderer) return;
      latest = renderer.complete(message);
      schedule();
      return;
    case "telemetry":
      setTelemetry(message.enabled);
      return;
    case "prepare":
      prepared = message.motion;
      scheduleWarm(WARM_POLL_MS);
      return;
    case "reset":
      reset(message.epoch);
      return;
    case "dispose":
      dispose();
      return;
  }
}

scope.addEventListener("message", (event: MessageEvent<PageMessage>) => {
  try {
    handle(event.data);
  } catch (error) {
    fail(messageOf(error));
  }
});
