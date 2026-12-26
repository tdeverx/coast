import type { BackdropReading } from "../protocol";
import {
  abortProgram,
  beginProgram,
  completionQuery,
  createTarget,
  deleteTarget,
  finishProgram,
  drawState,
  type GL,
  linkDone,
  type PendingProgram,
  type Target,
  uniforms,
} from "./gl";
import fullscreenVertex from "./shaders/fullscreen.vert.glsl?raw";
import measureFragment from "./shaders/measure.frag.glsl?raw";

/**
 * Measures what is behind each redrawn surface, on the GPU, and reads the numbers back without
 * stalling: every surface drawn in a frame writes one texel (mean luma, variation, bright share)
 * of a small target (one draw per backdrop measured), the frame ends with one `readPixels` into
 * a pixel buffer and a fence, and `collect` picks the result up once the GPU has passed the fence
 * (usually a few ms later).
 * The page turns readings into the surface's tone, dimming and shadow (core/adapt.ts).
 *
 * Picking a result up is still a round trip to the GPU process in Chromium, which waits behind
 * everything queued there, so readbacks are spaced out: glass that redraws every frame (content
 * scrolling under it) is measured a few times a second, which is as fast as its tone eases
 * anyway. A measurement that came too soon is kept and made once the gap has passed, so the last
 * thing behind a surface is always the one measured.
 */

/** Texels per row of the target; more surfaces than this in one frame wait for a later one. */
const WIDTH = 64;
/** Readbacks in flight at once; a frame that finds them all busy measures nothing. */
const BUFFERS = 3;
/** The least time between readbacks, ms. */
const READBACK_GAP_MS = 120;
/** Coast: a result is picked up by now, even if the way to it never got clear, ms. */
const LATE_MS = 3000;
/** Coast: a scout back within this found nothing in its way, ms: two looks, for a timer that runs late. */
const CLEAR_MS = 9;
/** While its program links, whether it has is asked at most this often, ms. */
const LINK_POLL_MS = 4;

interface Waiting {
  readonly backdrop: WebGLTexture;
  readonly box: readonly [number, number, number, number];
  readonly viewport: { width: number; height: number };
}

interface Readback {
  readonly buffer: WebGLBuffer;
  sync: WebGLSync | null;
  ids: number[];
  /** When it was asked for. */
  at: number;
}

const UNIFORMS = ["uBackdrop", "uViewport", "uBoxes", "uOffset"] as const;

export class BackdropMeter {
  /**
   * Null while the program links: measurements wait meanwhile (see `measure`), so the first frame
   * never waits for the meter where links can be watched.
   */
  private program: WebGLProgram | null = null;
  private u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null> | null = null;
  private linking: PendingProgram | null;
  private readonly completion: number | null;
  private linkPolledAt = -Infinity;
  /** Coast: the card is making something slow, so nothing may be asked of it. */
  held = false;
  private readonly target: Target;
  private readonly idle: Readback[] = [];
  private readonly pending: Readback[] = [];
  /** This frame's measurements, drawn at `flush`: texel x measures `ids[x]` over `queued[x]`. */
  private ids: number[] = [];
  private readonly queued: Waiting[] = [];
  private readonly boxes = new Float32Array(WIDTH * 4);
  private readonly bytes = new Uint8Array(WIDTH * 4);
  /** Measurements asked for too soon after the last readback, by surface. */
  private readonly waiting = new Map<number, Waiting>();
  /** Coast: of those, whose backdrop was painted over before it was their turn. A frame paints it again (see `ready`). */
  private readonly lost = new Set<number>();
  /** Whether this frame's measurements are being gathered for a readback. */
  private gathering = false;
  private readAt = -Infinity;
  /** Coast: sent ahead to see whether anything stands in the way (see `clear`). */
  private scout: { readonly sync: WebGLSync; readonly at: number } | null = null;

  static begin(gl: GL): PendingProgram {
    return beginProgram(gl, "measure", fullscreenVertex, measureFragment);
  }

  constructor(
    private readonly gl: GL,
    pending?: PendingProgram,
  ) {
    this.linking = pending ?? BackdropMeter.begin(gl);
    this.completion = completionQuery(gl);
    this.target = createTarget(gl, WIDTH, 1);
    for (let i = 0; i < BUFFERS; i += 1) {
      const buffer = gl.createBuffer();
      this.idle.push({ buffer, sync: null, ids: [], at: 0 });
    }
  }

  /**
   * Whether the program has linked, taking it in once it has; never waits where links can be
   * watched. Where they can't, the first measurement finishes the link.
   */
  private linked(): boolean {
    if (this.program) return true;
    const pending = this.linking;
    if (!pending) return false;
    if (this.completion !== null) {
      if (this.held) return false;
      const now = performance.now();
      if (now - this.linkPolledAt < LINK_POLL_MS) return false;
      this.linkPolledAt = now;
      if (!linkDone(this.gl, pending, this.completion)) return false;
    }
    this.linking = null;
    const gl = this.gl;
    const program = finishProgram(gl, pending);
    this.program = program;
    this.u = uniforms(gl, program, UNIFORMS);
    drawState(gl).use(program);
    gl.uniform1i(this.u.uBackdrop, 0);
    return true;
  }

