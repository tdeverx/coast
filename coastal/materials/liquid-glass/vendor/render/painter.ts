import type { Atlas } from "./atlas";
import {
  INSTANCE_FLOATS,
  KIND_BITMAP,
  KIND_BOX,
  KIND_OVERLAY,
  KIND_SHADOW,
  PAGES_PER_DRAW,
  type DisplayList,
  type Group,
  type Run,
} from "./display-list";
import {
  beginProgram,
  DataTexture,
  finishProgram,
  drawState,
  setSampling,
  type GL,
  type PendingProgram,
  uniforms,
} from "./gl";
import { around } from "../core/turn";
import type { Rect } from "../protocol";
import type { Box } from "./rect";
import itemsFragment from "./shaders/items.frag.glsl?raw";
import itemsVertex from "./shaders/items.vert.glsl?raw";

const UNIFORMS = [
  "uScroll",
  "uOwners",
  "uClips",
  "uPage",
  "uOverlayBackdrop",
  "uOverlayOrigin",
  "uSpace",
  "uLocalOrigin",
  "uScale",
  "uTarget",
  "uCull",
  "uOnly",
] as const;

/** Texture units the painter binds; other passes use their own. */
const UNIT_SCROLL = 4;
const UNIT_OWNERS = 5;
const UNIT_CLIPS = 6;
const UNIT_PAGE = 7;
const UNIT_OVERLAY = UNIT_PAGE + PAGES_PER_DRAW;

export interface PaintTarget {
  readonly framebuffer: WebGLFramebuffer;
  readonly width: number;
  readonly height: number;
}

export interface PaintOptions {
  /** 0: viewport (screen CSS px); 1: one surface's canvas space, for labels drawn in glass. */
  readonly space: 0 | 1;
  /** In surface space: where the surface's local (0, 0) lands, CSS px (the bleed). */
  readonly localOrigin: readonly [number, number];
  /** Target device px per CSS px. */
  readonly scale: number;
  /** Device-px region to paint; everything else is left alone. */
  readonly region: Box;
  /**
   * Paint only the page's items in the scrollers this table marks (see `DisplayList.within`),
   * none of any surface's.
   */
  readonly only?: Float32Array;
}

/** Vertex arrays kept, one per instance a draw has started at. */
const VAO_LIMIT = 1024;
/** How far past the region an item must be to be left out, device px: safe from rounding. */
const CULL_SLACK = 1;

/** Coast: the box an instance is drawn in before it scrolls, with the upright one round it when it is turned (see items.vert.glsl). */
function boxAt(data: Float32Array, o: number, grow = 0): Rect {
  const rect = { x: data[o]! - grow, y: data[o + 1]! - grow, width: data[o + 2]! + 2 * grow, height: data[o + 3]! + 2 * grow };
  return data[o + 29] ? around(rect, { angle: data[o + 29]!, x: data[o + 30]!, y: data[o + 31]! }) : rect;
}

/**
 * The draws that paint the page's items of `runs` that reach into `region`, in order.
 *
 * Every draw call and texture change costs the same whether or not anything of it is seen, in
 * WebKit a message to another process each. A page of pictures has hundreds of items, captured
 * well past the viewport, on a handful of atlas pages in turn, while one piece of glass reads a
 * few of them. The vertex shader still leaves out each quad that misses the region, so items that
 * miss it may stay inside a draw, whatever page they need: that joins the draws around them.
 */
