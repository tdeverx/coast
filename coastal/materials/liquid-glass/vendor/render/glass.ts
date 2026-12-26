import { backdropMargin, REFLECTION_REACH } from "../core/backdrop";
import { DEFAULT_REFLECTION_EDGE, type BoxShadow, type Material, type PreparedMotion, type Shape, type SurfaceFrame } from "../protocol";
import { PROGRESSIVE_SIGMAS, type Frost } from "./frost";

const progressiveSamplers = PROGRESSIVE_SIGMAS.map((_, i) => `uProgressive${i}` as const);
const progressiveMappings = PROGRESSIVE_SIGMAS.map((_, i) => `uLocalToProgressive${i}` as const);
const UNIT_PROGRESSIVE = 6;
const noFalloff = [0, 0, 0, 0] as const;
const noSliver: readonly [number, number, number] = [0, 0, 1];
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
import { type Box, expand, fromRect, union, EMPTY } from "./rect";
import cornerSource from "./shaders/corners.glsl?raw";
import fullscreenVertex from "./shaders/fullscreen.vert.glsl?raw";
import glassFragment from "./shaders/glass.frag.glsl?raw";
import lightingSource from "./shaders/lighting.glsl?raw";
import tabDispersion from "./shaders/tab-dispersion.frag.glsl?raw";

export const MAX_SHAPES = 12;

/** Merging, in CSS px: shapes start melting 7.33 px apart and fully merge at a 24 px radius. */
const MERGE_START_GAP = 7.33;
const MERGE_MAX_RADIUS = 24;

const UNIFORMS = [
  "uFragToLocal",
  "uLocalToBackdrop",
  "uLocalToFrost",
  "uLocalToLowFrost",
  "uPixel",
  "uBackdrop",
  "uFrost",
  "uFrosted",
  "uLowFrost",
  "uLowFrosted",
  "uReflectionFrost",
  "uReflectionFrosted",
  "uLocalToReflectionFrost",
  "uInvReflectionGamma",
  "uInvFrostGamma",
  "uProgressiveParams",
  "uProgressiveCurve",
  "uProgressiveSliver",
  "uProgressiveFalloff",
  ...progressiveSamplers,
  ...progressiveMappings,
  "uLabels",
  "uLabeled",
  "uLabelMap",
  "uSelectionColor",
  "uInks",
  "uInk",
  "uBodyEnd",
  "uInterior",
  "uBodyBounds",
  "uLensEnd",
  "uLensKind",
  "uLensExpansion",
  "uLensGive",
  "uPillEnd",
  "uBox",
  "uRadii",
  "uSplits",
  "uShape",
  "uShapeTint",
  "uShapeLight",
  "uSmoothing",
  "uOptics",
  "uRimProfile",
  "uFrostSurface",
  "uTextureScale",
  "uParams",
  "uFace",
  "uLighting",
  "uReflectionTop",
  "uReflectionBottom",
  "uReflectionLeft",
  "uReflectionRight",
  "uReflectionMaxDepth",
  "uSharp",
  "uLight",
  "uTint",
  "uTintFlat",
  "uShadow",
  "uCast",
  "uCastBox",
  "uCastRadii",
  "uCastSplits",
  "uCastSmoothing",
  "uOpacity",
  "uBar",
  "uOrigin",
  "uSegment",
  "uLift",
] as const;

const UNIT_BACKDROP = 0;
/** Coast: as many colours as the shader keeps for the words of one bar. */
const MAX_INKS = 8;
const UNIT_FROST = 1;
const UNIT_LABELS = 2;
const UNIT_BAR = 3;
const UNIT_LOW_FROST = 4;
const UNIT_REFLECTION_FROST = 5;

/** Shapes in the order the shader wants them: bodies, then lenses and thumbs, then pills. */
export interface ShapeSet {
  readonly shapes: readonly Shape[];
  readonly bodyEnd: number;
  readonly lensEnd: number;
  /** Merge radius of each shape with the shapes before it in its group. */
  readonly merge: readonly number[];
}

const ONE_BODY_MERGE: readonly number[] = [0];

export function arrangeShapes(surface: SurfaceFrame): ShapeSet {
  const only = surface.shapes.length === 1 ? surface.shapes[0] : undefined;
  if (only && only.role === "body" && visible(only)) {
    return { shapes: surface.shapes, bodyEnd: 1, lensEnd: 1, merge: ONE_BODY_MERGE };
  }
  const shapes: Shape[] = [];
  let bodies = 0;
  let lenses = 0;
  for (const shape of surface.shapes) {
    if (shape.role !== "body" || !visible(shape)) continue;
    bodies += 1;
    if (shapes.length < MAX_SHAPES) shapes.push(shape);
  }
  for (const shape of surface.shapes) {
    if (
      (shape.role !== "lens" && shape.role !== "thumb" && shape.role !== "slider") ||
      !visible(shape)
    )
      continue;
    lenses += 1;
    if (shapes.length < MAX_SHAPES) shapes.push(shape);
  }
  for (const shape of surface.shapes) {
    if (shape.role !== "pill" || !visible(shape)) continue;
    if (shapes.length < MAX_SHAPES) shapes.push(shape);
  }
  const bodyEnd = Math.min(bodies, MAX_SHAPES);
  const lensEnd = Math.min(bodies + lenses, MAX_SHAPES);
  const merge = shapes.map((shape, index) => {
    const first = index < bodyEnd ? 0 : index < lensEnd ? bodyEnd : lensEnd;
    let radius = 0;
    for (let other = first; other < index; other += 1) {
      const before = shapes[other];
      if (before) radius = Math.max(radius, mergeRadius(before, shape));
    }
    return radius;
  });
  return { shapes, bodyEnd, lensEnd, merge };
}

function visible(shape: Shape): boolean {
  return shape.alpha > 0 && shape.rect.width > 0 && shape.rect.height > 0;
}

/**
 * How much two shapes melt: nothing while they are more than the start gap apart, then a
 * radius that eases up to its largest as the gap closes. The start gap scales with the
 * largest radius, so smaller merges start closer.
 */