  /** Whether readbacks are waiting for the GPU. */
  get busy(): boolean {
    return this.pending.length > 0 || this.waiting.size > 0;
  }

  /**
   * Milliseconds until the worker should next call `collect()`, or -1 when idle. Avoids polling
   * every 4 ms while waiting out the 120 ms readback gap with no in-flight GPU fence.
   */
  nextPollMs(pollMs: number): number {
    if (this.pending.length > 0) return pollMs;
    if (this.waiting.size > 0 && !this.program) return pollMs;
    if (this.waiting.size > this.lost.size && this.idle.length > 0) {
      const remaining = READBACK_GAP_MS - (performance.now() - this.readAt);
      return Math.max(pollMs, Math.ceil(remaining));
    }
    return -1;
  }

  /**
   * Coast: whether what waits would be measured now. Until then a backdrop that is painted over need not be painted for
   * it: upstream did that with every frame, and so painted most of the page anew while badges came into sight.
   */
  ready(): boolean {
    return performance.now() - this.readAt >= READBACK_GAP_MS && this.idle.length > 0 && this.linked();
  }

  /** Coast: the backdrop surface `id` waits to be measured on is painted over. */
  lose(id: number): void {
    this.lost.add(id);
  }

  /** Coast: whether there is one that only a frame can bring its backdrop back for, and in how many ms that is worth it. */
  lostFor(): number {
    return this.lost.size ? Math.max(8, READBACK_GAP_MS - (performance.now() - this.readAt)) : 0;
  }

  /**
   * Measure surface `id`'s backdrop over `box` (screen CSS px: left, top, right, bottom). The
   * measurement is drawn at `flush`, so `backdrop` must hold what it does now until then.
   */
  measure(
    id: number,
    backdrop: WebGLTexture,
    box: readonly [number, number, number, number],
    viewport: { width: number; height: number },
  ): void {
    if (box[2] - box[0] < 1 || box[3] - box[1] < 1) return;
    this.lost.delete(id);
    if (!this.gathering) {
      if (
        performance.now() - this.readAt < READBACK_GAP_MS ||
        this.idle.length === 0 ||
        !this.linked()
      ) {
        this.waiting.set(id, { backdrop, box, viewport });
        return;
      }
      this.gathering = true;
    }
    // A full row: measured with a later readback.
    if (this.ids.length >= WIDTH) {
      this.waiting.set(id, { backdrop, box, viewport });
      return;
    }
    this.waiting.delete(id);
    this.ids.push(id);
    this.queued.push({ backdrop, box, viewport });
  }

  /** Drop a queued measurement when the surface no longer uses the meter. */
  cancelWaiting(id: number): void {
    this.lost.delete(id);
    this.waiting.delete(id);
  }

  /** Whether surface `id` has a measurement waiting, to be made on the backdrop it was asked for. */
  awaits(id: number): boolean {
    return this.waiting.has(id);
  }

  /**
   * Drop measurements still waiting: the backdrops they would read are going away. Returns whose
   * they were.
   */
  forget(): number[] {
    const dropped = [...this.waiting.keys()];
    this.waiting.clear();
    this.lost.clear();
    this.queued.length = 0;
    this.ids = [];
    this.gathering = false;
    return dropped;
  }

  /** Draw this frame's measurements and start reading them back. */
  flush(): void {
    this.sent();
    this.gathering = false;
    if (!this.ids.length) return;
    this.readAt = performance.now();
    const readback = this.idle.pop();
    if (!readback) {
      this.ids = [];
      this.queued.length = 0;
      return;
    }
    const gl = this.gl;
    this.draw();
    drawState(gl).readFrom(this.target.framebuffer);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, readback.buffer);
    // Orphan storage before packing so Chromium keeps its async readback shadow copy without
    // warning about overwriting a previously fenced READ buffer.
    gl.bufferData(gl.PIXEL_PACK_BUFFER, WIDTH * 4, gl.STREAM_READ);
    // The whole row, read back whole: a partial read leaves the driver's readback copy unused.
    gl.readPixels(0, 0, WIDTH, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    readback.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    readback.ids = this.ids;
    readback.at = this.readAt;
    this.ids = [];
    this.pending.push(readback);
    gl.flush();
  }