export function visibleRuns(
  runs: readonly Run[],
  data: Float32Array,
  scroll: Float32Array,
  scale: number,
  region: Box,
  marked: boolean,
): Run[] {
  const x0 = (region[0] - CULL_SLACK) / scale;
  const y0 = (region[1] - CULL_SLACK) / scale;
  const x1 = (region[2] + CULL_SLACK) / scale;
  const y1 = (region[3] + CULL_SLACK) / scale;
  const out: Run[] = [];
  let start = -1;
  let end = -1;
  let page = -1;
  for (const run of runs) {
    for (let index = run.start; index < run.start + run.count; index += 1) {
      const o = index * INSTANCE_FLOATS;
      if (!(data[o + 23]! > 0)) continue;
      const scroller = data[o + 22]! * 4;
      if (marked && !(scroll[scroller + 2]! >= 0.5)) continue;
      const kind = data[o + 20]!;
      // As far as the vertex shader grows the quad (see items.vert.glsl).
      let grow = 0;
      if (kind === KIND_BOX || kind === KIND_OVERLAY || data[o + 29]) grow = 1 / scale;
      if (kind === KIND_SHADOW)
        grow =
          data[o + 13]! +
          3 * data[o + 12]! +
          Math.max(Math.abs(data[o + 14]!), Math.abs(data[o + 15]!)) +
          1 / scale;
      const box = boxAt(data, o, grow);
      const left = box.x + (scroll[scroller] ?? 0);
      const top = box.y + (scroll[scroller + 1] ?? 0);
      if (
        left >= x1 ||
        top >= y1 ||
        left + box.width <= x0 ||
        top + box.height <= y0
      )
        continue;
      if (run.overlay) {
        if (start >= 0) out.push({ start, count: end - start, page });
        out.push(run);
        start = -1;
        page = -1;
        continue;
      }
      // Only bitmaps select pages. Other items can use any set of bindings.
      const needs = kind === KIND_BITMAP ? run.page : -1;
      if (start >= 0 && needs >= 0 && page >= 0 && needs !== page) {
        out.push({ start, count: end - start, page });
        start = -1;
        page = -1;
      }
      if (start < 0) start = index;
      if (needs >= 0) page = needs;
      end = index + 1;
    }
  }
  if (start >= 0) out.push({ start, count: end - start, page });
  return out;
}

/**
 * Draws display list items (boxes, shadows, bitmaps) with instanced quads. It holds the GPU
 * copies of the instance data and of the per-frame tables the vertex shader reads: scroll
 * offsets and the current transform of every surface that owns items.
 */
export class ItemPainter {
  private readonly program: WebGLProgram;
  private readonly u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly vaos = new Map<number, WebGLVertexArrayObject>();
  private readonly buffer: WebGLBuffer;
  private readonly scroll: DataTexture;
  private readonly scrollOnly: DataTexture;
  private readonly owners: DataTexture;
  private readonly clips: DataTexture;
  private readonly empty: WebGLTexture;
  private overlayTexture: WebGLTexture | null = null;
  private overlayWidth = 0;
  private overlayHeight = 0;
  private groups: ReadonlyMap<number, Group> = new Map();
  /** The instance data last uploaded, to tell which items a paint can leave out. */
  private data: Float32Array = new Float32Array(0);
  private clipVersion = -1;
  /**
   * This frame's tables, uploaded only once a paint reads them: the scroll offsets when their
   * version moved, the owner table (built on demand) when items of a surface are painted.
   */
  private frameScroll: Float32Array = new Float32Array(4);
  private frameScrollVersion = Number.NaN;
  private uploadedScrollVersion = Number.NaN;
  private frameOwners: (() => Float32Array) | null = null;
  private ownersStale = false;

  static begin(gl: GL): PendingProgram {
    return beginProgram(gl, "item", itemsVertex, itemsFragment);
  }

  constructor(
    private readonly gl: GL,
    pending?: PendingProgram,
  ) {
    this.program = finishProgram(gl, pending ?? ItemPainter.begin(gl));
    this.u = uniforms(gl, this.program, UNIFORMS);
    this.buffer = gl.createBuffer();
    this.scroll = new DataTexture(gl, 1024, UNIT_SCROLL);
    this.scrollOnly = new DataTexture(gl, 1024, UNIT_SCROLL);
    this.owners = new DataTexture(gl, 2, UNIT_OWNERS);
    this.clips = new DataTexture(gl, 1024, UNIT_CLIPS);
    this.empty = gl.createTexture();
    drawState(gl).texture(0, this.empty);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    // The samplers' units never change.
    drawState(gl).use(this.program);
    gl.uniform1i(this.u.uScroll, UNIT_SCROLL);
    gl.uniform1i(this.u.uOwners, UNIT_OWNERS);
    gl.uniform1i(this.u.uClips, UNIT_CLIPS);
    gl.uniform1i(this.u.uOverlayBackdrop, UNIT_OVERLAY);
    gl.uniform1iv(
      this.u.uPage,
      Int32Array.from({ length: PAGES_PER_DRAW }, (_, i) => UNIT_PAGE + i),
    );
    // Empty tables still need storage so texelFetch has something to read.
    this.scroll.upload(new Float32Array(4), 1);
    this.scrollOnly.upload(new Float32Array(4), 1);
    this.owners.upload(new Float32Array(8), 2);
    this.clips.upload(new Float32Array(12), 3);
  }

