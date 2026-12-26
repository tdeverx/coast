import type {
  BackdropReading,
  DisplayListPatch,
  FrameUpdate,
  PageMessage,
  Picture,
  PreparedMotion,
  WorkerMessage,
} from "../protocol";
import type { Telemetry } from "../scene/telemetry";
import { isAppleTouchDevice, isGecko } from "../scene/ios/detect";
import { wipe } from "./sheet";
import RenderWorker from "./worker.ts?worker&inline";

const supported = (): boolean =>
  typeof Worker !== "undefined" &&
  typeof OffscreenCanvas !== "undefined" &&
  typeof HTMLCanvasElement !== "undefined" &&
  "transferControlToOffscreen" in HTMLCanvasElement.prototype;

/**
 * A worker started before any scene needed it (or recycled from a disposed scene), so its GL
 * context and compiled shaders are ready by the time the next scene arrives.
 */
let warm: {
  worker: Worker;
  pictures: boolean;
  ready: boolean;
  epoch: number;
  failure: string | null;
  detach: () => void;
  idleTimer?: ReturnType<typeof setTimeout>;
} | null = null;

/** How long a recycled worker waits for a new scene before freeing its WebGL2 context. */
const RECYCLE_IDLE_MS = 15_000;
/** A worker can silently stop before startup or between frames, e.g. after GPU loss. */
const RESPONSE_TIMEOUT_MS = 15_000;
let nextEpoch = 1;
let unloadBound = false;

function disposeWarm(): void {
  if (!warm) return;
  const target = warm;
  warm = null;
  if (target.idleTimer !== undefined) clearTimeout(target.idleTimer);
  target.detach();
  const msg: PageMessage = { type: "dispose" };
  target.worker.postMessage(msg, []);
}

function bindUnload(): void {
  if (unloadBound || typeof window === "undefined") return;
  unloadBound = true;
  window.addEventListener("pagehide", disposeWarm, { passive: true });
}

/** Marks, once per page, when the first renderer was ready to draw. */
let readyMarked = false;
const markReady = () => {
  if (readyMarked) return;
  readyMarked = true;
  if (typeof performance !== "undefined" && typeof performance.mark === "function")
    performance.mark("liquid-glass:worker");
};

/**
 * Starts the render worker now: creating its WebGL2 context and compiling its shaders takes a
 * while, and needs nothing from the page. The next render client adopts it.
 */
export function warmRenderWorker(): void {
  if (warm || !supported()) return;
  // As the scene starts its client (see scene.ts).
  const pictures = isAppleTouchDevice();
  try {
    const worker = new RenderWorker({ name: "liquid-glass" });
    const onMessage = (event: MessageEvent<WorkerMessage>) => {
      if (event.data.type === "error") started.failure = event.data.message;
      if (event.data.type === "lost") started.ready = false;
      if (event.data.type === "ready") {
        started.ready = true;
        markReady();
      }
    };
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      started.failure = event.message || "The glass worker failed to start";
    };
    const epoch = nextEpoch++;
    const started = {
      worker,
      pictures,
      ready: false,
      epoch,
      failure: null as string | null,
      detach: () => {
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
      },
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    // Counting starts once a client that wants it adopts the worker (see createRenderClient).
    const start: PageMessage = { type: "start", pictures, telemetry: false, epoch };
    worker.postMessage(start, []);
    warm = started;
    bindUnload();
  } catch {
    // The render client tries again, and reports what fails.
  }
}

export interface RenderClient {
  /** `cast`: see the `attach` message. */
  attach(surface: number, canvas: HTMLCanvasElement, cast?: boolean): void;
  detach(surface: number): void;
  display(patch: DisplayListPatch, transfer: Transferable[]): void;
  frame(frame: Omit<FrameUpdate, "type">): void;
  /** Tell the worker what the scene's surfaces can show, to link its shaders ahead of use. */
  prepare(motion: readonly PreparedMotion[]): void;
  /**
   * Frames posted and not yet presented; unbounded until the worker is ready. A frame posted
   * while it compiles would be drawn when it's done, showing the page as it was then.
   */
  inFlight(): number;
  onPresented(listener: (sequence: number, at: number) => void): () => void;
  /** What the worker measured behind surfaces it redrew (only readings that moved). */
  onBackdrop(listener: (readings: readonly BackdropReading[]) => void): () => void;
  dispose(): void;
}

/** Nobody will show the pictures of `message`: free them now. */
function drop(message: WorkerMessage): void {
  if (message.type !== "presented") return;
  for (const { bitmap } of message.pictures ?? []) bitmap.close();
}

export type Canvases = Map<
  number,
  { readonly glass: HTMLCanvasElement | null; readonly cast: HTMLCanvasElement | null }
>;