  /** One draw per run of measurements reading the same backdrop: texel x measures box x. */
  private draw(): void {
    const gl = this.gl;
    const queued = this.queued;
    const program = this.program;
    const u = this.u;
    // Measurements are gathered only once the program has linked (see `measure`).
    if (!program || !u) {
      queued.length = 0;
      return;
    }
    const state = drawState(gl);
    state.framebuffer(this.target.framebuffer);
    state.viewport(0, 0, WIDTH, 1);
    state.blend(false);
    state.use(program);
    for (let start = 0; start < queued.length;) {
      const first = queued[start]!;
      let end = start + 1;
      while (end < queued.length) {
        const next = queued[end]!;
        if (
          next.backdrop !== first.backdrop ||
          next.viewport.width !== first.viewport.width ||
          next.viewport.height !== first.viewport.height
        )
          break;
        end += 1;
      }
      const count = end - start;
      for (let index = 0; index < count; index += 1) {
        const box = queued[start + index]!.box;
        const o = index * 4;
        this.boxes[o] = box[0];
        this.boxes[o + 1] = box[1];
        this.boxes[o + 2] = box[2];
        this.boxes[o + 3] = box[3];
      }
      state.scissor(start, 0, count, 1);
      state.texture(0, first.backdrop);
      state.uniform2f(u.uViewport, first.viewport.width, first.viewport.height);
      state.uniform1i(u.uOffset, start);
      gl.uniform4fv(u.uBoxes, this.boxes, 0, count * 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      start = end;
    }
    queued.length = 0;
  }

  /** Coast: more was handed to the card, so what the scout found no longer holds. */
  sent(): void {
    if (this.scout) this.gl.deleteSync(this.scout.sync);
    this.scout = null;
  }

  /**
   * Coast: whether a result can be picked up without standing in a queue. The browser's process for the card takes
   * everything in turn, the pictures and layers of the page too, and picking up waits for all of that even when the result
   * itself has long been there. So something that can be watched goes first. Back by the next look, the way is free.
   */
  private clear(now: number, starting: boolean): boolean {
    const gl = this.gl;
    const scout = this.scout;
    if (scout) {
      if (gl.getSyncParameter(scout.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
      this.sent();
      if (starting || now - scout.at <= CLEAR_MS) return true;
    }
    return !starting && !this.look(now);
  }

  private look(now: number): boolean {
    const gl = this.gl;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) {
      this.scout = { sync, at: now };
      gl.flush();
    }
    return !!sync;
  }

  /**
   * Coast: a picture has gone out whole. While a page scrolls the card is never free for long, but it can be just as the
   * next frame starts, before that gives it more. So a scout goes after the picture, for `collect(true)` to find.
   */
  leave(): void {
    if (!this.pending.length || this.gl.isContextLost()) return;
    this.sent();
    this.look(performance.now());
  }

  /**
   * Readings whose readback has completed, oldest first. Never waits, unless the way stayed blocked for `LATE_MS`.
   * Coast: `starting` is for the start of a frame, when nothing was sent since the last one (see `leave`).
   */
  collect(starting = false): BackdropReading[] {
    const gl = this.gl;
    if (gl.isContextLost()) return [];
    // Measurements that came too soon are made now, on the backdrops of the last frame drawn.
    if (
      !starting &&
      this.waiting.size > this.lost.size &&
      this.idle.length > 0 &&
      performance.now() - this.readAt >= READBACK_GAP_MS
    ) {
      const waiting = [...this.waiting].filter(([id]) => !this.lost.has(id));
      for (const [id] of waiting) this.waiting.delete(id);
      for (const [id, { backdrop, box, viewport }] of waiting)
        this.measure(id, backdrop, box, viewport);
      this.flush();
    }
    const readings: BackdropReading[] = [];
    const bytes = this.bytes;
    let free = false;
    while (this.pending.length) {
      if (gl.isContextLost()) break;
      const readback = this.pending[0]!;
      const sync = readback.sync;
      if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED) break;
      const now = performance.now();
      if (!free && !(free = this.clear(now, starting)) && now - readback.at < LATE_MS) break;
      this.pending.shift();
      if (sync) gl.deleteSync(sync);
      readback.sync = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, readback.buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      readback.ids.forEach((id, index) => {
        readings.push({
          id,
          luma: (bytes[index * 4] ?? 0) / 255,
          contrast: (bytes[index * 4 + 1] ?? 0) / 255,
          bright: (bytes[index * 4 + 2] ?? 0) / 255,
          detail: (bytes[index * 4 + 3] ?? 0) / 255,
        });
      });
      readback.ids = [];
      this.idle.push(readback);
    }
    return readings;
  }

  /** Clear queued and in-flight measurements when reusing the GL context for a new scene. */
  reset(): void {
    const gl = this.gl;
    this.sent();
    this.forget();
    this.readAt = -Infinity;
    for (const readback of this.pending) {
      if (readback.sync) gl.deleteSync(readback.sync);
      readback.sync = null;
      readback.ids = [];
      this.idle.push(readback);
    }
    this.pending.length = 0;
  }

  dispose(): void {
    const gl = this.gl;
    this.sent();
    for (const readback of [...this.idle, ...this.pending]) {
      if (readback.sync) gl.deleteSync(readback.sync);
      gl.deleteBuffer(readback.buffer);
    }
    this.idle.length = 0;
    this.pending.length = 0;
    deleteTarget(gl, this.target);
    if (this.program) gl.deleteProgram(this.program);
    abortProgram(gl, this.linking);
    this.program = null;
    this.linking = null;
  }
}