  private clearVaos(): void {
    const gl = this.gl;
    for (const vao of this.vaos.values()) gl.deleteVertexArray(vao);
    this.vaos.clear();
  }

  private vaoFor(start: number): WebGLVertexArrayObject {
    const existing = this.vaos.get(start);
    if (existing) return existing;
    if (this.vaos.size >= VAO_LIMIT) this.clearVaos();
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const stride = INSTANCE_FLOATS * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (let attribute = 0; attribute < 8; attribute += 1) {
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribDivisor(attribute, 1);
      gl.vertexAttribPointer(
        attribute,
        4,
        gl.FLOAT,
        false,
        stride,
        start * stride + attribute * 16,
      );
    }
    this.vaos.set(start, vao);
    return vao;
  }

  /** Bring instance data and the clip table up to date with the display list. */
  sync(list: DisplayList, atlas: Atlas, clipVersion: number): void {
    const gl = this.gl;
    const { data, groups, rebuilt, dirtyStart, dirtyEnd } = list.instances(atlas);
    this.data = data;
    if (rebuilt) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        data.byteLength ? data : new Float32Array(INSTANCE_FLOATS),
        gl.DYNAMIC_DRAW,
      );
      // Vertex arrays point into the buffer by offset, whatever it holds: they stay good.
      this.groups = groups;
    } else if (dirtyEnd > dirtyStart) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        dirtyStart * INSTANCE_FLOATS * 4,
        data.subarray(dirtyStart * INSTANCE_FLOATS, dirtyEnd * INSTANCE_FLOATS),
      );
    }
    if (clipVersion !== this.clipVersion) {
      const clips = list.clipData();
      this.clips.upload(clips, clips.length / 4);
      this.clipVersion = clipVersion;
    }
  }

  /**
   * Per-frame tables: scroll offsets per scroller (equal versions hold equal offsets), and the
   * transform and base offset per owner slot, built by `owners` if a surface's items are painted.
   */
  setFrame(scrollOffsets: Float32Array, scrollVersion: number, owners: () => Float32Array): void {
    this.frameScroll = scrollOffsets;
    this.frameScrollVersion = scrollVersion;
    this.frameOwners = owners;
    this.ownersStale = true;
  }

  hasItems(owner: number): boolean {
    return (this.groups.get(owner)?.count ?? 0) > 0;
  }

  /** Paint one owner's items into `target`, blended over what is there. */
  paint(owner: number, target: PaintTarget, options: PaintOptions, atlas: Atlas): void {
    const group = this.groups.get(owner);
    if (!group || group.count === 0) return;
    // Items of a surface move and scale with it; they are few, and mostly all seen.
    const runs =
      owner === 0 && options.space === 0
        ? visibleRuns(
            group.runs,
            this.data,
            options.only ?? this.frameScroll,
            options.scale,
            options.region,
            options.only !== undefined,
          )
        : group.runs;
    if (!runs.length) return;
    if (!this.beginPaint(owner !== 0, target, options)) return;
    const gl = this.gl;
    for (const run of runs) this.drawRun(run, atlas, target, options, owner);
    gl.bindVertexArray(null);
  }

  /** Paint several surface owners' items into `target` in one GL state setup. */
  paintMany(
    owners: readonly number[],
    target: PaintTarget,
    options: PaintOptions,
    atlas: Atlas,
  ): void {
    if (!owners.length) return;
    if (!this.beginPaint(true, target, options)) return;
    const gl = this.gl;
    for (let index = 0; index < owners.length; index += 1) {
      const group = this.groups.get(owners[index]!);
      if (!group || group.count === 0) continue;
      for (const run of group.runs) this.drawRun(run, atlas, target, options, owners[index]!);
    }
    gl.bindVertexArray(null);
  }

  private drawRun(run: Run, atlas: Atlas, target: PaintTarget, options: PaintOptions, owner: number): void {
    if (run.overlay && !this.copyOverlayBackdrop(run, target, options, owner)) return;
    const gl = this.gl;
    const state = drawState(gl);
    // Keep every sampler complete, even when the last group has fewer pages.
    const first = Math.max(0, run.page);
    for (let i = 0; i < PAGES_PER_DRAW; i += 1)
      state.texture(UNIT_PAGE + i, atlas.texture(first + i) ?? this.empty);
    gl.bindVertexArray(this.vaoFor(run.start));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, run.count);
  }

  /** Copy only the visible painted area behind a single overlay stroke, without CPU readback. */
  private copyOverlayBackdrop(run: Run, target: PaintTarget, options: PaintOptions, owner: number): boolean {
    const [left, top, right, bottom] = options.region;
    let x = left, y = top, endX = right, endY = bottom;
    if (owner === 0 && options.space === 0) {
      const data = this.data;
      const o = run.start * INSTANCE_FLOATS;
      const scroller = data[o + 22]! * 4;
      const offsets = options.only ?? this.frameScroll;
      const box = boxAt(data, o);
      const ox = (box.x + (offsets[scroller] ?? 0)) * options.scale;
      const oy = (box.y + (offsets[scroller + 1] ?? 0)) * options.scale;
      x = Math.max(left, Math.floor(ox) - 2);
      y = Math.max(top, Math.floor(oy) - 2);
      endX = Math.min(right, Math.ceil(ox + box.width * options.scale) + 2);
      endY = Math.min(bottom, Math.ceil(oy + box.height * options.scale) + 2);
    }
    const width = endX - x, height = endY - y;
    if (width <= 0 || height <= 0) return false;
    const gl = this.gl;
    const state = drawState(gl);
    const texture = this.overlayTexture ?? (this.overlayTexture = gl.createTexture());
    state.texture(UNIT_OVERLAY, texture, true);
    if (width > this.overlayWidth || height > this.overlayHeight) {
      this.overlayWidth = Math.max(width, this.overlayWidth);
      this.overlayHeight = Math.max(height, this.overlayHeight);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.overlayWidth, this.overlayHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      setSampling(gl, gl.NEAREST);
    }
    state.readFrom(target.framebuffer);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, y, width, height);
    state.uniform2f(this.u.uOverlayOrigin, x, y);
    return true;
  }

  /** Drop scene VAOs and versions while keeping the compiled shader and GL buffers for pooling. */
  reset(): void {
    this.clearVaos();
    this.groups = new Map();
    this.clipVersion = -1;
    this.frameScrollVersion = Number.NaN;
    this.uploadedScrollVersion = Number.NaN;
    this.frameOwners = null;
    this.ownersStale = false;
  }

  dispose(): void {
    const gl = this.gl;
    this.clearVaos();
    gl.deleteBuffer(this.buffer);
    gl.deleteTexture(this.empty);
    gl.deleteTexture(this.overlayTexture);
    this.scroll.dispose();
    this.scrollOnly.dispose();
    this.owners.dispose();
    this.clips.dispose();
    gl.deleteProgram(this.program);
  }

  private beginPaint(needsOwners: boolean, target: PaintTarget, options: PaintOptions): boolean {
    const gl = this.gl;
    const [x0, y0, x1, y1] = options.region;
    if (x1 <= x0 || y1 <= y0) return false;
    if (!options.only && this.uploadedScrollVersion !== this.frameScrollVersion) {
      const scroll = this.frameScroll;
      this.scroll.upload(scroll, Math.max(1, scroll.length / 4));
      this.uploadedScrollVersion = this.frameScrollVersion;
    }
    // Only items of a surface read the owner table (slot 0, the page's, is never read).
    if (needsOwners && this.ownersStale && this.frameOwners) {
      const table = this.frameOwners();
      this.owners.upload(table, Math.max(2, table.length / 4));
      this.ownersStale = false;
    }
    const state = drawState(gl);
    state.framebuffer(target.framebuffer);
    state.viewport(0, 0, target.width, target.height);
    state.scissor(x0, y0, x1 - x0, y1 - y0);
    state.blend(true);
    state.use(this.program);
    const u = this.u;
    state.uniform1i(u.uSpace, options.space);
    state.uniform2f(u.uLocalOrigin, options.localOrigin[0], options.localOrigin[1]);
    state.uniform1f(u.uScale, options.scale);
    state.uniform2f(u.uTarget, target.width, target.height);
    state.uniform4f(u.uCull, x0, y0, x1, y1);
    state.uniform1i(u.uOnly, options.only ? 1 : 0);
    if (options.only) {
      this.scrollOnly.upload(options.only, Math.max(1, options.only.length / 4));
      state.texture(UNIT_SCROLL, this.scrollOnly.texture);
    } else state.texture(UNIT_SCROLL, this.scroll.texture);
    state.texture(UNIT_OWNERS, this.owners.texture);
    state.texture(UNIT_CLIPS, this.clips.texture);
    state.texture(UNIT_OVERLAY, this.overlayTexture ?? this.empty);
    return true;
  }
}