function mergeRadius(a: Shape, b: Shape): number {
  const largest = Math.min(a.merge, b.merge, MERGE_MAX_RADIUS * 4);
  if (largest <= 0) return 0;
  const start = (MERGE_START_GAP * largest) / MERGE_MAX_RADIUS;
  const dx =
    Math.abs(a.rect.x + a.rect.width / 2 - (b.rect.x + b.rect.width / 2)) -
    (a.rect.width + b.rect.width) / 2;
  const dy =
    Math.abs(a.rect.y + a.rect.height / 2 - (b.rect.y + b.rect.height / 2)) -
    (a.rect.height + b.rect.height) / 2;
  const gap = Math.max(dx, dy);
  if (a.taperMerge && b.taperMerge && gap > 0) {
    // At the midpoint the smooth minimum is gap/2 - radius/4. The bridge
    // breaks at radius = 2*gap. Approach that threshold quadratically so
    // its width shrinks steadily, then ease the detached tips back to round.
    const pinch = start * 0.8;
    if (gap < pinch) return 2 * gap + largest * (1 - gap / pinch) ** 2;
    const remaining = Math.max(0, (start - gap) / (start - pinch));
    return 2 * pinch * remaining * remaining * (3 - 2 * remaining);
  }
  const t = Math.min(1, Math.max(0, (start - gap) / start));
  return largest * t * t * (3 - 2 * t);
}

/**
 * Where a surface reads its backdrop, in its local CSS px: every shape with room for the
 * colour fringes and for a lens that shows a little more than it covers.
 */
export function readBounds(set: ShapeSet): Box {
  let box: Box = EMPTY;
  for (const shape of set.shapes) {
    const r = shape.rect;
    const margin = backdropMargin(shape);
    box = union(
      box,
      fromRect(r.x - margin, r.y - margin, r.width + 2 * margin, r.height + 2 * margin),
    );
  }
  // The outer refraction starts at the merged contour, so its read needs this extra room even
  // when frost has no speculative margin.
  const extra = meltReach(set);
  return extra > 0 ? expand(box, extra) : box;
}

/**
 * How far bodies that melt together can bulge past all their boxes, local CSS px. At a point d
 * outside every box the first distance is at least d. If the group so far reaches e past its
 * boxes, smooth-min(d - e, d, k) gives the worst new distance.
 */
export function meltReach(set: ShapeSet): number {
  let extra = 0;
  for (let i = 1; i < set.bodyEnd; i += 1) {
    const k = set.merge[i] ?? 0;
    if (k > extra) extra += (k - extra) ** 2 / (4 * k);
  }
  return extra;
}

/**
 * Shader specialization by shape composition. Keeps each variant small so D3D11/FXC compiles
 * 10x faster and executes without dynamic shape loops or dead thumb/bar branches.
 */
export const enum GlassVariant {
  Single = 0,
  Pills = 1,
  Slider = 2,
  Switch = 3,
  Bar = 4,
  Multi = 5,
  Extended = 6,
  CompactBar = 7,
  TabDispersion = 8,
  Shadow = 9,
  Progressive = 10,
}

const VARIANT_COUNT = 11;

/**
 * The variants to link ahead of use, most wanted first, for a scene whose surfaces can show
 * `motion`. Linking one on first use holds the worker for as long as the link takes (over 200 ms
 * for a cold `Multi` on D3D11), so a scene's controls are linked before anyone touches them.
 * Menus, popovers and dialogs morph from their trigger with several bodies (`Multi`), and settle
 * with a highlight (`Pills`); `Extended` draws every composition the others do.
 */
export function warmOrder(motion: Iterable<PreparedMotion>): GlassVariant[] {
  const order: GlassVariant[] = [];
  for (const kind of motion) {
    if (kind === "thumb") order.push(GlassVariant.Switch, GlassVariant.Slider);
    else if (kind === "lens")
      order.push(GlassVariant.Bar, GlassVariant.Pills, GlassVariant.TabDispersion);
  }
  // Only split large draws once everything else has linked. This program is
  // optional: no draw ever starts it or waits for it.
  order.push(GlassVariant.Multi, GlassVariant.Pills, GlassVariant.Extended, GlassVariant.Shadow);
  return [...new Set(order)];
}

/**
 * Coast: the same for a page that draws by itself. A side opens with all of these at once, so none waits
 * for its first control. Without `Extended`, by far the largest, which only stands in for the others.
 */
export const DIRECT_WARM_ORDER: readonly GlassVariant[] = [
  GlassVariant.Progressive, GlassVariant.Multi, GlassVariant.Pills, GlassVariant.Bar,
  GlassVariant.Switch, GlassVariant.Slider, GlassVariant.TabDispersion,
];

/** Coast: what the first picture of a page is drawn with: a piece of glass, and a blurred edge. */
export const DIRECT_FIRST: readonly GlassVariant[] = [GlassVariant.Single, GlassVariant.Progressive];

const VARIANT_META: readonly {
  readonly name: string;
  readonly macro: string;
  readonly source?: string;
}[] = [
  { name: "glass single", macro: "GLASS_SINGLE" },
  { name: "glass pills", macro: "GLASS_PILLS" },
  { name: "glass slider", macro: "GLASS_SLIDER" },
  { name: "glass switch", macro: "GLASS_SWITCH" },
  { name: "glass bar", macro: "GLASS_BAR" },
  { name: "glass multi", macro: "GLASS_MULTI" },
  { name: "glass extended", macro: "GLASS_EXTENDED" },
  { name: "glass compact bar", macro: "GLASS_COMPACT_BAR" },
  { name: "tab dispersion", macro: "GLASS_TAB_DISPERSION", source: tabDispersion },
  { name: "glass shadow", macro: "GLASS_SHADOW" },
  { name: "glass progressive blur", macro: "GLASS_PROGRESSIVE" },
];