/** Put what the worker drew on the canvases it is for, all of it in one task. */
export function showPictures(pictures: readonly Picture[], canvases: Canvases): void {
  // Coast: Firefox keeps the canvas on the graphics card only this way (see `wipe`).
  const wipes = isGecko();
  for (const { bitmap, parts } of pictures) {
    for (const part of parts) {
      const canvas = canvases.get(part.surface)?.[part.cast ? "cast" : "glass"];
      if (!canvas) continue;
      const { width, height, canvasWidth, canvasHeight, dx, dy } = part;
      // Even setting the size it has clears a canvas.
      if (canvas.width !== canvasWidth) canvas.width = canvasWidth;
      if (canvas.height !== canvasHeight) canvas.height = canvasHeight;
      const context = canvas.getContext("2d");
      if (!context) continue;
      const whole = !wipes && width === canvasWidth && height === canvasHeight;
      // "copy" would clear the rest of the canvas.
      context.globalCompositeOperation = whole ? "copy" : "source-over";
      if (wipes) wipe(context, dx, dy, width, height);
      else if (!whole) context.clearRect(dx, dy, width, height);
      context.drawImage(bitmap, part.x, part.y, width, height, dx, dy, width, height);
    }
    bitmap.close();
  }
}

/**
 * The page's side of the render worker. It starts the worker, hands it each surface's canvas
 * and forwards display list patches and frames. It counts frames posted against frames
 * presented so the pacer can keep at most a couple in flight.
 *
 * When the worker cannot draw (no OffscreenCanvas, no WebGL2 in workers, a shader that fails),
 * `onError` is called once and the client stops accepting frames until the scene detaches it.
 */
