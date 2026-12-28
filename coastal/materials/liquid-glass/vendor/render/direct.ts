import type { BackdropReading, FrameMessage } from "../protocol";
import { type RenderClient, showPictures, type Canvases } from "./client";
import { Renderer } from "./renderer";
import { createSheet } from "./sheet";
import { closeCard, openCard } from "../scene/cards";
import { showsFromElement } from "../scene/ios/detect";

/** Coast: how often the next shader is prepared, and how long nothing must have moved first where that holds the page. */
const WARM_POLL_MS = 50;
const WARM_IDLE_MS = 400;
/** Coast: this long after the last picture, what only a deeper stack of glass needed is let go. */
const REST_MS = 1200;
/** Coast: a browser that gives the graphics card back does so within about a second. After this long it won't, and only a new canvas helps. */
const RESTORE_MS = 3000;

type ClientOptions = Parameters<typeof import("./client").createRenderClient>[0];

/**
 * Coast's single-lens experiment: the same WebGL2 renderer as the worker, but geometry
 * and pixels are submitted in the same window task. No worker placeholder copy can
 * arrive after the DOM has already moved to a newer position.
 */
export function createDirectRenderClient(options: ClientOptions): RenderClient {
  const canvases: Canvases = new Map();
  const listeners = new Set<(sequence: number, at: number) => void>();
  const readings = new Set<(batch: readonly BackdropReading[]) => void>();
  const last = new Map<number, BackdropReading>();
  const contextOptions: WebGLContextAttributes = {
    antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false,
    powerPreference: "high-performance", depth: false, stencil: false, desynchronized: false,
  };
  let renderer: Renderer | null = null;
  let card: WebGL2RenderingContext | undefined;
  let scratch: OffscreenCanvas | HTMLCanvasElement | undefined;
  let ready = false;
  let disposed = false;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  let meterTimer: ReturnType<typeof setTimeout> | undefined;
  let redrawTimer: ReturnType<typeof setTimeout> | undefined;
  let warmTimer: ReturnType<typeof setTimeout> | undefined;
  let restTimer: ReturnType<typeof setTimeout> | undefined;
  let lostTimer: ReturnType<typeof setTimeout> | undefined;
  let lastDraw = -Infinity;

  const fail = (error: unknown) => {
    if (disposed) return;
    ready = false;
    options.onError(error instanceof Error ? error.message : String(error), error);
  };
  const meter = (starting = false) => {
    if (!starting) meterTimer = undefined;
    if (!renderer || !ready || disposed) return;
    try {
      const fresh = renderer.readings(starting).filter((sample) => {
        const prev = last.get(sample.id);
        if (prev && Math.abs(prev.luma - sample.luma) < .02 &&
          Math.abs(prev.contrast - sample.contrast) < .02 &&
          Math.abs(prev.bright - sample.bright) < .02 &&
          Math.abs(prev.detail - sample.detail) < .02) return false;
        last.set(sample.id, sample);
        return true;
      });
      if (fresh.length) for (const listener of readings) listener(fresh);
      if (!starting) watchMeter();
    } catch (error) { fail(error); }
  };
  const watchMeter = () => {
    if (!renderer || meterTimer !== undefined || !ready) return;
    const delay = renderer.nextReadingPollMs(4);
    if (delay >= 0) meterTimer = setTimeout(() => meter(), delay);
  };
  const poll = () => {
    if (!renderer || disposed) return;
    try {
      if (!renderer.start()) {
        if (renderer.startPending) startTimer = setTimeout(poll, 2);
        return;
      }
      if (!renderer.prepared()) { startTimer = setTimeout(poll, 8); return; }
      ready = true;
      options.onReady();
    } catch (error) { fail(error); }
  };
  // Coast: link what the page may draw next after its first frame, as the worker does. Without this
  // the first hub to open waited for its programs (200 to 280 ms on an M4).
  const scheduleWarm = (delay: number) => {
    if (warmTimer !== undefined || !ready || disposed || lastDraw === -Infinity) return;
    warmTimer = setTimeout(warm, delay);
  };
  const warm = () => {
    warmTimer = undefined;
    if (!renderer || !ready || disposed || renderer.lost) return;
    const { linksInBackground } = renderer, idle = performance.now() - lastDraw;
    // Never put off otherwise: a page that keeps moving would still be unprepared when a side opens.
    if (!linksInBackground && idle < WARM_IDLE_MS) return scheduleWarm(WARM_IDLE_MS - idle);
    try {
      if (renderer.warm()) scheduleWarm(linksInBackground ? WARM_POLL_MS : WARM_IDLE_MS);
    } catch (error) { fail(error); }
  };
  const lost = (event: Event) => {
    event.preventDefault();
    ready = false;
    // Counted before anything is let go of.
    options.onLost();
    renderer?.lose();
    // Coast: Chrome keeps the card from a page for two minutes once it was lost twice, and one that made too many
    // pictures loses the oldest. Neither is ever told to have come back.
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => fail("The graphics card was taken away"), RESTORE_MS);
  };
  const restored = () => {
    clearTimeout(lostTimer);
    if (disposed || !scratch || !renderer) return;
    try {
      const gl = scratch.getContext("webgl2", contextOptions) as WebGL2RenderingContext | null;
      if (!gl) throw new Error("WebGL2 could not be restored");
      renderer.restore(gl);
      lastDraw = -Infinity;
      ready = true;
      options.onReady();
    } catch (error) { fail(error); }
  };
  const draw = (frame: FrameMessage) => {
    if (!renderer || !ready || disposed || renderer.lost) return;
    try {
      clearTimeout(redrawTimer);
      // Coast: reading a buffer can wait for all the card was given, so it is done while that is nothing.
      meter(true);
      // Coast: which glass was drawn is told here too, while somebody listens (see `subscribeFrames`).
      const metrics = renderer.render(options.telemetry.tracing ? { ...frame, trace: true } : frame);
      showPictures(renderer.takePictures(), canvases);
      renderer.left();
      const at = performance.now();
      if (lastDraw === -Infinity) { renderer.mark(); lastDraw = at; scheduleWarm(WARM_POLL_MS); }
      lastDraw = at;
      // The scene's layout writes and sequence bookkeeping finish in this same task.
      queueMicrotask(() => {
        if (!ready || disposed) return;
        for (const listener of listeners) listener(frame.sequence, at);
        if (metrics.redrawn) options.telemetry.frame(at, metrics.redrawn);
      });
      clearTimeout(restTimer);
      restTimer = setTimeout(() => { if (renderer && ready && !disposed && !renderer.lost) renderer.settle(); }, REST_MS);
      if (metrics.held) redrawTimer = setTimeout(() => draw(frame), metrics.held);
      watchMeter();
    } catch (error) { fail(error); }
  };
  // Match worker-client startup: the scene registers its callbacks before onReady.
  queueMicrotask(() => {
    if (disposed) return;
    try {
      // Coast: an element is shown without a detour through memory (see `createSheet`).
      scratch = showsFromElement() ? document.createElement("canvas") : new OffscreenCanvas(256, 256);
      const gl = scratch.getContext("webgl2", contextOptions) as WebGL2RenderingContext | null;
      if (!gl) throw new Error("WebGL2 is not available for the direct renderer");
      openCard(card = gl);
      const made = renderer = new Renderer(scratch, gl, true, scratch instanceof HTMLCanvasElement ? createSheet(scratch) : undefined);
      made.shows = () => showPictures(made.takePictures(), canvases);
      // Surfaces may have already attached while context startup was deferred.
      for (const [id, pair] of canvases) {
        if (pair.glass) renderer.attach(id, null);
        if (pair.cast) renderer.attach(id, null, true);
      }
      scratch.addEventListener("webglcontextlost", lost);
      scratch.addEventListener("webglcontextrestored", restored);
      poll();
    } catch (error) { fail(error); }
  });
  return {
    attach(id, canvas, cast = false) {
      canvases.set(id, cast ? { glass: null, ...canvases.get(id), cast: canvas } : { glass: canvas, cast: null });
      renderer?.attach(id, null, cast);
    },
    detach(id) {
      canvases.delete(id);
      last.delete(id);
      renderer?.detach(id);
    },
    display(patch) {
      if (!renderer || disposed) {
        for (const { image } of patch.bitmaps) image.close();
        return;
      }
      try { renderer.display(patch); } catch (error) { fail(error); }
    },
    frame(frame) {
      if (!renderer || !ready || disposed) return;
      try { draw(renderer.complete({ type: "frame", ...frame })); } catch (error) { fail(error); }
    },
    prepare() {},
    inFlight: () => ready && !disposed ? 0 : Infinity,
    onPresented(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    onBackdrop(listener) { readings.add(listener); return () => readings.delete(listener); },
    dispose() {
      disposed = true;
      ready = false;
      clearTimeout(startTimer);
      clearTimeout(meterTimer);
      clearTimeout(redrawTimer);
      clearTimeout(warmTimer);
      clearTimeout(restTimer);
      clearTimeout(lostTimer);
      scratch?.removeEventListener("webglcontextlost", lost);
      scratch?.removeEventListener("webglcontextrestored", restored);
      if (card) closeCard(card);
      renderer?.dispose();
      canvases.clear();
      listeners.clear();
      readings.clear();
      last.clear();
    },
  };
}