const VARIANT_SOURCES: readonly string[] = VARIANT_META.map(({ macro, source = glassFragment }) =>
  source
    .replace(
      /^(#version 300 es\r?\n)/,
      `$1#define ${macro}\n#define REFLECTION_REACH ${REFLECTION_REACH.toFixed(1)}\n`,
    )
    .replace('#include "corners.glsl"', cornerSource)
    .replace('#include "lighting.glsl"', lightingSource),
);

/** Pick the smallest specialized shader variant that renders `set` identically to the full pass. */
export function variantOf(set: ShapeSet): GlassVariant {
  const count = set.shapes.length;
  const bodies = set.bodyEnd;
  const lenses = set.lensEnd - bodies;
  const pills = count - set.lensEnd;
  if (lenses === 0 && pills === 0) {
    return bodies === 1 ? GlassVariant.Single : GlassVariant.Multi;
  }
  if (bodies === 1 && lenses === 0 && pills > 0) return GlassVariant.Pills;
  if (bodies === 0 && lenses === 1 && pills === 0) {
    const role = set.shapes[0]?.role;
    if (role === "slider") return GlassVariant.Slider;
    if (role === "thumb") return GlassVariant.Switch;
  }
  if (bodies === 1 && lenses === 1 && set.shapes[1]?.role === "lens") return GlassVariant.Bar;
  return GlassVariant.Extended;
}

/** Whether drawing `set` needs more than body shapes: it has lenses, thumbs or pills. */
export function isExtended(set: ShapeSet): boolean {
  return set.lensEnd !== set.bodyEnd || set.shapes.length !== set.lensEnd;
}

/** Frost is averaged in a gamma that favours the lighter (light) or darker (dark) detail. */
export function frostGamma(material: Material): number {
  return material.blurGamma ?? (material.appearance === "dark" ? 0.8 : 1.4);
}

export interface GlassDraw {
  readonly surface: SurfaceFrame;
  readonly set: ShapeSet;
  /** Output framebuffer (null: the canvas) and its size in device px. */
  readonly framebuffer: WebGLFramebuffer | null;
  readonly targetWidth: number;
  readonly targetHeight: number;
  /** Device-px region of the target to draw, top row first for framebuffers, GL order for the canvas. */
  readonly scissor: Box;
  /** local = gl_FragCoord.xy * xy + zw */
  readonly fragToLocal: readonly [number, number, number, number];
  readonly pixel: number;
  readonly backdrop: WebGLTexture;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly frost: Frost | null;
  readonly lowFrost?: Frost | null;
  readonly progressive?: readonly (Frost | null)[];
  readonly reflectionFrost?: Frost | null;
  readonly labels: { texture: WebGLTexture; map: readonly [number, number, number, number] } | null;
  /** Blend over the target (composites) or replace it (the canvas, cleared first). */
  readonly blend: boolean;
  /**
   * How opaque to draw. The surface's own canvas is drawn opaque: CSS fades it with the
   * surface. Drawn into a higher surface's backdrop, it carries the surface's opacity.
   */
  readonly opacity: number;
  /** Leave out the shadow: it is drawn on a canvas under this one (see `drawCast`). */
  readonly cast?: boolean;
}

// Four extra scissors and a program switch only pay off for large shadow regions.
const MIN_SHADOW_PIXELS = 500_000;

/** The part of a large draw that still needs the full glass shader, in target pixels. */
function faceScissor(d: GlassDraw): Box | null {
  const { set } = d;
  const [x0, y0, x1, y1] = d.scissor;
  const area = (x1 - x0) * (y1 - y0);
  if (area < MIN_SHADOW_PIXELS || !set.bodyEnd || set.lensEnd !== set.bodyEnd) return null;
  // Keep the hard-edge coverage ramp in the original shader. Its rounding
  // can differ by one byte between programs at fractional transforms.
  if (!d.surface.material.shadow?.blur || d.cast) return null;
  let bounds = EMPTY;
  // Match groundAt's exterior bound, rounding the hairline and guard up
  // to two CSS px. With no lens there is no spread from a refracted ray.
  let pad = 2 + 2 * d.pixel;
  for (let i = 0; i < set.bodyEnd; i += 1) {
    const body = set.shapes[i]!;
    if (body.alpha < 1) return null;
    const r = body.rect;
    bounds = union(bounds, fromRect(r.x, r.y, r.width, r.height));
    pad += (set.merge[i] ?? 0) / 4;
  }
  const [sx, sy, ox, oy] = d.fragToLocal;
  if (!(sx > 0) || !sy) return null;
  const [left, top, right, bottom] = expand(bounds, pad);
  // Canvas rows run in the opposite direction to backdrop rows.
  const x = Math.max(x0, Math.floor((left - ox) / sx));
  const y = Math.max(y0, Math.floor(((sy < 0 ? bottom : top) - oy) / sy));
  const r = Math.min(x1, Math.ceil((right - ox) / sx));
  const b = Math.min(y1, Math.ceil(((sy < 0 ? top : bottom) - oy) / sy));
  if (x >= r || y >= b || area - (r - x) * (b - y) < MIN_SHADOW_PIXELS) return null;
  return [x, y, r, b];
}

interface GlassProgram {
  readonly program: WebGLProgram;
  readonly u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  /** Uniforms belong to the linked program. Other passes can change bindings between
   * batches, but only draws using this program can change these values. */
  readonly held: HeldUniforms;
}

/** Uniform values a program holds; NaN or null: unknown, so the next draw sets them. */
interface HeldUniforms {
  readonly box: Float32Array;
  readonly radii: Float32Array;
  readonly splits: Float32Array;
  readonly shape: Float32Array;
  readonly tint: Float32Array;
  readonly light: Float32Array;
  readonly smoothing: Float32Array;
  bodyEnd: number;
}

function unknownUniforms(): HeldUniforms {
  return {
    box: new Float32Array(MAX_SHAPES * 4).fill(Number.NaN),
    radii: new Float32Array(MAX_SHAPES * 4).fill(Number.NaN),
    splits: new Float32Array(MAX_SHAPES * 4).fill(Number.NaN),
    shape: new Float32Array(MAX_SHAPES * 4).fill(Number.NaN),
    tint: new Float32Array(MAX_SHAPES * 4).fill(Number.NaN),
    light: new Float32Array(MAX_SHAPES).fill(Number.NaN),
    smoothing: new Float32Array(MAX_SHAPES).fill(Number.NaN),
    bodyEnd: Number.NaN,
  };
}

/**
 * Compare exactly the packed floats the shader will read. A shorter upload leaves
 * the trailing array elements alone, both here and in the GL program.
 */
function changed(held: Float32Array, data: Float32Array, count: number): boolean {
  for (let i = 0; i < count; i += 1) {
    if (Object.is(held[i], data[i])) continue;
    for (; i < count; i += 1) held[i] = data[i]!;
    return true;
  }
  return false;
}

export class GlassPass {
  private readonly programs: (GlassProgram | null)[] = new Array<GlassProgram | null>(
    VARIANT_COUNT,
  ).fill(null);
  private readonly pending: (PendingProgram | null)[] = new Array<PendingProgram | null>(
    VARIANT_COUNT,
  ).fill(null);
  /**
   * Why a variant linked ahead of use failed. Kept until a frame draws with it, which reports it
   * then, as one that linked on first use would: one the scene never draws breaks nothing.
   */
  private readonly failed: (unknown[] | null)[] = Array.from({ length: VARIANT_COUNT }, () => null);
  private readonly rehearsed = new Set<number>();
  private rehearsing: WebGLSync | null = null;
  private readonly box = new Float32Array(MAX_SHAPES * 4);
  private readonly radii = new Float32Array(MAX_SHAPES * 4);
  private readonly splits = new Float32Array(MAX_SHAPES * 4);
  private readonly shape = new Float32Array(MAX_SHAPES * 4);
  private readonly tint = new Float32Array(MAX_SHAPES * 4);
  private readonly light = new Float32Array(MAX_SHAPES);
  private readonly smoothing = new Float32Array(MAX_SHAPES);
  readonly empty: WebGLTexture;
  private bar: Target | null = null;
  /** Whether links run in the background (`KHR_parallel_shader_compile`) and can be watched. */
  readonly parallel: boolean;
  private readonly completion: number | null;
  /** Start compiling the primary single-body glass program without stalling on LINK_STATUS. */
  static begin(gl: GL): PendingProgram {
    return beginVariant(gl, GlassVariant.Single);
  }

  constructor(
    private readonly gl: GL,
    pending?: PendingProgram,
  ) {
    this.completion = completionQuery(gl);
    this.parallel = this.completion !== null;
    this.programs[GlassVariant.Single] = this.finish(
      pending ?? beginVariant(gl, GlassVariant.Single),
    );
    this.empty = gl.createTexture();
    drawState(gl).texture(0, this.empty);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  private finish(pending: PendingProgram): GlassProgram {
    const gl = this.gl;
    const program = finishProgram(gl, pending);
    const u = uniforms(gl, program, UNIFORMS);
    // The samplers' units never change.
    drawState(gl).use(program);
    gl.uniform1i(u.uBackdrop, UNIT_BACKDROP);
    gl.uniform1i(u.uFrost, UNIT_FROST);
    gl.uniform1i(u.uLowFrost, UNIT_LOW_FROST);
    gl.uniform1i(u.uReflectionFrost, UNIT_REFLECTION_FROST);
    progressiveSamplers.forEach((name, i) => gl.uniform1i(u[name], UNIT_PROGRESSIVE + i));
    gl.uniform1i(u.uLabels, UNIT_LABELS);
    if (u.uBar) gl.uniform1i(u.uBar, UNIT_BAR);
    return { program, u, held: unknownUniforms() };
  }

  /** Queue the programs needed together before the first blocking link check. */
  prepare(set: ShapeSet, cast = false, progressive = false): void {
    if (cast) this.begin(GlassVariant.Shadow);
    this.begin(this.variant(set, progressive));
    if (set.shapes[set.bodyEnd]?.selectionLens) this.begin(GlassVariant.TabDispersion);
  }

  /**
   * Start linking the first variant of `order` (see `warmOrder`) that is neither linked nor
   * linking. Returns whether one was started; false once every one of them has been.
   *
   * Where links can be watched they run in the background and `settle` takes them in, so nothing
   * waits for them. Elsewhere the link is finished here, holding the worker until it is done:
   * call it only while the worker is idle.
   */
  warmNext(order: readonly GlassVariant[]): boolean {
    if (this.gl.isContextLost()) return false;
    for (const wanted of order) {
      const variant = this.resolve(wanted);
      if (this.programs[variant] || this.pending[variant] || this.failed[variant]) continue;
      this.begin(variant);
      if (!this.parallel) this.settle();
      return true;
    }
    return false;
  }

  /**
   * Take in the links that have finished, never waiting for one where links can be watched (and
   * finishing every pending one where they can't). Returns whether any is still linking.
   */
  settle(): boolean {
    let linking = false;
    for (let variant = 0; variant < VARIANT_COUNT; variant += 1) {
      const started = this.pending[variant];
      if (!started) continue;
      if (!linkDone(this.gl, started, this.completion)) {
        linking = true;
        continue;
      }
      this.pending[variant] = null;
      try {
        this.programs[variant] = this.finish(started);
      } catch (error) {
        this.failed[variant] = [error];
      }
    }
    return linking;
  }

  /**
   * Coast: draw one pixel with a linked program that has not drawn yet, onto a texture as a layer
   * is and onto the canvas as a picture is. A driver makes the code for its card only at the first
   * draw into each kind of target, which is most of the wait. One at a time: the page shares the
   * card's one queue, so the next waits until this one is done and the page has had its turn.
   * Returns whether there was one.
   */
  rehearse(only?: readonly GlassVariant[]): boolean {
    const gl = this.gl;
    if (gl.isContextLost()) return false;
    const at = this.programs.flatMap((glass, variant) => (glass && (!only || only.includes(variant)) ? [variant * 2, variant * 2 + 1] : [])).find((step) => !this.rehearsed.has(step));
    if (at === undefined) return false;
    this.rehearsed.add(at);
    const state = drawState(gl);
    const target = createTarget(gl, 1, 1);
    for (let unit = 0; unit < UNIT_PROGRESSIVE + progressiveSamplers.length; unit += 1) state.texture(unit, this.empty);
    state.use(this.programs[at >> 1]!.program);
    state.viewport(0, 0, 1, 1);
    state.scissor(0, 0, 1, 1);
    // Drawn into a texture and drawn to the canvas are two different first draws.
    state.framebuffer(at % 2 ? null : target.framebuffer);
    state.blend(at % 2 === 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    state.clear(0, 0, 0, 0);
    deleteTarget(gl, target);
    this.mark();
    return true;
  }

  /** Coast: what was asked of the card up to here may take a while. Until it is done this is `busy`. */
  mark(): void {
    const { gl } = this;
    if (this.rehearsing) gl.deleteSync(this.rehearsing);
    this.rehearsing = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  /** Coast: whether the last first draw is still being made. Anything asked of the card now would wait for it. */
  get busy(): boolean {
    const { gl, rehearsing } = this;
    if (!rehearsing || gl.isContextLost()) return false;
    if (gl.getSyncParameter(rehearsing, gl.SYNC_STATUS) !== gl.SIGNALED) return true;
    gl.deleteSync(rehearsing);
    this.rehearsing = null;
    return false;
  }

  /** Whether drawing `variant` would wait for nothing. */
  isLinked(variant: GlassVariant): boolean {
    return this.programs[this.resolve(variant)] !== null;
  }

  private begin(variant: GlassVariant): void {
    if (!this.programs[variant] && !this.pending[variant])
      this.pending[variant] = beginVariant(this.gl, variant);
  }

  /** The variant this driver draws `variant`'s sets with. */
  private resolve(variant: GlassVariant): GlassVariant {
    // Without parallel compilation even a speculative link can stall the entire
    // compositor. Share the base glass program across rest, press and drag.
    if (!this.parallel && (variant === GlassVariant.Pills || variant === GlassVariant.Bar))
      return GlassVariant.CompactBar;
    return variant;
  }

  private variant(set: ShapeSet, progressive = false): GlassVariant {
    const variant = variantOf(set);
    return this.resolve(progressive && variant === GlassVariant.Single ? GlassVariant.Progressive : variant);
  }

  private programFor(variant: GlassVariant): GlassProgram {
    let ready = this.programs[variant];
    if (ready) return ready;
    const failure = this.failed[variant];
    if (failure) throw failure[0];
    // `Extended` draws every set exactly as the variant made for it does. While that one links in
    // the background, drawing with it keeps the frame from waiting for the link.
    const general = this.programs[GlassVariant.Extended];
    const started = this.pending[variant];
    if (
      variant !== GlassVariant.TabDispersion &&
      variant !== GlassVariant.Shadow &&
      variant !== GlassVariant.Progressive &&
      general &&
      this.parallel &&
      (!started || !linkDone(this.gl, started, this.completion))
    ) {
      this.begin(variant);
      return general;
    }
    this.pending[variant] = null;
    ready = this.finish(started ?? beginVariant(this.gl, variant));
    this.programs[variant] = ready;
    return ready;
  }

  draw(d: GlassDraw): void {
    // Coast: nothing to draw, and a shader of its own to link for it (a second or more of standstill).
    if (!d.set.shapes.length) return;
    const [x0, y0, x1, y1] = d.scissor;
    if (x1 <= x0 || y1 <= y0) return;
    const lens = d.set.lensEnd === d.set.bodyEnd + 1 ? d.set.shapes[d.set.bodyEnd] : null;
    if (lens?.selectionLens && lens.lift > 0 && lens.alpha > 0) {
      this.drawTab(d, lens);
    } else {
      const shadow = this.programs[GlassVariant.Shadow];
      const face = shadow && faceScissor(d);
      if (shadow && face) {
        this.drawGlass({ ...d, scissor: face });
        this.drawGlass(d, shadow, face);
      } else {
        this.drawGlass(d);
      }
    }
  }

  /**
   * Draw only the shadow `d.set`'s bodies cast, whole, as it lies under the glass. Under what
   * `draw` leaves with `cast` it makes the picture `draw` gives without.
   */
  drawCast(d: GlassDraw): void {
    const [x0, y0, x1, y1] = d.scissor;
    if (x1 <= x0 || y1 <= y0) return;
    this.drawGlass({ ...d, cast: true }, this.programFor(GlassVariant.Shadow));
  }

  // Resolve the spectral fringe from the already refracted image. This keeps
  // the seven samples independent of the cost of shading the underlying bar.
  private drawTab(d: GlassDraw, lens: Shape): void {
    const gl = this.gl;
    const [x0, y0, x1, y1] = d.scissor;
    const [sx, sy, ox, oy] = d.fragToLocal;
    const r = lens.rect;
    const lift = Math.min(lens.lift, 1);
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const px = (cx - ox) / sx;
    const py = (cy - oy) / sy;
    const halfW = r.width / (2 * Math.abs(sx));
    const halfH = r.height / (2 * Math.abs(sy));
    // Include neighbouring pixels only where the scissor cuts through
    // the lens or its sample footprint. Most draws already contain both.
    const reach = (Math.min(r.width, r.height) * lift) / 19;
    const padX = Math.ceil(reach / Math.abs(sx)) + 1;
    const padY = Math.ceil(reach / Math.abs(sy)) + 1;
    if (
      px + halfW + padX <= x0 ||
      px - halfW - padX >= x1 ||
      py + halfH + padY <= y0 ||
      py - halfH - padY >= y1
    )
      return this.drawGlass(d);
    const x = Math.min(x0, Math.max(x0 - padX, Math.floor(px - halfW) - padX));
    const y = Math.min(y0, Math.max(y0 - padY, Math.floor(py - halfH) - padY));
    const width = Math.max(x1, Math.min(x1 + padX, Math.ceil(px + halfW) + padX)) - x;
    const height = Math.max(y1, Math.min(y1 + padY, Math.ceil(py + halfH) + padY)) - y;
    // Grow in blocks so stretching the bar doesn't allocate every frame.
    if (!this.bar || this.bar.width < width || this.bar.height < height) {
      const w = Math.max(this.bar?.width ?? 0, Math.ceil(width / 64) * 64);
      const h = Math.max(this.bar?.height ?? 0, Math.ceil(height / 64) * 64);
      deleteTarget(gl, this.bar);
      this.bar = createTarget(gl, w, h);
    }
    this.drawGlass({
      ...d,
      framebuffer: this.bar.framebuffer,
      targetWidth: this.bar.width,
      targetHeight: this.bar.height,
      scissor: [0, 0, width, height],
      fragToLocal: [sx, sy, ox + x * sx, oy + y * sy],
      blend: false,
      opacity: 1,
      cast: false,
    });
    const pass = this.programFor(GlassVariant.TabDispersion);
    this.bind(d, pass);
    const state = drawState(gl);
    state.texture(UNIT_BAR, this.bar.texture);
    state.uniform2f(pass.u.uOrigin, x, y);
    // Reuse the exact corner geometry packed by drawGlass for the moving selection.
    const index = d.set.bodyEnd;
    gl.uniform4fv(pass.u.uBox, this.box, index * 4, 4);
    gl.uniform4fv(pass.u.uRadii, this.radii, index * 4, 4);
    gl.uniform4fv(pass.u.uSplits, this.splits, index * 4, 4);
    gl.uniform1fv(pass.u.uSmoothing, this.smoothing, index, 1);
    this.setLighting(pass.u, d.surface.material);
    state.uniform1i(pass.u.uSegment, lens.selectionLens === "segment" ? 1 : 0);
    state.uniform1f(pass.u.uLift, lift);
    const shadow = d.cast && index > 0 ? d.surface.material.shadow : null;
    state.uniform1f(pass.u.uCast, shadow ? shadow.color[3] * this.shape[2]! : 0);
    if (shadow) {
      this.setShadow(pass.u, shadow);
      gl.uniform4fv(pass.u.uCastBox, this.box, 0, 4);
      gl.uniform4fv(pass.u.uCastRadii, this.radii, 0, 4);
      gl.uniform4fv(pass.u.uCastSplits, this.splits, 0, 4);
      state.uniform1f(pass.u.uCastSmoothing, this.smoothing[0]!);
    }
    state.uniform1f(pass.u.uOpacity, Math.min(1, Math.max(0, d.opacity)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private setShadow(u: GlassProgram["u"], shadow: BoxShadow | null): void {
    drawState(this.gl).uniform4f(
      u.uShadow,
      shadow?.x ?? 0,
      shadow?.y ?? 0,
      (shadow?.blur ?? 0) / 2,
      shadow?.spread ?? 0,
    );
  }

  private setLighting(u: GlassProgram["u"], material: Material): void {
    const state = drawState(this.gl);
    state.uniform4f(
      u.uOptics,
      material.appearance === "dark" ? 1 : 0,
      Math.max(0, material.bezel),
      Math.max(0, material.pull),
      material.falloff === 0 ? 0 : Math.max(0.5, material.falloff),
    );
    state.uniform1f(u.uRimProfile, material.rimProfile ?? 0);
    state.uniform4f(u.uFrostSurface, material.frostSpread ?? -1, material.frostTexture ?? 0,
      material.textureFollowsFrost ? 1 : 0, material.textureStyle ?? 0);
    state.uniform1f(u.uTextureScale, material.textureScale ?? 1);
    if (u.uReflectionMaxDepth) {
      const top = material.reflectionEdges?.top ?? DEFAULT_REFLECTION_EDGE;
      const bottom = material.reflectionEdges?.bottom ?? DEFAULT_REFLECTION_EDGE;
      const left = material.reflectionEdges?.left ?? DEFAULT_REFLECTION_EDGE;
      const right = material.reflectionEdges?.right ?? DEFAULT_REFLECTION_EDGE;
      state.uniform4f(u.uReflectionTop, ...top);
      state.uniform4f(u.uReflectionBottom, ...bottom);
      state.uniform4f(u.uReflectionLeft, ...left);
      state.uniform4f(u.uReflectionRight, ...right);
      // Bound the interior shortcut using all spreads, including at interpolated corners.
      state.uniform1f(u.uReflectionMaxDepth, [top, bottom, left, right].some((edge) => edge[0] > 0 || edge[1] > 0)
        ? Math.max(12 * top[3], 12 * bottom[3], 12 * left[3], 12 * right[3], 1.2 * Math.max(top[2], bottom[2], left[2], right[2])) : 0);
    }
    // Specular glass turns its highlights to the axis it is given; other glass is lit from above.
    const angle = material.lightAngle ?? null;
    state.uniform2f(
      u.uLight,
      angle === null ? 0 : Math.cos(angle),
      angle === null ? -1 : Math.sin(angle),
    );
    state.uniform4f(
      u.uLighting,
      material.shine,
      material.sheen,
      material.hairline,
      material.hairlineCap,
    );
  }

  private bind(d: GlassDraw, glass: GlassProgram): void {
    const { surface } = d;
    const { program, u } = glass;
    const [x0, y0, x1, y1] = d.scissor;
    const state = drawState(this.gl);
    state.framebuffer(d.framebuffer);
    state.viewport(0, 0, d.targetWidth, d.targetHeight);
    // The shadow pass sets a separate scissor per strip.
    if (d.cast || glass !== this.programs[GlassVariant.Shadow])
      state.scissor(x0, y0, x1 - x0, y1 - y0);
    state.blend(d.blend);
    state.use(program);

    // Local CSS px to screen CSS px: a scale and an offset.
    const sx = (surface.size.width > 0 ? surface.screen.width / surface.size.width : 1) || 1;
    const sy = (surface.size.height > 0 ? surface.screen.height / surface.size.height : 1) || 1;
    const ox = surface.screen.x;
    const oy = surface.screen.y;
    state.uniform4f(
      u.uFragToLocal,
      d.fragToLocal[0],
      d.fragToLocal[1],
      d.fragToLocal[2],
      d.fragToLocal[3],
    );
    const vw = d.viewport.width;
    const vh = d.viewport.height;
    if (u.uLocalToBackdrop) state.uniform4f(u.uLocalToBackdrop, sx / vw, sy / vh, ox / vw, oy / vh);
    if (d.frost && u.uLocalToFrost) {
      const [fx, fy] = d.frost.uvScale;
      state.uniform4f(u.uLocalToFrost, sx * fx, sy * fy, ox * fx, oy * fy);
    }
    if (d.lowFrost && u.uLocalToLowFrost) {
      const [fx, fy] = d.lowFrost.uvScale;
      state.uniform4f(u.uLocalToLowFrost, sx * fx, sy * fy, ox * fx, oy * fy);
    }
    if (d.reflectionFrost && u.uLocalToReflectionFrost) {
      const [fx, fy] = d.reflectionFrost.uvScale;
      state.uniform4f(u.uLocalToReflectionFrost, sx * fx, sy * fy, ox * fx, oy * fy);
    }
    if (u.uProgressiveParams) {
      const maximum = d.progressive?.length ? surface.material.progressiveBlur ?? 0 : 0;
      const angle = (surface.material.progressiveAngle ?? 90) * Math.PI / 180;
      state.uniform4f(u.uProgressiveParams, Math.cos(angle), Math.sin(angle), maximum, 1 / (d.progressive?.[0]?.gamma ?? 1));
      if (u.uProgressiveCurve) state.uniform3f(u.uProgressiveCurve, surface.material.progressiveCurve ?? 0, surface.material.progressiveOver ?? 0, surface.material.progressivePlain ? 1 : 0);
      if (u.uProgressiveSliver) state.uniform3f(u.uProgressiveSliver, ...(surface.material.progressiveSliver ?? noSliver));
      if (u.uProgressiveFalloff) state.uniform4f(u.uProgressiveFalloff, ...(surface.material.progressiveFalloff ?? noFalloff));
      if (maximum > 0) {
        progressiveMappings.forEach((name, i) => {
          const level = d.progressive?.[i];
          state.texture(UNIT_PROGRESSIVE + i, level?.texture ?? this.empty);
          if (level) {
            const [fx, fy] = level.uvScale;
            const [dx, dy] = level.uvOffset ?? [0, 0];
            state.uniform4f(u[name], sx * fx, sy * fy, ox * fx + dx, oy * fy + dy);
          }
        });
      } else {
        progressiveSamplers.forEach((_, i) => state.texture(UNIT_PROGRESSIVE + i, this.empty));
      }
    }
    state.uniform1f(u.uPixel, d.pixel);
    state.texture(UNIT_BACKDROP, d.backdrop);
  }

  /**
   * Find an inset where one opaque body must win the entire smooth-min fold.
   * For a shape of depth at most D, its distance is >= -D. cornerOf splits
   * each axis between two corners, so the farthest either side can reach is
   * the half extent plus the larger absolute split on that axis.
   */
  private setBodyBounds(u: GlassProgram["u"], count: number): void {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    let pad = 0;
    let opaque = true;
    let candidate = 0;
    let deepest = 0;
    let prior = 0;
    let inset = 0;
    for (let i = 0; i < count; i += 1) {
      const o = 4 * i;
      const depth = Math.min(
        this.box[o + 2]! + Math.max(Math.abs(this.splits[o + 2]!), Math.abs(this.splits[o + 3]!)),
        this.box[o + 3]! + Math.max(Math.abs(this.splits[o]!), Math.abs(this.splits[o + 1]!)),
      );
      const k = this.shape[o + 3]!;
      left = Math.min(left, this.box[o]! - this.box[o + 2]!);
      top = Math.min(top, this.box[o + 1]! - this.box[o + 3]!);
      right = Math.max(right, this.box[o]! + this.box[o + 2]!);
      bottom = Math.max(bottom, this.box[o + 1]! + this.box[o + 3]!);
      opaque &&= this.shape[o + 2] === 1;
      pad += k / 4;
      if (depth > deepest) {
        candidate = i;
        deepest = depth;
        // A distance below -prior - k replaces every earlier body (share 0).
        inset = prior + k;
      } else {
        // Below -depth - k the candidate survives this later fold (share 1).
        inset = Math.max(inset, depth + k);
      }
      // The next candidate must beat the whole prefix, including all its
      // merges. A smooth-min can lower the smaller distance by at most k/4.
      prior = Math.max(prior, depth) + k / 4;
    }
    const o = candidate * 4;
    const r = Math.max(this.radii[o]!, this.radii[o + 1]!, this.radii[o + 2]!, this.radii[o + 3]!);
    this.gl.uniform2f(u.uInterior, candidate, Math.max(inset, r));
    // Outside all boxes each fold can bring the contour at most k/4 closer.
    // Shadows still depend on the *unshifted* field's alpha. Invert the
    // bounds to disable the shortcut when that alpha may vary.
    if (opaque) this.gl.uniform4f(u.uBodyBounds, left - pad, top - pad, right + pad, bottom + pad);
    else this.gl.uniform4f(u.uBodyBounds, 0, 0, -1, -1);
  }

  private drawGlass(d: GlassDraw, glass = this.programFor(this.variant(d.set, Boolean(d.progressive?.length))), face?: Box): void {
    const gl = this.gl;
    const { surface, set } = d;
    const material = surface.material;
    this.bind(d, glass);
    const { u, held } = glass;
    const state = drawState(gl);
    const frost = d.frost?.texture ?? this.empty;
    state.texture(UNIT_FROST, frost);
    state.uniform1i(u.uFrosted, d.frost ? 1 : 0);
    if (d.frost) state.uniform1f(u.uInvFrostGamma, 1 / d.frost.gamma);
    if (u.uLowFrosted) {
      state.texture(UNIT_LOW_FROST, d.lowFrost?.texture ?? this.empty);
      state.uniform1i(u.uLowFrosted, d.lowFrost ? 1 : 0);
    }
    if (u.uReflectionFrosted) {
      const reflection = d.reflectionFrost;
      state.texture(UNIT_REFLECTION_FROST, reflection?.texture ?? this.empty);
      state.uniform1i(u.uReflectionFrosted, reflection ? 1 : 0);
      if (reflection) state.uniform1f(u.uInvReflectionGamma, 1 / reflection.gamma);
    }
    const labels = d.labels?.texture ?? this.empty;
    state.texture(UNIT_LABELS, labels);
    const bar = set.shapes[0];
    const accent = d.labels && bar?.selectionColor;
    const labeled = accent ? 2 : d.labels ? 1 : bar?.selectionColor ? -1 : 0;
    if (accent) state.uniform4f(u.uSelectionColor, accent[0], accent[1], accent[2], accent[3]);
    state.uniform1i(u.uLabeled, labeled);
    const map = d.labels?.map;
    // The texture is captured once at rest. Carry its labels with the moving bar
    // without modifying the DOM or having to repaint the texture on every frame.
    const rect = (accent || bar?.stretchLabels) && bar?.rect;
    const map0 = map ? map[0] * (rect ? surface.size.width / rect.width : 1) : 0;
    const map1 = map ? map[1] * (rect ? surface.size.height / rect.height : 1) : 0;
    const map2 = map ? map[2] - (rect ? rect.x * map0 : 0) : 0;
    const map3 = map ? map[3] - (rect ? rect.y * map1 : 0) : 0;
    state.uniform4f(u.uLabelMap, map0, map1, map2, map3);
    // Coast: the words stand still in the texture, so where one colour ends is said in its own coordinates.
    const inks = accent && map ? bar?.selectionInks : undefined;
    state.uniform1i(u.uInks, inks ? Math.min(inks.length, MAX_INKS) : 0);
    if (inks && map) {
      const packed = new Float32Array(4 * MAX_INKS);
      inks.slice(0, MAX_INKS).forEach(({ to, color }, i) => packed.set([color[0], color[1], color[2], to * map[0] + map[2]], 4 * i));
      gl.uniform4fv(u.uInk, packed);
    }

    // The shader reads shapes [0, count) only, so only those are written and uploaded.
    const count = set.shapes.length;
    const box = this.box;
    const radii = this.radii;
    const splits = this.splits;
    const shapeData = this.shape;
    const tint = this.tint;
    // A shadow immediately follows its face and reuses the packed geometry.
    const pack = face ? 0 : count;
    for (let i = 0; i < pack; i += 1) {
      const shape = set.shapes[i]!;
      const r = shape.rect;
      const o = i * 4;
      const hx = r.width / 2;
      const hy = r.height / 2;
      box[o] = r.x + hx;
      box[o + 1] = r.y + hy;
      box[o + 2] = hx;
      box[o + 3] = hy;
      const corners = shape.radii;
      const r0 = corners[0];
      const r1 = corners[1];
      const r2 = corners[2];
      const r3 = corners[3];
      radii[o] = r0;
      radii[o + 1] = r1;
      radii[o + 2] = r2;
      radii[o + 3] = r3;
      const even = r0 >= 1e-3 && r0 === r1 && r0 === r2 && r0 === r3;
      splits[o] = even ? 0 : hy * ((2 * r0) / Math.max(r0 + r3, 1e-3) - 1);
      splits[o + 1] = even ? 0 : hy * ((2 * r1) / Math.max(r1 + r2, 1e-3) - 1);
      splits[o + 2] = even ? 0 : hx * ((2 * r0) / Math.max(r0 + r1, 1e-3) - 1);
      splits[o + 3] = even ? 0 : hx * ((2 * r3) / Math.max(r3 + r2, 1e-3) - 1);
      shapeData[o] = Math.min(1, Math.max(0, shape.lift));
      shapeData[o + 1] = shape.magnify > 0 ? shape.magnify : 1;
      shapeData[o + 2] = Math.min(1, shape.alpha);
      shapeData[o + 3] = set.merge[i] ?? 0;
      const color = shape.tint;
      tint[o] = color ? color[0] : 0;
      tint[o + 1] = color ? color[1] : 0;
      tint[o + 2] = color ? color[2] : 0;
      tint[o + 3] = color ? color[3] : 0;
      this.light[i] = Math.min(1, Math.max(0, shape.light));
      this.smoothing[i] = Math.min(1, Math.max(0, shape.smoothing ?? 1));
    }
    const bodiesChanged = held.bodyEnd !== set.bodyEnd;
    if (bodiesChanged) {
      state.uniform1i(u.uBodyEnd, set.bodyEnd);
      held.bodyEnd = set.bodyEnd;
    }
    state.uniform1i(u.uLensEnd, set.lensEnd);
    if (set.lensEnd > set.bodyEnd) {
      const lens = set.lensEnd === set.bodyEnd + 1 ? set.shapes[set.bodyEnd] : null;
      const lensKind =
        lens?.role === "slider" ? 1 : lens?.role === "thumb" ? 2 : lens?.selectionLens ? 3 : 0;
      if (lensKind === 2 || lensKind === 3)
        state.uniform1f(u.uLensExpansion, lens?.expansion ?? lens?.lift ?? 0);
      if (lensKind === 3) gl.uniform2f(u.uLensGive, lens?.give?.[0] ?? 1, lens?.give?.[1] ?? 1);
      state.uniform1i(u.uLensKind, lensKind);
    }
    state.uniform1i(u.uPillEnd, count);
    if (count > 0) {
      const boxesChanged = changed(held.box, box, count * 4);
      const radiiChanged = changed(held.radii, radii, count * 4);
      const splitsChanged = changed(held.splits, splits, count * 4);
      const shapesChanged = changed(held.shape, shapeData, count * 4);
      if (boxesChanged) gl.uniform4fv(u.uBox, box, 0, count * 4);
      if (radiiChanged) gl.uniform4fv(u.uRadii, radii, 0, count * 4);
      if (splitsChanged) gl.uniform4fv(u.uSplits, splits, 0, count * 4);
      if (shapesChanged) gl.uniform4fv(u.uShape, shapeData, 0, count * 4);
      if (
        u.uInterior &&
        (set.bodyEnd > 1 ||
          (set.bodyEnd === 1 && glass === this.programs[GlassVariant.Extended])) &&
        (bodiesChanged || boxesChanged || radiiChanged || splitsChanged || shapesChanged)
      )
        this.setBodyBounds(u, set.bodyEnd);
      if (changed(held.tint, tint, count * 4)) gl.uniform4fv(u.uShapeTint, tint, 0, count * 4);
      if (changed(held.light, this.light, count))
        gl.uniform1fv(u.uShapeLight, this.light, 0, count);
      if (changed(held.smoothing, this.smoothing, count))
        gl.uniform1fv(u.uSmoothing, this.smoothing, 0, count);
    }

    const opacity = Math.min(1, Math.max(0, d.opacity));
    state.uniform1f(u.uOpacity, opacity);
    this.setLighting(u, material);
    const shadow = material.shadow;
    state.uniform3f(
      u.uParams,
      Math.min(1, Math.max(0, material.dispersion)),
      Math.min(1, Math.max(0, material.dim)),
      shadow ? shadow.color[3] : 0,
    );
    state.uniform2f(u.uSharp, material.sharp, material.rimSharp);
    state.uniform4f(u.uFace, material.lift, material.gain, material.curve, material.saturation);
    const glassTint = material.tint;
    if (glassTint) state.uniform4f(u.uTint, glassTint[0], glassTint[1], glassTint[2], glassTint[3]);
    else state.uniform4f(u.uTint, 0, 0, 0, 0);
    if (u.uTintFlat) state.uniform1f(u.uTintFlat, material.tintFlat ? 1 : 0);
    this.setShadow(u, shadow);
    state.uniform1f(u.uCast, d.cast ? 1 : 0);
    if (face) {
      // Partition the original scissor exactly once, including on blended targets.
      const [x0, y0, x1, y1] = d.scissor;
      const [x, y, r, b] = face;
      this.strip(x0, y0, x1, y);
      this.strip(x0, b, x1, y1);
      this.strip(x0, y, x, b);
      this.strip(r, y, x1, b);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  private strip(x: number, y: number, r: number, b: number): void {
    if (x >= r || y >= b) return;
    const gl = this.gl;
    drawState(gl).scissor(x, y, r - x, b - y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose(): void {
    for (let i = 0; i < VARIANT_COUNT; i += 1) {
      const glass = this.programs[i];
      if (glass) {
        this.gl.deleteProgram(glass.program);
        this.programs[i] = null;
      }
      const started = this.pending[i];
      if (started) {
        abortProgram(this.gl, started);
        this.pending[i] = null;
      }
    }
    deleteTarget(this.gl, this.bar);
    this.gl.deleteTexture(this.empty);
  }
}

function beginVariant(gl: GL, variant: GlassVariant): PendingProgram {
  const meta = VARIANT_META[variant]!;
  return beginProgram(gl, meta.name, fullscreenVertex, VARIANT_SOURCES[variant]!);
}