export function createRenderClient(options: {
  pictures: boolean;
  telemetry: Telemetry;
  onError(message: string): void;
  /** The worker can draw: frames posted from now on show the page as it is. */
  onReady(): void;
  onLost(): void;
}): RenderClient {
  const listeners = new Set<(sequence: number, at: number) => void>();
  const backdropListeners = new Set<(readings: readonly BackdropReading[]) => void>();
  /** Sequences posted and not yet presented, oldest first. The worker may skip some. */
  const pending: number[] = [];
  let worker: Worker | null = null;
  let failed = false;
  let ready = false;
  let clientEpoch = 0;
  let unwatchTelemetry: (() => void) | null = null;
  let detachListeners: (() => void) | null = null;
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  /** Where the page keeps its canvases: those of each surface. */
  const canvases: Canvases = new Map();

  const fail = (message: string) => {
    if (failed) return;
    failed = true;
    clearTimeout(watchdog);
    pending.length = 0;
    detachListeners?.();
    detachListeners = null;
    worker?.terminate();
    worker = null;
    options.onError(message);
  };

  const expectResponse = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail("The glass worker stopped responding"), RESPONSE_TIMEOUT_MS);
  };

  const post = (message: PageMessage, transfer: Transferable[] = []) => {
    if (!worker || failed) return false;
    try {
      worker.postMessage(message, transfer);
      return true;
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
      return false;
    }
  };

  if (!supported()) {
    // Reported after this call returns, so the caller has its handlers in place.
    queueMicrotask(() =>
      fail(
        "This browser cannot hand canvases to a worker (OffscreenCanvas), so glass cannot be drawn",
      ),
    );
  } else {
    try {
      // A worker already warming up is taken over; if its options don't match, dispose it instead
      // of leaving an orphaned worker alive.
      let adopted: typeof warm = null;
      if (warm) {
        const candidate = warm;
        warm = null;
        if (candidate.idleTimer !== undefined) clearTimeout(candidate.idleTimer);
        candidate.detach();
        if (candidate.pictures === options.pictures) adopted = candidate;
        else candidate.worker.terminate();
      }
      const created = adopted?.worker ?? new RenderWorker({ name: "liquid-glass" });
      worker = created;
      ready = adopted?.ready ?? false;
      if (!ready) expectResponse();
      clientEpoch = adopted ? adopted.epoch : nextEpoch++;
      if (adopted?.failure) queueMicrotask(() => fail(adopted.failure ?? ""));
      const onMessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (message.epoch !== undefined && message.epoch !== clientEpoch) return drop(message);
        switch (message.type) {
          case "presented": {
            if (message.pictures) showPictures(message.pictures, canvases);
            while (pending.length && (pending[0] ?? Infinity) <= message.sequence) pending.shift();
            if (pending.length) expectResponse();
            else clearTimeout(watchdog);
            // The worker stamps time on its own clock; bring it onto the page's.
            const at = message.at - performance.timeOrigin;
            for (const listener of listeners) listener(message.sequence, at);
            if (message.redrawn) options.telemetry.frame(at, message.redrawn);
            return;
          }
          case "backdrop":
            for (const listener of backdropListeners) listener(message.readings);
            return;
          case "telemetry":
            options.telemetry.merge(message.counters);
            return;
          case "error":
            fail(message.message);
            return;
          case "lost":
            ready = false;
            pending.length = 0;
            expectResponse();
            options.onLost();
            return;
          case "ready":
            clearTimeout(watchdog);
            ready = true;
            markReady();
            options.onReady();
            return;
        }
      };
      const onError = (event: ErrorEvent) => {
        event.preventDefault();
        fail(event.message || "The glass worker failed to start");
      };
      created.addEventListener("message", onMessage);
      created.addEventListener("error", onError);
      detachListeners = () => {
        created.removeEventListener("message", onMessage);
        created.removeEventListener("error", onError);
      };
      // The worker counts only while someone reads its counters: page reporting or a meter.
      const telemetry = options.telemetry;
      if (adopted) post({ type: "telemetry", enabled: telemetry.workerWanted });
      else
        post({
          type: "start",
          pictures: options.pictures,
          telemetry: telemetry.workerWanted,
          epoch: clientEpoch,
        });
      unwatchTelemetry = telemetry.watchWorkerWanted((enabled) =>
        post({ type: "telemetry", enabled }),
      );
    } catch (error) {
      queueMicrotask(() => fail(error instanceof Error ? error.message : String(error)));
    }
  }

  return {
    attach(surface, canvas, cast = false) {
      if (!worker || failed) return;
      if (options.pictures) {
        canvases.set(
          surface,
          cast
            ? { glass: null, ...canvases.get(surface), cast: canvas }
            : { glass: canvas, cast: null },
        );
        post({ type: "attach", surface, canvas: null, cast });
        return;
      }
      let offscreen: OffscreenCanvas;
      try {
        offscreen = canvas.transferControlToOffscreen();
      } catch (error) {
        fail(error instanceof Error ? error.message : String(error));
        return;
      }
      post({ type: "attach", surface, canvas: offscreen, cast }, [offscreen]);
    },
    detach(surface) {
      canvases.delete(surface);
      post({ type: "detach", surface });
    },
    display(patch, transfer) {
      if (!post({ type: "display", patch }, transfer)) {
        // Nobody will draw them: free the bitmaps now.
        for (const upload of patch.bitmaps) upload.image.close();
      }
    },
    frame(frame) {
      const message: FrameUpdate = { type: "frame", ...frame };
      if (post(options.telemetry.tracing ? { ...message, trace: true } : message)) {
        if (!pending.length) expectResponse();
        pending.push(frame.sequence);
      }
    },
    prepare(motion) {
      post({ type: "prepare", motion });
    },
    inFlight() {
      // The scene handles errors in a microtask. A draw already queued before it
      // must not start DOM capture on a browser missing OffscreenCanvas.
      return ready && !failed ? pending.length : Number.POSITIVE_INFINITY;
    },
    onPresented(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onBackdrop(listener) {
      backdropListeners.add(listener);
      return () => backdropListeners.delete(listener);
    },
    dispose() {
      clearTimeout(watchdog);
      const closing = worker;
      const canRecycle = closing !== null && !failed && ready && warm === null;
      detachListeners?.();
      detachListeners = null;
      unwatchTelemetry?.();
      unwatchTelemetry = null;
      worker = null;
      failed = true;
      pending.length = 0;
      listeners.clear();
      backdropListeners.clear();
      canvases.clear();
      if (canRecycle) {
        const recycledEpoch = nextEpoch++;
        const onMessage = (event: MessageEvent<WorkerMessage>) => {
          if (event.data.epoch !== undefined && event.data.epoch !== recycledEpoch)
            return drop(event.data);
          if (event.data.type === "error") pooled.failure = event.data.message;
          if (event.data.type === "lost") pooled.ready = false;
          if (event.data.type === "ready") pooled.ready = true;
        };
        const onError = (event: ErrorEvent) => {
          event.preventDefault();
          pooled.failure = event.message || "The glass worker failed";
        };
        const pooled: NonNullable<typeof warm> = {
          worker: closing,
          pictures: options.pictures,
          ready: true,
          epoch: recycledEpoch,
          failure: null,
          detach: () => {
            closing.removeEventListener("message", onMessage);
            closing.removeEventListener("error", onError);
          },
          idleTimer: setTimeout(() => {
            if (warm === pooled) disposeWarm();
          }, RECYCLE_IDLE_MS),
        };
        closing.addEventListener("message", onMessage);
        closing.addEventListener("error", onError);
        const resetMessage: PageMessage = { type: "reset", epoch: recycledEpoch };
        closing.postMessage(resetMessage, []);
        warm = pooled;
        bindUnload();
        return;
      }
      if (closing) {
        const disposeMessage: PageMessage = { type: "dispose" };
        closing.postMessage(disposeMessage, []);
        // If the worker was mid-compile or wedged before processing "dispose", ensure it terminates.
        if (!ready) setTimeout(() => closing.terminate(), 2000);
      }
    },
  };
}
