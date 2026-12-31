import { lensReach } from "../core/backdrop";
import { reflectionFrostOf } from "../core/material";
import { DEFAULT_REFLECTION_EDGE, REFLECTION_EDGES } from "../protocol";
import type {
  BackdropReading,
  BoxShadow,
  Picture,
  PreparedMotion,
  DisplayListPatch,
  FrameMessage,
  FrameUpdate,
  Material,
  Shape,
  SurfaceFrame,
  SurfacePlace,
} from "../protocol";
import { Atlas } from "./atlas";
import { Backlog } from "./backlog";
import { DisplayList, surfaceScale } from "./display-list";
import { FrostCache, frostReach, progressiveSigmas, type Frost } from "./frost";
import { progressiveBands, progressiveRamp } from "./progressive";
import {
  abortProgram,
  completionQuery,
  createTarget,
  deleteTarget,
  drawState,
  forgetState,
  type GL,
  linkDone,
  type PendingProgram,
  type Target,
} from "./gl";
import {
  arrangeShapes,
  frostGamma,
  GlassPass,
  meltReach,
  readBounds,
  variantOf,
  DIRECT_FIRST,
  DIRECT_WARM_ORDER,
  warmOrder,
  type ShapeSet,
} from "./glass";
import { BackdropMeter } from "./measure";
import { ItemPainter } from "./painter";
import {
  coming,
  contains,
  covers,
  EMPTY,
  expand,
  fromRect,
  intersect,
  intersects,
  isEmpty,
  toPixels,
  holding,
  union,
  withBox,
  withPainted,
  type Box,
  type Region,
} from "./rect";

/**
 * One frame, start to finish:
 *
 * 1. Plan (CPU only). Surfaces are grouped into levels: a surface sits one level above the
 *    highest lower-ranked surface it overlaps. Level 0's backdrop is the page; level L's is
 *    level L-1's plus the glass and items of the level L-1 surfaces. Each level
 *    gets a signature of everything its pixels depend on and the region its surfaces read.
 * 2. Backdrops. The page texture is repainted only in the region glass reads, and only when the
 *    display list or scrolling changed or glass moved beyond what was painted. A higher level
 *    copies the level below and draws the lower surfaces over it, again only when needed; when
 *    no lower surface overlaps what it reads, it simply reuses the level below.
 * 3. Frost for frosted surfaces, cached per backdrop.
 * 4. Glass for every surface whose inputs changed, into a region of the shared GL canvas, then
 *    `drawImage` into its placeholder canvas (on iOS the page does that). A surface's inputs are its own frame and the page and
 *    lower surfaces only where it reads, so an unchanged placeholder is never re-presented.
 */

/**
 * Extra CSS px repainted around what glass reads, so small moves reuse the backdrop. Not while the
 * backdrop itself changes every frame: there is nothing to reuse then (see `marginFor`).
 */
const MARGIN = 64;
/** The GL canvas's size is a multiple of this. */
const CANVAS_STEP = 128;
/** Frames of history the GL canvas is sized for when it shrinks. */
const SHRINK_AFTER_FRAMES = 60;
/**
 * The same on iOS: WebKit copies the whole GL canvas for every frame, a few times over, and what
 * scrolling needs is a fraction of what the first frame did.
 */
const IOS_SHRINK_AFTER_FRAMES = 12;
/** Coast: when a copy takes half a 60 Hz frame, do not keep over two thirds of it empty. */
const SLOW_COPY_MS = 8;
const MAX_COPY_RATIO = 3;
/** Coast: how many times the screen the canvas may hold, because all of it is copied with every picture. More is drawn in turns. */
const MOST_SCREENS = 1.5;
/** Coast: how long the backdrop of a level nothing stands on any more is kept, in ms. Each is as large as the screen. */
const DEEP_FOR = 1000;
/**
 * On iOS a change in the glass under a frosted placeholder that its blur hides can wait this
 * long, ms, and then takes turns, one placeholder a frame. The button that opened a popover would
 * otherwise redraw the popover, and with it the glass inside it, on every frame of its own
 * spring: a handful of large placeholders, in the time the button needs to move smoothly.
 * Whatever else changes a placeholder is drawn at once.
 */
const UNDER_GLASS_MS = 400;
/**
 * Glass that is wholly transparent is brought up to date at least this often, ms, one placeholder
 * a frame, and once nothing changes any more. Glass waits like that to be faded in (a button for
 * when something is selected, a bar for when another folds away), over a page that scrolls:
 * nobody sees it, yet it would cost as much as all the glass that shows. It is current within a
 * frame of showing, as glass always is.
 */
const HIDDEN_MS = 400;
/** A frame of its own for them waits this long, ms, for one the page sends to go along with. */
const HIDDEN_ALONE_MS = 50;
/** Coast: the most the page is painted past the screen, CSS px. More than the strongest blur needs, and a bound on what it costs. */
const PAST_MOST = 96;
/**
 * Coast: how far past the screen a blur that comes in is drawn along with the part that shows, CSS px. The browser
 * may have scrolled that far on when the picture is seen.
 */
const AHEAD = 256;
/** The blur hides glass under it that moved less than this many sigma. Coast: upstream has 0.5, which shows on a slide. */
const HIDDEN_SHIFT = 0.05;

export interface Timings {
  redrawn?: number[];
  underlay: number;
  frost: number;
  glass: number;
  copy: number;
  surfaces: number;
  /** Of `surfaces`, how many were redrawn only in part, and the device px redrawn in all. */
  partial: number;
  pixels: number;
  /** Ms until what was left for later is due (`UNDER_GLASS_MS`, `HIDDEN_MS`), 0 if nothing was. */
  held: number;
}

/** A canvas on the page that this worker draws. */
interface Placeholder {
  readonly surface: number;
  /** Whether it holds the surface's shadow instead of its glass (see `SurfaceFrame.cast`). */
  readonly shadow: boolean;
  /** Null where the page puts pictures on it (see `Picture` in the protocol). */
  readonly canvas: OffscreenCanvas | null;
  readonly context: OffscreenCanvasRenderingContext2D | null;
  /** Last `globalCompositeOperation` written to `context`, reset when the canvas resizes. */
  compositeOp: "copy" | "source-over";
}

/** The canvas a surface's shadow is drawn on, and what it shows (NaN: nothing). */
interface Cast extends Placeholder {
  lo: number;
  hi: number;
}

/** Coast: each piece of glass under a blur, as a hash, and where on the blur it is (device px of its placeholder). */
type Below = ReadonlyMap<number, { readonly lo: number; readonly hi: number; readonly box: Box }>;

interface Slot extends Placeholder {
  /** The canvas for its shadow, for a surface with one (see `SurfaceFrame.cast`). */
  cast: Cast | null;
  /** Hash of the inputs of what the placeholder shows (NaN: nothing); equal inputs skip drawing. */
  signatureLo: number;
  signatureHi: number;
  /** The same without the glass below it, and when it was drawn (see `UNDER_GLASS_MS`). */
  stillLo: number;
  stillHi: number;
  drawnAt: number;
  /** The last frame it was brought up to date with, and when (see `HIDDEN_MS`). */
  seenFrame: number;
  seenAt: number;
  /** The glass below it when it was drawn: each surface's shapes, CSS px from its own origin. */
  under: Map<number, Box>;
  labels: Target | null;
  labelSignature: string;
  /** What the placeholder shows, in parts, so a frame redraws only the part that changed. */
  shown: Shown | null;
  /**
   * Coast: of a plain blur, the signature without where it lies against the edges of the painted page, and
   * the device px of it that show what is really behind them. Only what is in sight counts.
   */
  calmLo: number;
  calmHi: number;
  right: Box;
  /** Coast: the version of the page and the glass under it that a plain blur shows. */
  stamp: number;
  below: Below;
}

/**
 * A placeholder's pixels, by what they depend on. `whole`: inputs that change every pixel (size,
 * shadow, labels). `inside`: what shows only inside the shapes (the backdrop where the glass
 * reads, where it is on screen, and the material's frost and tone). `shapes`: one hash per shape
 * (lo, hi, lo, hi, ...), and `boxes` the local CSS px each one's change reaches (its shadow, lens
 * ring and merging).
 */
interface Shown {
  readonly wholeLo: number;
  readonly wholeHi: number;
  readonly insideLo: number;
  readonly insideHi: number;
  readonly shapes: readonly number[];
  readonly boxes: readonly Box[];
}

/** A region of the GL canvas (x, y, size) to copy into a placeholder at (dx, dy). */
interface Copy {
  readonly slot: Placeholder;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly dx: number;
  readonly dy: number;
  /** The placeholder's size; a copy smaller than it leaves the rest as it was. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

/** What the GL canvas held at some point of a frame, and where that goes. */
interface Drawn {
  readonly bitmap: ImageBitmap;
  readonly copies: readonly Copy[];
}

/** A shadow to draw into the GL canvas, at its own scale (see `castsDue`). */
interface DueCast {
  readonly cast: Cast;
  readonly plan: Plan;
  readonly width: number;
  readonly height: number;
  spot: readonly [number, number] | null;
}

/** One surface to draw into the GL canvas: where, from which backdrop, with which frost. */
interface Job {
  readonly plan: Plan;
  readonly x: number;
  readonly y: number;
  readonly region: Box;
  readonly backdrop: Target;
  readonly frost: Frost | null;
  readonly lowFrost: Frost | null;
  readonly progressive?: readonly (Frost | null)[];
  readonly reflectionFrost: Frost | null;
  readonly labels: { texture: WebGLTexture; map: readonly [number, number, number, number] } | null;
  /** Its backdrop's and frost's order of first use this frame (-1: no frost), to sort by. */
  readonly backdropKey: number;
  readonly frostKey: number;
}

/** What a surface's material implies, kept while the surface keeps the same material object. */
interface MaterialFacts {
  readonly material: Material;
  /** Hash of the whole material, and of what shows outside the shapes (kind, appearance, shadow). */
  readonly lo: number;
  readonly hi: number;
  readonly wholeLo: number;
  readonly wholeHi: number;
  /** Frost sigma rounded to half px (0: none), its gamma, and how far past a read it reaches. */
  readonly sigma: number;
  readonly lowSigma: number;
  readonly reflectionSigma: number;
  readonly gamma: number;
  readonly frostReach: number;
  /** How far the shadow reaches past a body, CSS px (0: no shadow). */
  readonly shadowReach: number;
}

/** What a surface's shapes imply, kept while the surface keeps the same shapes array. */
interface ShapeFacts {
  readonly shapes: readonly Shape[];
  readonly set: ShapeSet;
  /** Local CSS px: where the glass reads, its bodies, and its shapes with the merge and outline. */
  readonly read: Box;
  readonly body: Box;
  readonly inside: Box;
  /** Hash of every shape, and one per arranged shape with its merge (lo, hi, lo, hi, ...). */
  readonly lo: number;
  readonly hi: number;
  readonly hashes: readonly number[];
}

interface Facts {
  readonly material: MaterialFacts;
  readonly shapes: ShapeFacts;
  /** Local CSS px the shader touches, and how far each shape's change reaches (see `Shown`). */
  readonly draw: Box;
  readonly boxes: readonly Box[];
}

interface Plan {
  readonly surface: SurfaceFrame;
  readonly facts: Facts;
  readonly set: ShapeSet;
  readonly scale: readonly [number, number];
  /** Screen CSS px the glass reads from its backdrop. */
  readonly read: Box;
  /** Screen CSS px the backdrop must be valid over (reads plus the frost's reach). */
  readonly paint: Box;
  /** `paint` as it would be if the viewport had no edges. */
  readonly reach: Box;
  /**
   * Coast: how far from a px of it lies what that px shows, CSS px, where that is known: a blur without
   * refraction. Undefined: anything it reads may show anywhere on it.
   */
  readonly spread: number | undefined;
  /** Screen CSS px the surface's canvas covers. */
  readonly footprint: Box;
  /** The same with the canvas of its shadow, where it has one. */
  readonly shows: Box;
  /**
   * The part of `shows` that glass over this one can see it in: its shapes with what they
   * cast, and what lies on it. A canvas also has room for what may come (a press that stretches a
   * button, the deepest shadow it can take), often many times what it shows. Counting that as
   * drawn would stack glass that is nowhere near it on top of it, with a backdrop of its own.
   */
  readonly ink: Box;
  /** Frost sigma rounded to half px (0: none). */
  readonly sigma: number;
  readonly gamma: number;
  /** Placeholder size in device px. */
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  /** CSS pixels per actual placeholder pixel, after rounding the backing dimensions. */
  readonly sampleStep: readonly [number, number];
  level: number;
  /**
   * This frame's hashes: the surface itself where it is on screen, what its placeholder shows, and
   * its backdrop. The last two are the same wherever on screen they are: glass that scrolls along
   * with everything it shows looks the same all the way.
   */
  selfLo: number;
  selfHi: number;
  lo: number;
  hi: number;
  /**
   * Coast: `lo` and `hi` of a plain blur without the edges of the painted page (see `Slot.right`), and without what
   * is known to have changed only in some places: the page itself and the glass under it.
   */
  calmLo: number;
  calmHi: number;
  stamp: number;
  below: Below;
  /** Coast: how the page lies behind a plain blur without those edges, and where on the screen that is all there is to it. */
  awayLo: number;
  awayHi: number;
  away: Box;
  /** Coast: what a frame needs behind it, where that is less than `read` and `paint`: only a part is drawn. */
  part: { readonly read: Box; readonly paint: Box } | null;
  /** Coast: how the page lies behind it, without what changed there. */
  pageLo: number;
  pageHi: number;
  /** Coast: the surface itself, wherever on screen it is. */
  ownLo: number;
  ownHi: number;
  /** Coast: what glass it reads, directly. */
  unders: readonly Plan[];
  backdropLo: number;
  backdropHi: number;
  /** What its placeholder shows, leaving out the glass below it. */
  stillLo: number;
  stillHi: number;
}

interface Layer {
  target: Target | null;
  signature: string;
  /** Where the layer holds what its signature says, CSS px. */
  valid: Region;
  usedAt: number;
  /** Coast: when a frame last had this many levels, whether or not it drew this one. */
  wantedAt?: number;
  /** Coast: the picture that last asked for it. */
  wantedIn?: number;
  /** The frame it was last painted afresh, for a new signature. */
  paintedAt: number;
}

/** What a level reads: a texture, the key frost is cached under, its signature and validity. */
interface Level {
  readonly key: string;
  readonly signature: string;
  /** `signature` as a hash, which the level above chains from. */
  readonly lo: number;
  readonly hi: number;
  layer: Layer;
}

interface Gpu {
  readonly painter: ItemPainter;
  readonly frost: FrostCache;
  readonly glass: GlassPass;
  readonly meter: BackdropMeter;
  readonly backlog: Backlog;
}

/** The programs a renderer starts with, linking (see `Renderer.start`). */
interface Starting {
  readonly item: PendingProgram;
  readonly frost: { down: PendingProgram; blur: PendingProgram };
  readonly glass: PendingProgram;
  readonly measure: PendingProgram;
}

export class Renderer {
  readonly list = new DisplayList();
  readonly atlas: Atlas;
  private gpu: Gpu | null = null;
  /** Programs still linking before the first frame can be drawn (see `start`). */
  private starting: Starting | null = null;
  private readonly slots = new Map<number, Slot>();
  /**
   * Each attached surface's material and shapes as last posted: frames leave them out while they
   * stay the same (see `SurfaceUpdate`). Kept through a lost context.
   */
  private readonly kept = new Map<number, { material: Material; shapes: readonly Shape[] }>();
  /** Each attached surface's `Facts`, made again only for a new material or shapes object. */
  private readonly facts = new Map<number, Facts>();
  private page: Layer = { target: null, signature: "", valid: [], usedAt: 0, paintedAt: -Infinity };
  private layers: Layer[] = [];
  /** Coast: how far the picture of the page goes on past the screen, CSS px. It only grows, a new size makes everything again. */
  private past = 0;
  /** Coast: whether there is any page beside the screen. Most only go on above and below it, and what is not there costs nothing. */
  private sideways = false;
  /** Coast: where a row or column of the page waits to be repeated (see `repeatPast`). */
  private line: { row: Target; column: Target } | null = null;
  private sceneWidth = 0;
  private sceneHeight = 0;
  private scrollVersion = 0;
  private lastOffsets: Float32Array = new Float32Array(0);
  private frameIndex = 0;
  private compactedAt = -Infinity;
  /** The GL canvas size each of the last frames needed, a ring of SHRINK_AFTER_FRAMES. */
  private readonly recentWidths = new Float64Array(SHRINK_AFTER_FRAMES);
  private readonly recentHeights = new Float64Array(SHRINK_AFTER_FRAMES);
  private recentCount = 0;
  private recentNext = 0;
  private lastCopyMs = 0;
  private readonly maxTexture: number;
  private readonly maxCanvas: number;
  /** Scratch reused by every frame (one frame renders at a time). */
  /** Coast: every surface of this frame by its id, to find what one stands on. */
  private readonly byId = new Map<number, SurfaceFrame>();
  private readonly planned = new Set<number>();
  private readonly regions = new Map<Plan, Box>();
  private readonly active = new Set<Plan>();
  private readonly spots = new Map<Plan | DueCast, [number, number]>();
  private readonly frostNeed = new Map<string, Box[]>();
  private readonly frosts = new Map<string, Frost>();
  /** What the last frame drew and has yet to be shown. */
  private readonly drawn: Drawn[] = [];
  private readonly jobs: Job[] = [];
  private readonly sortedJobs: Job[] = [];
  private readonly textureOrder = new Map<WebGLTexture, number>();
  private readonly ownerById = new Map<number, SurfaceFrame>();
  private ownerBuf = new Float32Array(0);

  constructor(
    private readonly canvas: OffscreenCanvas | HTMLCanvasElement,
    private gl: GL,
    /** On iOS: the page puts what is drawn on its canvases (see `Picture` in the protocol). */
    private readonly onPage: boolean,
    /** Coast: how what is drawn is taken from the canvas. Holds until the next one, which is all a canvas of the page promises. */
    private readonly picture = () => (canvas as OffscreenCanvas).transferToImageBitmap(),
  ) {
    this.atlas = new Atlas(gl);
    this.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    this.maxCanvas = Math.min(this.maxTexture, dims[0] ?? 4096, dims[1] ?? 4096, 8192);
    // Every program starts linking now, so drivers that can link them side by side do. Where a
    // link can't be watched, the first status check waits for it anyway: finish them here.
    this.starting = beginGpu(gl);
    if (completionQuery(gl) === null) this.start();
  }

  /**
   * Whether the renderer can draw, taking in its startup programs once they have linked. Where
   * links can be watched (`KHR_parallel_shader_compile`) this never waits: the worker asks again
   * later and meanwhile handles what the page sends (canvases, display lists, bitmap uploads).
   * The backdrop meter isn't waited for: the first frames' readings are taken once it links.
   * Throws if a program failed to compile.
   */
  start(): boolean {
    if (this.gpu) return true;
    const starting = this.starting;
    if (!starting || this.gl.isContextLost()) return false;
    const query = completionQuery(this.gl);
    // In the order they were started, which is the order a serial driver links them in.
    for (const pending of [starting.item, starting.frost.down, starting.frost.blur, starting.glass])
      if (!linkDone(this.gl, pending, query)) return false;
    this.starting = null;
    this.gpu = finishGpu(this.gl, starting);
    return true;
  }

  /**
   * Link the next glass variant this scene may draw (see `warmOrder`) ahead of its first use, and
   * take in those that finished. Returns whether there is more to do: call again later. Where links
   * can't be watched each call links one variant, holding the worker until it is done.
   */
  warm(motion?: Iterable<PreparedMotion>): boolean {
    const glass = this.gpu?.glass;
    if (!glass || this.gl.isContextLost()) return false;
    if (glass.busy) return true;
    // Coast: a page that draws by itself has every link run side by side from the start.
    if (!motion && glass.parallel) while (glass.warmNext(DIRECT_WARM_ORDER));
    const linking = glass.settle();
    if (glass.rehearse() || linking) return true;
    if (!glass.warmNext(motion ? warmOrder(motion) : DIRECT_WARM_ORDER)) return false;
    return true;
  }

  /**
   * Coast: whether the first picture can be drawn without holding the page: what it is drawn with is linked and has
   * drawn once, on its own. Call again until it is. Everything waits for `mark` after that picture too.
   */
  prepared(): boolean {
    const glass = this.gpu?.glass;
    if (!glass?.parallel) return true;
    if (this.gl.isContextLost() || glass.busy) return false;
    glass.warmNext(DIRECT_FIRST);
    return !glass.settle() && !glass.rehearse(DIRECT_FIRST);
  }

  /** Coast: wait with everything that asks the card something until what is drawn now is done. */
  mark(): void { this.gpu?.glass.mark(); }

  /** Whether `start` has yet to take in its programs (false once started, or lost meanwhile). */
  get startPending(): boolean {
    return this.starting !== null && !this.gl.isContextLost();
  }

  /** Whether background links can be watched (see `warm`), so warming never holds the worker. */
  get linksInBackground(): boolean {
    return this.gpu?.glass.parallel ?? false;
  }

  attach(id: number, canvas: OffscreenCanvas | null, cast = false): void {
    const placeholder = placeholderOf(id, canvas, cast);
    if (cast) {
      const slot = this.slots.get(id);
      if (slot) slot.cast = { ...placeholder, lo: NaN, hi: NaN };
      return;
    }
    this.detach(id);
    this.slots.set(id, {
      ...placeholder,
      cast: null,
      signatureLo: NaN,
      signatureHi: NaN,
      stillLo: NaN,
      stillHi: NaN,
      drawnAt: -Infinity,
      seenFrame: NaN,
      seenAt: -Infinity,
      under: new Map(),
      labels: null,
      labelSignature: "",
      shown: null,
      calmLo: NaN,
      calmHi: NaN,
      right: EMPTY,
      stamp: 0,
      below: NOTHING_BELOW,
    });
  }

  detach(id: number): void {
    this.kept.delete(id);
    this.facts.delete(id);
    const slot = this.slots.get(id);
    if (!slot) return;
    deleteTarget(this.gl, slot.labels);
    this.slots.delete(id);
  }

  /**
   * The frame `update` describes, with every surface's material and shapes filled in from the
   * last ones posted for it. Fills `update` in place: it is the caller's own copy.
   */
  complete(update: FrameUpdate): FrameMessage {
    const surfaces = update.surfaces as readonly {
      readonly id: number;
      material?: Material;
      shapes?: readonly Shape[];
    }[];
    let missing = 0;
    for (const surface of surfaces) {
      const last = this.kept.get(surface.id);
      const material = surface.material ?? last?.material;
      const shapes = surface.shapes ?? last?.shapes;
      if (!material || !shapes) {
        missing += 1;
        continue;
      }
      if (last) {
        last.material = material;
        last.shapes = shapes;
      } else this.kept.set(surface.id, { material, shapes });
      surface.material = material;
      surface.shapes = shapes;
    }
    // A surface never posted whole has nothing to draw with.
    const whole = missing
      ? update.surfaces.filter((surface) => surface.material && surface.shapes)
      : update.surfaces;
    return { ...update, surfaces: whole as readonly SurfaceFrame[] };
  }

  display(patch: DisplayListPatch): void {
    this.list.apply(patch, this.atlas);
    // Packing the atlas again uploads every bitmap, so it's done at most once a second.
    const now = performance.now();
    if (now - this.compactedAt > 1000 && this.atlas.compact()) this.compactedAt = now;
    for (const id of this.atlas.dropped) {
      console.warn(`liquid-glass: bitmap ${id} does not fit the texture atlas and is not drawn`);
    }
    this.atlas.dropped.clear();
  }

  /** The context is gone: forget every GPU object (they are invalid) until it is restored. */
  lose(): void {
    // Every GL object of the lost context is gone with it, pending programs too.
    this.starting = null;
    this.gpu = null;
  }

  /** Recreate GPU state and upload everything again from what the worker kept. */
  restore(gl: GL): void {
    forgetState(gl);
    this.gl = gl;
    this.atlas.restore(gl);
    this.list.invalidate();
    this.page = { target: null, signature: "", valid: [], usedAt: 0, paintedAt: -Infinity };
    this.layers = [];
    this.line = null;
    this.sceneWidth = 0;
    this.sceneHeight = 0;
    for (const slot of this.slots.values()) {
      forget(slot);
      slot.labels = null;
      slot.labelSignature = "";
    }
    this.starting = beginGpu(gl);
    // Recovery is rare: finish at once rather than keep a restored context waiting for frames.
    const starting = this.starting;
    this.starting = null;
    this.gpu = finishGpu(gl, starting);
  }

  /** Whether backdrop readings are on their way back from the GPU (see `readings`). */
  get measuring(): boolean {
    return this.gpu?.meter.busy ?? false;
  }

  /** Milliseconds until the worker should next poll `readings()`, or -1 when idle. */
  nextReadingPollMs(pollMs: number): number {
    return this.gpu?.meter.nextPollMs(pollMs) ?? -1;
  }

  /** Coast: the whole picture has gone out, see `BackdropMeter.leave`. */
  left(): void {
    this.gpu?.meter.leave();
  }

  /** Backdrop readings whose readback has completed since the last call. Never waits. `starting`: see `BackdropMeter.collect`. */
  readings(starting = false): BackdropReading[] {
    const gpu = this.gpu;
    // Coast: an answer would wait for the first draw that is being made, and hold the page with it.
    if (!gpu || this.gl.isContextLost() || (gpu.meter.held = gpu.glass.busy)) return [];
    return gpu.meter.collect(starting);
  }

  /** Whether the GPU is far enough along with the last frame to draw another (see `Backlog`). */
  get ready(): boolean {
    return this.gpu?.backlog.ready(performance.now()) ?? true;
  }

  get lost(): boolean {
    return this.gpu === null || this.gl.isContextLost();
  }

  /** Draw a frame and show it, or leave that to the page (see `takePictures`). */
  render(frame: FrameMessage): Timings {
    if (this.gpu) this.gpu.meter.held = this.gpu.glass.busy;
    const timings = this.draw(frame);
    if (!this.onPage) timings.copy += this.present();
    return timings;
  }

  /** Show what the last frame drew, all of it at once. Returns ms spent. */
  private present(): number {
    if (!this.drawn.length) return 0;
    const started = performance.now();
    for (const { bitmap, copies } of this.drawn) {
      for (const copy of copies) this.copy(bitmap, copy);
      bitmap.close();
    }
    this.drawn.length = 0;
    return performance.now() - started;
  }

  /** What the last frame drew and has yet to be shown, for the page to do that. */
  takePictures(): Picture[] {
    return this.drawn.splice(0).map(({ bitmap, copies }) => ({
      bitmap,
      parts: copies.map(({ slot, ...part }) => ({
        ...part,
        surface: slot.surface,
        cast: slot.shadow,
      })),
    }));
  }

  /** Never show what the last frame drew. */
  private discard(): void {
    for (const { bitmap } of this.drawn) bitmap.close();
    this.drawn.length = 0;
  }

  private draw(frame: FrameMessage): Timings {
    this.discard();
    const timings: Timings = {
      underlay: 0,
      frost: 0,
      glass: 0,
      copy: 0,
      surfaces: 0,
      partial: 0,
      pixels: 0,
      held: 0,
    };
    const gpu = this.gpu;
    if (!gpu || this.gl.isContextLost()) return timings;
    const gl = this.gl;
    this.frameIndex += 1;
    gpu.frost.beginFrame();
    this.settle(performance.now(), true);

    const { width: seenWidth, height: seenHeight, dpr } = frame.viewport;
    if (seenWidth <= 0 || seenHeight <= 0) return timings;
    // Coast: the page is painted past the edges of the screen, as far as the strongest blur in sight
    // can reach, so what stands just outside is in it. Everything below counts from that corner.
    for (const surface of frame.surfaces) this.past = Math.max(this.past, Math.min(PAST_MOST, Math.ceil(this.factsFor(surface).material.frostReach / 16) * 16));
    const past = this.past;
    // Where there is no page any more, its last px repeats, as it does past the edge of the picture.
    const [pageLeft, pageTop, pageRight, pageBottom] = frame.viewport.page ?? [0, 0, seenWidth, seenHeight];
    this.sideways ||= pageLeft < 0 || pageRight > seenWidth + 1;
    const beside = this.sideways ? past : 0;
    const vw = seenWidth + 2 * beside;
    const vh = seenHeight + 2 * past;
    const seen: Box = [beside, past, beside + seenWidth, past + seenHeight];
    const shifted = <T extends SurfacePlace>(place: T): T => ({ ...place, screen: { ...place.screen, x: place.screen.x + beside, y: place.screen.y + past } });
    const surfaces = frame.surfaces.map(shifted);
    const page: Box = [Math.max(0, pageLeft + beside), Math.max(0, pageTop + past), Math.min(vw, pageRight + beside), Math.min(vh, pageBottom + past)];
    // The backdrop is at device resolution unless the viewport is larger than a texture can be.
    const scale = Math.min(dpr, this.maxTexture / vw, this.maxTexture / vh);
    const pw = Math.max(1, Math.round(vw * scale));
    const ph = Math.max(1, Math.round(vh * scale));
    if (pw !== this.sceneWidth || ph !== this.sceneHeight) this.resizeScene(pw, ph);
    const view: Box = [0, 0, vw, vh];
    const now = performance.now();
    let started = now;

    const viewport = { width: vw, height: vh };

    // Display list and per-frame tables. The display list rewrites its offsets every frame, so
    // they are kept in `lastOffsets`, which only changes when they do.
    const scrolled = this.list.scrollOffsets(frame.scroll, beside, past);
    if (!sameFloats(scrolled, this.lastOffsets)) {
      this.scrollVersion += 1;
      if (this.lastOffsets.length !== scrolled.length)
        this.lastOffsets = new Float32Array(scrolled.length);
      this.lastOffsets.set(scrolled);
    }
    const offsets = this.lastOffsets;
    this.list.assignAnchors(surfaces, offsets);
    this.list.assignAnchors(frame.offscreen.map(shifted), offsets);

    // 1. Plan. A surface that neither shows nor reads anything on screen is left out: it changes
    // nothing anyone sees, and nothing else depends on it. Its placeholder (and any the page
    // didn't send) forgets what it shows, so it is drawn whole once it is back on screen.
    const plans: Plan[] = [];
    const planned = this.planned;
    planned.clear();
    // Of the glass nobody sees that is behind, whose turn it is, and who comes after.
    let turn: { readonly plan: Plan; readonly slot: Slot } | null = null;
    let next = Infinity;
    for (const surface of surfaces) {
      const slot = this.slots.get(surface.id);
      if (!slot) continue;
      const facts = this.factsFor(surface);
      const plan = planSurface(surface, facts, this.list.ownerSpan(surface.id), view, seen, dpr);
      if (isEmpty(plan.shows) && isEmpty(plan.paint)) continue;
      planned.add(surface.id);
      // What was never drawn is drawn at once: it may show any moment.
      if (isHidden(plan) && !Number.isNaN(slot.signatureLo)) {
        if (slot.seenFrame === frame.sequence) continue;
        if (turn && turn.slot.seenAt <= slot.seenAt) next = Math.min(next, slot.seenAt);
        else {
          if (turn) next = Math.min(next, turn.slot.seenAt);
          turn = { plan, slot };
        }
        continue;
      }
      slot.seenFrame = frame.sequence;
      slot.seenAt = now;
      plans.push(plan);
    }
    if (turn) {
      if (turn.slot.seenAt + HIDDEN_MS <= now) {
        turn.slot.seenFrame = frame.sequence;
        turn.slot.seenAt = now;
        plans.push(turn.plan);
      } else next = turn.slot.seenAt;
    }
    const hiddenDue = next === Infinity ? 0 : Math.max(HIDDEN_ALONE_MS, next + HIDDEN_MS - now);
    for (const [id, slot] of this.slots) {
      if (planned.has(id)) continue;
      forget(slot);
      gpu.meter.cancelWaiting(id);
    }
    plans.sort((a, b) => a.surface.rank - b.surface.rank || a.surface.id - b.surface.id);
    const byId = this.byId;
    byId.clear();
    for (const surface of surfaces) byId.set(surface.id, surface);
    // Coast: what the page draws itself is only needed where glass above it, or what that glass sees, reads it.
    for (let index = plans.length - 1; index >= 0; index -= 1) {
      const { surface, ink } = plans[index]!;
      if (surface.unshown && !plans.some((above, at) => at > index && above.surface.rank > surface.rank && intersects(ink, above.paint) && !isBeside(surface, above.surface, byId))) plans.splice(index, 1);
    }
    for (const plan of plans) {
      const { material, shapes } = plan.facts;
      hash.begin();
      hashSurfaceWith(hash, plan.surface, shapes.lo, shapes.hi, material.lo, material.hi);
      hash.exact(this.list.ownerVersion(plan.surface.id));
      this.hashOwnerScroll(plan.surface.id);
      hash.finish();
      plan.selfLo = hash.lo;
      plan.selfHi = hash.hi;
    }
    // A surface only needs to sit a level above the lower-ranked surfaces it overlaps (it reads
    // where they are, or they read where it is). Surfaces that don't overlap share a level, so
    // the number of backdrop layers is how deep glass is stacked, not how many surfaces there
    // are: 32 cards gliding over a page are two or three levels, not 32.
    const groups: Plan[][] = [];
    plans.forEach((plan, index) => {
      let level = 0;
      for (let other = 0; other < index; other += 1) {
        const below = plans[other];
        if (!below || isHidden(below)) continue;
        if (below.surface.rank >= plan.surface.rank || below.level < level) continue;
        if (isBeside(below.surface, plan.surface, byId)) continue;
        if (intersects(below.ink, plan.paint)) level = below.level + 1;
        // Coast: where it only draws in what the lower one reads, and reads nothing of it, the same
        // level keeps it out of that one's backdrop just as well. Both are drawn into the next
        // backdrop in their order. Upstream gives it a level, and a backdrop, of its own: a plane
        // that only holds text cost one as large as the screen.
        else if (intersects(plan.ink, below.paint)) level = below.level;
      }
      plan.level = level;
      (groups[level] ??= []).push(plan);
    });
    // What each level's backdrop must hold: where its surfaces read, and what the levels above
    // need of it. Kept as separate boxes, so far apart glass repaints only what is behind it.
    const need: Region[] = groups.map(() => []);
    for (let level = groups.length - 1; level >= 0; level -= 1) {
      let region: Region = need[level + 1] ?? [];
      for (const plan of groups[level] ?? []) region = withBox(region, intersect(plan.paint, view));
      need[level] = region;
    }
    const levels: Level[] = [];
    for (let level = 0; level < groups.length; level += 1) {
      const below = levels[level - 1];
      if (!below) {
        const scrolledTo = this.list.pageScroll(offsets);
        hash.begin();
        hash.exact(this.list.pageVersion);
        hash.text(scrolledTo);
        hash.exact(pw);
        hash.exact(ph);
        for (const side of page) hash.exact(side);
        hash.finish();
        levels.push({
          key: "page",
          signature: `${this.list.pageVersion}:${scrolledTo}:${pw}x${ph}:${page.join()}`,
          lo: hash.lo,
          hi: hash.hi,
          layer: this.page,
        });
        continue;
      }
      const lower = (groups[level - 1] ?? []).filter((plan) => !isHidden(plan));
      const mine = need[level] ?? [];
      if (!lower.some((plan) => mine.some((box) => intersects(plan.ink, box)))) {
        levels.push(below);
        continue;
      }
      const layer = (this.layers[level] ??= {
        target: null,
        signature: "",
        valid: [],
        usedAt: 0,
        paintedAt: -Infinity,
      });
      layer.wantedAt = now;
      layer.wantedIn = this.frameIndex;
      // The layer depends on the lower surfaces that can draw where it holds pixels or is about
      // to (`need` and the margin composed around it), so glass moving elsewhere keeps it.
      hash.begin();
      hash.pair(below.lo, below.hi);
      for (const plan of lower)
        if (reaches(plan.ink, layer.valid, mine)) hash.pair(plan.selfLo, plan.selfHi);
      hash.finish();
      levels.push({
        key: `layer${level}`,
        signature: `${hash.lo}:${hash.hi}`,
        lo: hash.lo,
        hi: hash.hi,
        layer,
      });
    }
    // What each placeholder shows depends only on the page where it reads and on the lower
    // surfaces that overlap that region (with everything they depend on in turn): a lens gliding
    // at one end of the page must not redraw, and re-present, glass at the other end.
    // A lower surface enters as its own final hash, so this is one step per surface however deep
    // the glass is stacked. Everything enters by where it is from the surface, not on screen: glass
    // scrolling along with the page behind it keeps showing the same pixels, and is left alone.
    // Coast: a tall blur over a page that scrolls hangs over the edge of what is painted most of the way, and the
    // row that is repeated there is another with every step. That only shows near that edge, past the screen: what
    // is in sight stays right, and only what comes into sight is drawn. Upstream drew all of it every time.
    const cut = [pageLeft + beside < 0, pageTop + past < 0, pageRight + beside > vw, pageBottom + past > vh] as const;
    for (const plan of plans) {
      const screen = plan.surface.screen;
      const still = plan.surface.still ?? false;
      const stamp = this.list.pageStamp(plan.paint, offsets, still);
      hash.begin();
      const movers = this.list.pageMovers(plan.paint, view, offsets);
      hash.exact(movers.flat.length);
      for (const key of movers.flat) hash.exact(key);
      for (const index of movers.scrollers) {
        hash.exact(this.list.scrollerId(index));
        hash.exact(steps(((offsets[index * 4] ?? 0) - screen.x) * scale));
        hash.exact(steps(((offsets[index * 4 + 1] ?? 0) - screen.y) * scale));
      }
      // Where it falls between device px, which moves what the page's texture holds of it.
      hash.exact(steps(screen.x * scale) & (STEPS - 1));
      hash.exact(steps(screen.y * scale) & (STEPS - 1));
      const { lo: restLo, hi: restHi } = hash;
      // Past the viewport's edges the backdrop repeats its last px, so glass that reads across an
      // edge changes as it moves against it.
      const { reach } = plan;
      hash.exact(reach[0] < page[0] ? steps((page[0] - screen.x) * scale) : NaN);
      hash.exact(reach[1] < page[1] ? steps((page[1] - screen.y) * scale) : NaN);
      hash.exact(reach[2] > page[2] ? steps((page[2] - screen.x) * scale) : NaN);
      hash.exact(reach[3] > page[3] ? steps((page[3] - screen.y) * scale) : NaN);
      hash.exact(pw / vw);
      hash.exact(ph / vh);
      hash.exact(screen.width);
      hash.exact(screen.height);
      hash.finish();
      const pageLo = hash.lo;
      const pageHi = hash.hi;
      if (isPlainBlur(plan)) {
        hash.begin();
        hash.pair(restLo, restHi);
        if (!cut[0]) hash.exact(reach[0] < page[0] ? steps((page[0] - screen.x) * scale) : NaN);
        if (!cut[1]) hash.exact(reach[1] < page[1] ? steps((page[1] - screen.y) * scale) : NaN);
        if (!cut[2]) hash.exact(reach[2] > page[2] ? steps((page[2] - screen.x) * scale) : NaN);
        if (!cut[3]) hash.exact(reach[3] > page[3] ? steps((page[3] - screen.y) * scale) : NaN);
        hash.exact(pw / vw);
        hash.exact(ph / vh);
        hash.exact(screen.width);
        hash.exact(screen.height);
        hash.finish();
        plan.awayLo = hash.lo;
        plan.awayHi = hash.hi;
        const spread = plan.spread ?? 0;
        plan.away = [cut[0] ? spread : -Infinity, cut[1] ? spread : -Infinity, vw - (cut[2] ? spread : -Infinity), vh - (cut[3] ? spread : -Infinity)];
      }
      if (this.onPage && plan.sigma > 0) {
        hash.begin();
        hash.exact(stamp);
        hash.pair(pageLo, pageHi);
        this.hashOwn(plan);
        // Coast: only the glass under it may be a little behind. What stands on that glass may not:
        // a list scrolling on a panel is content, and the glass over it goes along with every step.
        for (const lower of plans) {
          if (lower === plan) break;
          if (!isUnder(lower, plan)) continue;
          hash.exact(this.list.ownerVersion(lower.surface.id));
          this.hashOwnerScroll(lower.surface.id);
          hash.exact(lower.surface.opacity);
          if (lower.set.shapes.length) continue;
          hash.exact(steps((lower.surface.screen.x - screen.x) * scale));
          hash.exact(steps((lower.surface.screen.y - screen.y) * scale));
        }
        hash.finish();
        plan.stillLo = hash.lo;
        plan.stillHi = hash.hi;
      }
      plan.pageLo = pageLo;
      plan.pageHi = pageHi;
      hash.begin();
      this.hashOwn(plan);
      hash.finish();
      plan.ownLo = hash.lo;
      plan.ownHi = hash.hi;
      plan.unders = plans.slice(0, plans.indexOf(plan)).filter((lower) => isUnder(lower, plan));
      hash.begin();
      hash.pair(pageLo, pageHi);
      hash.exact(stamp);
      this.hashThrough(plan, plan.unders, plan.paint, still, scale, offsets);
      hash.finish();
      plan.backdropLo = hash.lo;
      plan.backdropHi = hash.hi;
      hash.begin();
      hash.pair(plan.backdropLo, plan.backdropHi);
      this.hashOwn(plan);
      hash.finish();
      plan.lo = hash.lo;
      plan.hi = hash.hi;
    }
    for (const plan of plans) {
      if (!isPlainBlur(plan)) continue;
      hash.begin();
      hash.pair(plan.awayLo, plan.awayHi);
      const still = plan.surface.still ?? false;
      hash.flag(still);
      const { material, shapes } = plan.facts;
      hashLook(hash, plan.surface, shapes.lo, shapes.hi, material.lo, material.hi);
      hash.exact(dpr);
      hash.finish();
      plan.calmLo = hash.lo;
      plan.calmHi = hash.hi;
      plan.stamp = this.list.pageStamp(plan.paint, offsets, still);
      const below = new Map<number, { lo: number; hi: number; box: Box }>();
      for (const lower of plan.unders) {
        if (!intersects(plan.paint, lower.ink)) continue;
        hash.begin();
        hash.exact(lower.surface.rank);
        this.hashThrough(plan, [lower], plan.paint, still, scale, offsets);
        hash.finish();
        below.set(lower.surface.id, { lo: hash.lo, hi: hash.hi, box: onPlaceholder(plan, expand(lower.ink, (plan.spread ?? 0) + 1)) });
      }
      plan.below = below;
      const slot = this.slots.get(plan.surface.id);
      if (slot) slot.right = intersect(slot.right, rightPixels(plan, cut, view));
    }
    const waiting: { readonly plan: Plan; readonly slot: Slot }[] = [];
    const dirty = plans.filter((plan) => {
      const slot = this.slots.get(plan.surface.id);
      if (!slot) return false;
      // Coast: the page draws this one itself, see `unshown` in protocol.ts.
      if (plan.surface.unshown) return false;
      // Off screen but reading what is on it: it still shapes the plan, but has nothing to show.
      if (isEmpty(plan.footprint)) {
        forget(slot);
        return false;
      }
      if (slot.signatureLo === plan.lo && slot.signatureHi === plan.hi) return false;
      if (plan.surface.rides && !Number.isNaN(slot.signatureLo)) return false;
      if (
        !this.onPage ||
        isHidden(plan) ||
        plan.sigma <= 0 ||
        slot.stillLo !== plan.stillLo ||
        slot.stillHi !== plan.stillHi
      )
        return true;
      // Only glass under it changed.
      if (shiftUnder(plan, plans, slot.under) > HIDDEN_SHIFT) return true;
      waiting.push({ plan, slot });
      return false;
    });
    if (waiting.length) {
      waiting.sort((a, b) => a.slot.drawnAt - b.slot.drawnAt);
      const due = (slot: Slot) => slot.drawnAt + UNDER_GLASS_MS - now;
      if (due(waiting[0]!.slot) <= 0) dirty.push(waiting.shift()!.plan);
      if (waiting[0]) timings.held = Math.max(1, due(waiting[0].slot));
    }
    if (hiddenDue) timings.held = timings.held ? Math.min(timings.held, hiddenDue) : hiddenDue;
    // The device px of each dirty placeholder that differ from what it shows: often much less
    // than all of it (a lens moving in a still bar; glass moving with its shadow unchanged), and
    // sometimes nothing (only its opacity changed, which CSS applies). Only that is drawn, sent
    // through the GL canvas and copied, which is what presenting costs in Gecko and WebKit.
    const regions = this.regions;
    regions.clear();
    const drawn: Plan[] = [];
    for (const plan of dirty) {
      const slot = this.slots.get(plan.surface.id);
      if (!slot) continue;
      const region = isPlainBlur(plan) ? this.blurRegion(plan, slot, seen, cut, view, offsets) : this.changedRegion(plan, slot);
      if (isEmpty(region)) {
        slot.signatureLo = plan.lo;
        slot.signatureHi = plan.hi;
        continue;
      }
      drawn.push(plan);
      regions.set(plan, region);
    }
    const casts = this.castsDue(plans);
    timings.surfaces = drawn.length;
    if (frame.trace) timings.redrawn = drawn.map((plan) => plan.surface.id);
    // Coast: a measurement whose backdrop was painted over waits for a frame of its own, if no other comes by then.
    const again = gpu.meter.lostFor();
    const later = () => {
      const wait = gpu.meter.lostFor();
      if (wait) timings.held = timings.held ? Math.min(timings.held, wait) : wait;
    };
    // Nothing on screen changed: no GL work, no snapshot of the GL canvas, no placeholder commits.
    if (!drawn.length && !casts.length && !(again && gpu.meter.ready())) {
      later();
      this.sweep(gpu);
      return timings;
    }
    // Surfaces that keep what they show, but whose backdrop is still to be measured: it is about
    // to be painted over, so it is painted where they are now and measured with the rest.
    const unmeasured = plans.filter((plan) => {
      if (plan.surface.meterBackdrop === false || plan.surface.unshown) {
        gpu.meter.cancelWaiting(plan.surface.id);
        return false;
      }
      return !regions.has(plan) && gpu.meter.awaits(plan.surface.id);
    });
    // Coast: only once it is their turn. Upstream painted for them with every frame until then.
    if (unmeasured.length && !gpu.meter.ready()) {
      for (const plan of unmeasured) gpu.meter.lose(plan.surface.id);
      unmeasured.length = 0;
      later();
    }
    // What each level's backdrop must hold this frame, for the surfaces drawn and the lower ones
    // drawn into the backdrops above them. The rest of a backdrop is painted when it is needed.
    const wanted: Region[] = groups.map(() => []);
    // Frost is shared by surfaces that read the same backdrop at the same sigma close to one
    // another; surfaces far apart each get their own, so nothing between them is frosted.
    const frostNeed = this.frostNeed;
    frostNeed.clear();
    const noteFrost = (plan: Plan, level: Level, sigma: number) => {
      if (sigma <= 0 || !plan.set.shapes.length) return;
      const id = frostId(level, sigma, plan.gamma);
      const boxes = frostNeed.get(id);
      const read = plan.part?.read ?? plan.read;
      if (boxes) boxes.push(read);
      else frostNeed.set(id, [read]);
    };
    const active = this.active;
    active.clear();
    for (const plan of drawn) active.add(plan);
    for (const plan of unmeasured) active.add(plan);
    for (let index = groups.length - 1; index >= 0; index -= 1) {
      const above = wanted[index + 1] ?? [];
      let region: Region = above;
      for (const plan of groups[index] ?? []) {
        const composed = !isHidden(plan) && reaches(plan.ink, [], above);
        if (!composed && !active.has(plan)) continue;
        // Coast: a plain blur needs only what is behind the part that is drawn, and behind what the glass on it reads.
        if (isPlainBlur(plan) && !gpu.meter.awaits(plan.surface.id)) plan.part = partOf(plan, regions.get(plan), composed ? above : [], view);
        region = withBox(region, plan.part?.paint ?? plan.paint);
        const level = levels[index];
        if (!level) continue;
        noteFrost(plan, level, plan.sigma);
        const low = plan.facts.material.lowSigma;
        if (low !== plan.sigma) noteFrost(plan, level, low);
        const reflection = plan.facts.material.reflectionSigma;
        if (reflection !== plan.sigma && reflection !== low) noteFrost(plan, level, reflection);
      }
      wanted[index] = region;
    }
    // Let drivers compile the visible variants together, overlapping backdrop preparation.
    for (const plan of drawn) if (plan.set.shapes.length) gpu.glass.prepare(plan.set, false, (plan.facts.material.material.progressiveBlur ?? 0) > 0);
    gpu.painter.sync(this.list, this.atlas, this.list.clipVersion);
    gpu.painter.setFrame(offsets, this.scrollVersion, () =>
      this.ownerTable(surfaces, offsets),
    );
    const spots = drawn.length || casts.length ? this.place(drawn, regions, casts) : new Map<Plan | DueCast, [number, number]>();
    // Used only when the dirty surfaces don't all fit the GL canvas at once (then spots is empty).
    const overflow = new Packer(this.canvas.width, this.canvas.height);

    // 2-4, level by level.
    const frosts = this.frosts;
    frosts.clear();
    const frostFor = (plan: Plan, level: Level, sigma = plan.sigma): Frost | null => {
      if (sigma <= 0 || !plan.set.shapes.length) return null;
      // One frost per backdrop, sigma and gamma, made at once for every surface reading it.
      const id = frostId(level, sigma, plan.gamma);
      let frost = frosts.get(id);
      if (!frost) {
        const at = performance.now();
        const target = level.layer.target;
        if (!target) return null;
        frost = gpu.frost.ensure(
          level.key,
          { target, signature: level.signature, valid: level.layer.valid },
          sigma,
          plan.gamma,
          frostNeed.get(id) ?? [plan.read],
          viewport,
        );
        frosts.set(id, frost);
        timings.frost += performance.now() - at;
      }
      return frost;
    };
    const progressiveFor = (plan: Plan, level: Level): readonly Frost[] => {
      const needs = progressiveNeeds(plan);
      const target = level.layer.target;
      if (!needs.length || !target) return [];
      const at = performance.now();
      const source = { target, signature: level.signature, valid: level.layer.valid };
      const made = gpu.frost.ensureTogether(plan.surface.id, level.key, source, plan.gamma, needs, viewport);
      timings.frost += performance.now() - at;
      return made;
    };
    let copies: Copy[] = [];
    // Every backdrop and frost is made first, then every surface is drawn into the GL canvas in
    // one go, then what is behind them is measured. Each switch between render targets ends a
    // pass on the GPU, and a pass on a target costs loading and storing it, so drawing surface
    // by surface (frost, canvas, measure, frost, canvas, measure) paid for the canvas each time.
    const jobs = this.jobs;
    jobs.length = 0;
    this.textureOrder.clear();
    for (const due of casts) {
      const { cast, width, height } = due;
      due.spot = spots.get(due) ?? overflow.place(width, height);
      if (!due.spot) continue;
      const [x, y] = due.spot;
      const whole = { width, height, canvasWidth: width, canvasHeight: height };
      copies.push({ slot: cast, x, y, dx: 0, dy: 0, ...whole });
    }

    // Levels above the highest dirty surface are not needed this frame.
    let top = -1;
    for (const plan of active) top = Math.max(top, plan.level);
    for (let index = 0; index <= top; index += 1) {
      const level = levels[index];
      const group = groups[index];
      if (!level || !group) continue;
      started = performance.now();
      if (index === 0) this.ensurePage(gpu, level, wanted[0] ?? [], scale, view, page);
      else if (level.key !== levels[index - 1]?.key) {
        this.ensureLayer(
          gpu,
          level,
          levels[index - 1],
          groups[index - 1] ?? [],
          wanted[index] ?? [],
          scale,
          view,
          viewport,
          frostFor,
          progressiveFor,
        );
      }
      level.layer.usedAt = this.frameIndex;
      timings.underlay += performance.now() - started;

      for (const plan of group) {
        const region = regions.get(plan);
        const slot = this.slots.get(plan.surface.id);
        if (!region || !slot) continue;
        const target = level.layer.target;
        if (!target) continue;
        const width = region[2] - region[0];
        const height = region[3] - region[1];
        if (width !== plan.width || height !== plan.height) timings.partial += 1;
        timings.pixels += width * height;
        const frost = frostFor(plan, level);
        const lowFrost = frostFor(plan, level, plan.facts.material.lowSigma);
        started = performance.now();
        let spot = spots.get(plan) ?? overflow.place(width, height);
        if (!spot) {
          // More than the GL canvas holds: present what is drawn so far and start over at its top.
          this.drawJobs(gpu, jobs, casts.splice(0), viewport);
          jobs.length = 0;
          timings.copy += this.take(copies);
          copies = [];
          this.shows?.();
          overflow.reset();
          spot = overflow.place(width, height);
        }
        if (!spot) continue;
        const labels = this.labelsFor(gpu, plan, slot, scale);
        // The placeholder's origin in the GL canvas, so that `region` lands on `spot`.
        const origin = [spot[0] - region[0], spot[1] - region[1]] as const;
        const job: Job = {
          plan,
          x: origin[0],
          y: origin[1],
          region,
          backdrop: target,
          frost,
          lowFrost,
          progressive: progressiveFor(plan, level),
          reflectionFrost: frostFor(plan, level, plan.facts.material.reflectionSigma),
          labels,
          backdropKey: this.textureKey(target.texture),
          frostKey: frost ? this.textureKey(frost.texture) : -1,
        };
        slot.signatureLo = plan.lo;
        slot.signatureHi = plan.hi;
        slot.stillLo = plan.stillLo;
        slot.stillHi = plan.stillHi;
        slot.drawnAt = now;
        if (this.onPage && plan.sigma > 0) {
          slot.under.clear();
          for (const lower of plans)
            if (isUnder(lower, plan)) slot.under.set(lower.surface.id, shapesFrom(plan, lower));
        }
        jobs.push(job);
        copies.push({
          slot,
          x: spot[0],
          y: spot[1],
          width,
          height,
          dx: region[0],
          dy: region[1],
          canvasWidth: plan.width,
          canvasHeight: plan.height,
        });
        timings.glass += performance.now() - started;
      }
    }
    this.drawJobs(gpu, jobs, casts, viewport);
    for (const plan of unmeasured) {
      const target = levels[plan.level]?.layer.target;
      if (target) this.measure(gpu, plan, target, viewport);
    }
    active.clear();
    drawState(gl).unclip();
    timings.copy += this.take(copies);
    gpu.meter.flush();
    drawState(gl).unclip();
    gpu.backlog.add(performance.now());
    this.sweep(gpu);
    return timings;
  }

  /**
   * Drop every scene-specific surface, backdrop, display list and bitmap while keeping the WebGL2
   * context, compiled shaders and straight-alpha probe warm so the next scene starts instantly.
   */
  reset(): void {
    const gl = this.gl;
    this.discard();
    for (const slot of this.slots.values()) deleteTarget(gl, slot.labels);
    this.slots.clear();
    this.kept.clear();
    this.facts.clear();
    deleteTarget(gl, this.page.target);
    deleteTarget(gl, this.line?.row);
    deleteTarget(gl, this.line?.column);
    this.line = null;
    for (const layer of this.layers) deleteTarget(gl, layer?.target);
    this.page = { target: null, signature: "", valid: [], usedAt: 0, paintedAt: -Infinity };
    this.layers = [];
    this.sceneWidth = 0;
    this.sceneHeight = 0;
    this.scrollVersion = 0;
    this.lastOffsets = new Float32Array(0);
    this.frameIndex = 0;
    this.compactedAt = -Infinity;
    this.recentCount = 0;
    this.recentNext = 0;
    this.lastCopyMs = 0;
    this.list.reset();
    this.atlas.reset();
    forgetState(gl);
    if (this.gpu) {
      this.gpu.painter.reset();
      this.gpu.frost.reset();
      this.gpu.meter.reset();
      this.gpu.backlog.clear();
    }
  }

  dispose(): void {
    const gl = this.gl;
    this.discard();
    if (this.gpu) {
      this.gpu.painter.dispose();
      this.gpu.frost.dispose();
      this.gpu.glass.dispose();
      this.gpu.meter.dispose();
      this.gpu.backlog.clear();
    }
    if (this.starting) {
      const { item, frost, glass, measure } = this.starting;
      for (const pending of [item, frost.down, frost.blur, glass, measure])
        abortProgram(gl, pending);
      this.starting = null;
    }
    deleteTarget(gl, this.page.target);
    deleteTarget(gl, this.line?.row);
    deleteTarget(gl, this.line?.column);
    this.line = null;
    for (const layer of this.layers) deleteTarget(gl, layer?.target);
    for (const slot of this.slots.values()) deleteTarget(gl, slot.labels);
    this.atlas.dispose();
    this.slots.clear();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private resizeScene(width: number, height: number): void {
    this.forgetMeasurements(this.gpu);
    deleteTarget(this.gl, this.page.target);
    deleteTarget(this.gl, this.line?.row);
    deleteTarget(this.gl, this.line?.column);
    this.line = null;
    for (const layer of this.layers) deleteTarget(this.gl, layer?.target);
    this.page = { target: null, signature: "", valid: [], usedAt: 0, paintedAt: -Infinity };
    this.layers = [];
    this.sceneWidth = width;
    this.sceneHeight = height;
  }

  /** `surface`'s facts, made again for what is a new object since its last frame. */
  private factsFor(surface: SurfaceFrame): Facts {
    const known = this.facts.get(surface.id);
    if (
      known &&
      known.material.material === surface.material &&
      known.shapes.shapes === surface.shapes
    )
      return known;
    const material =
      known && known.material.material === surface.material
        ? known.material
        : materialFacts(surface.material);
    const shapes =
      known && known.shapes.shapes === surface.shapes ? known.shapes : shapeFacts(surface);
    const reachKept =
      known !== undefined &&
      known.shapes === shapes &&
      known.material.shadowReach === material.shadowReach;
    const facts: Facts = {
      material,
      shapes,
      draw: reachKept ? known.draw : localDrawBounds(shapes.set, material.shadowReach),
      boxes: reachKept ? known.boxes : changeBoxes(shapes.set, material.shadowReach),
    };
    this.facts.set(surface.id, facts);
    return facts;
  }

  /** The order `texture` was first drawn from this frame. */
  private textureKey(texture: WebGLTexture): number {
    let key = this.textureOrder.get(texture);
    if (key === undefined) {
      key = this.textureOrder.size;
      this.textureOrder.set(texture, key);
    }
    return key;
  }

  /** Per owner slot: where its surface is now and how far its base scroller has moved. */
  private ownerTable(surfaces: readonly SurfaceFrame[], offsets: Float32Array): Float32Array {
    const slots = this.list.ownerSlots();
    const needed = Math.max(1, slots.size) * 8;
    if (this.ownerBuf.length !== needed) this.ownerBuf = new Float32Array(needed);
    else this.ownerBuf.fill(0);
    const table = this.ownerBuf;
    const byId = this.ownerById;
    byId.clear();
    for (const surface of surfaces) byId.set(surface.id, surface);
    for (const [owner, slot] of slots) {
      if (owner === 0) continue;
      const surface = byId.get(owner);
      const base = this.list.ownerBaseScroller(owner);
      const o = slot * 8;
      if (surface) {
        const [sx, sy] = surfaceScale(surface);
        table[o] = surface.screen.x;
        table[o + 1] = surface.screen.y;
        table[o + 2] = sx;
        table[o + 3] = sy;
      } else {
        table[o + 2] = 1;
        table[o + 3] = 1;
      }
      table[o + 4] = offsets[base * 4] ?? 0;
      table[o + 5] = offsets[base * 4 + 1] ?? 0;
    }
    byId.clear();
    return table;
  }

  /**
   * Coast: what `top` sees inside `box` of the glass in `unders`, and through it. A wide blur shows only what is
   * near, so glass over its other end is left alone when something changes here. Upstream takes any change under
   * the lower one for a change of all of it.
   */
  private hashThrough(top: Plan, unders: readonly Plan[], box: Box, still: boolean, scale: number, offsets: Float32Array): void {
    const { screen } = top.surface;
    for (const lower of unders) {
      if (!intersects(box, lower.ink)) continue;
      hash.pair(lower.ownLo, lower.ownHi);
      hash.exact(steps((lower.surface.screen.x - screen.x) * scale));
      hash.exact(steps((lower.surface.screen.y - screen.y) * scale));
      // Beside its shapes there is only what they cast, which no backdrop changes.
      const seen = intersect(box, shapesOnScreen(lower));
      if (isEmpty(seen)) continue;
      const behind = lower.spread === undefined ? lower.paint : intersect(expand(seen, lower.spread), lower.paint);
      // What the lower one shows of a film is no change to this one either.
      const calm = still || (lower.surface.still ?? false);
      hash.exact(this.list.pageStamp(behind, offsets, calm));
      if (still) continue;
      // Where a plain blur is clear of the edges, what is repeated past them does not show.
      if (contains(lower.away, seen)) hash.pair(lower.awayLo, lower.awayHi);
      else hash.pair(lower.pageLo, lower.pageHi);
      this.hashThrough(top, lower.unders, behind, calm, scale, offsets);
    }
  }

  /**
   * The device px of a dirty placeholder whose pixels differ from what it shows (see `Shown`),
   * and remember what it will show. Everything when its size, shadow or labels changed. Else:
   * the shapes, if the backdrop or the material's tone changed (inside the shapes; outside them,
   * shadows, rings and outlines depend only on the shapes and the shadow), and around each shape
   * that changed, before and after, as far as its change reaches.
   */
  private changedRegion(plan: Plan, slot: Slot): Box {
    const surface = plan.surface;
    const set = plan.set;
    const { material, boxes } = plan.facts;
    const shapes = plan.facts.shapes.hashes;
    const full: Box = [0, 0, plan.width, plan.height];
    const count = set.shapes.length;
    // Coast: a surface without a body draws nothing, so it needs no pixels, however large it is.
    if (count === 0 && !slot.shown) return EMPTY;
    hash.begin();
    hash.exact(plan.width);
    hash.exact(plan.height);
    hash.exact(plan.dpr);
    hash.exact(surface.bleed.length);
    for (const side of surface.bleed) hash.exact(side);
    hash.exact(surface.size.width);
    hash.exact(surface.size.height);
    // Outside the shapes only the shadow, the outline and lens rings show, and of the material
    // they use only its kind, appearance and shadow; the rest (frost, tone, dim, which adapting
    // changes) shows inside the shapes, like the backdrop.
    // With the shadow on a canvas of its own, only the ring of a lens has any of it out there.
    if (surface.cast && set.lensEnd === set.bodyEnd) {
      hash.text(plan.surface.material.kind);
      hash.text(plan.surface.material.appearance);
    } else hash.pair(material.wholeLo, material.wholeHi);
    hash.flag(surface.cast !== undefined);
    hash.flag(surface.labelsInGlass);
    if (surface.labelsInGlass) {
      hash.exact(this.list.ownerVersion(surface.id));
      this.hashOwnerScroll(surface.id);
    }
    hash.exact(set.bodyEnd);
    hash.exact(set.lensEnd);
    hash.exact(count);
    hash.finish();
    const wholeLo = hash.lo;
    const wholeHi = hash.hi;
    hash.begin();
    hash.pair(plan.backdropLo, plan.backdropHi);
    hash.pair(material.lo, material.hi);
    hash.finish();
    const insideLo = hash.lo;
    const insideHi = hash.hi;
    const before = slot.shown;
    slot.shown = { wholeLo, wholeHi, insideLo, insideHi, shapes, boxes };
    if (!before || before.wholeLo !== wholeLo || before.wholeHi !== wholeHi) return full;
    // Refraction, frost, tone and the one-pixel outline: inside the shapes, a few px past them.
    let local: Box =
      before.insideLo !== insideLo || before.insideHi !== insideHi
        ? plan.facts.shapes.inside
        : EMPTY;
    // Unchanged arrays hold unchanged shapes: there is nothing to compare.
    if (before.shapes !== shapes || before.boxes !== boxes) {
      for (let index = 0; index < count; index += 1) {
        if (
          shapes[index * 2] === before.shapes[index * 2] &&
          shapes[index * 2 + 1] === before.shapes[index * 2 + 1]
        )
          continue;
        local = union(local, union(boxes[index] ?? EMPTY, before.boxes[index] ?? EMPTY));
      }
    }
    if (isEmpty(local)) return EMPTY;
    // A lens shows what is under it magnified and shifted: a change anywhere under it changes
    // all of it (and a lens it grows into, in turn).
    for (let grown = true; grown;) {
      grown = false;
      for (let index = set.bodyEnd; index < set.lensEnd; index += 1) {
        const lens = boxes[index];
        if (!lens || contains(local, lens) || !intersects(local, lens)) continue;
        local = union(local, lens);
        grown = true;
      }
    }
    const [top, , , left] = surface.bleed;
    const region = placeholderPixels(
      plan,
      expand([local[0] + left, local[1] + top, local[2] + left, local[3] + top],
        Math.max(...plan.sampleStep)),
    );
    // Splitting a placeholder that changed nearly everywhere saves nothing.
    return boxArea(region) > 0.7 * boxArea(full) ? full : region;
  }

  /**
   * Coast: the device px of a plain blur to draw now: what changed of it where it shows or soon may, and what came
   * into sight. Drawn whole the first time, so there is something wherever the browser scrolls ahead of a frame.
   */
  private blurRegion(plan: Plan, slot: Slot, seen: Box, cut: Cut, view: Box, offsets: Float32Array): Box {
    const right = rightPixels(plan, cut, view);
    const sight = union(sightPixels(plan, seen, 0), right);
    const near = sightPixels(plan, seen, AHEAD);
    const missing = coming(slot.right, sight, near);
    const { stamp, below, shown: before } = slot;
    slot.right = right;
    slot.stamp = plan.stamp;
    slot.below = plan.below;
    if (before && slot.calmLo === plan.calmLo && slot.calmHi === plan.calmHi) {
      let changed: Box | null = EMPTY;
      if (stamp !== plan.stamp) {
        changed = this.list.pageDamage(plan.paint, offsets, plan.surface.still ?? false, stamp);
        if (changed) changed = onPlaceholder(plan, expand(changed, plan.spread ?? 0));
      }
      if (changed) {
        for (const [id, now] of plan.below) {
          const was = below.get(id);
          if (was?.lo === now.lo && was.hi === now.hi) continue;
          changed = union(union(changed, now.box), was?.box ?? EMPTY);
        }
        for (const [id, was] of below) if (!plan.below.has(id)) changed = union(changed, was.box);
        // It no longer shows any one backdrop, so the next change of the blur itself is to all of it.
        slot.shown = { ...before, insideLo: NaN, insideHi: NaN };
        return union(toPixels(intersect(changed, near), 1, plan.width, plan.height), missing);
      }
    }
    slot.calmLo = plan.calmLo;
    slot.calmHi = plan.calmHi;
    const changed = this.changedRegion(plan, slot);
    const now = slot.shown;
    if (!before || !now || before.wholeLo !== now.wholeLo || before.wholeHi !== now.wholeHi) return changed;
    return union(intersect(changed, near), missing);
  }

  /** How far past what glass reads to paint `layer`: not at all while it changes every frame. */
  private marginFor(layer: Layer, current: boolean): number {
    if (current) return MARGIN;
    const changing = this.frameIndex - layer.paintedAt <= 2;
    layer.paintedAt = this.frameIndex;
    return changing ? 0 : MARGIN;
  }

  /** Paint the page into `level`'s layer where `need` asks. */
  private ensurePage(gpu: Gpu, level: Level, need: Region, scale: number, view: Box, page: Box): void {
    const layer = level.layer;
    const current = layer.signature === level.signature && layer.target !== null;
    const missing = current ? need.filter((box) => !covers(layer.valid, box)) : need;
    if (!missing.length) return;
    const margin = this.marginFor(layer, current);
    const gl = this.gl;
    layer.target ??= createTarget(gl, this.sceneWidth, this.sceneHeight);
    const painted: Box[] = [];
    const [r, g, b, a] = this.list.backdrop;
    for (const box of missing) {
      const pixels = toPixels(
        intersect(expand(box, margin), view),
        scale,
        this.sceneWidth,
        this.sceneHeight,
      );
      if (isEmpty(pixels)) continue;
      const state = drawState(gl);
      state.framebuffer(layer.target.framebuffer);
      state.viewport(0, 0, this.sceneWidth, this.sceneHeight);
      state.scissor(pixels[0], pixels[1], pixels[2] - pixels[0], pixels[3] - pixels[1]);
      state.clear(r * a, g * a, b * a, a);
      gpu.painter.paint(
        0,
        layer.target,
        { space: 0, localOrigin: [0, 0], scale, region: pixels },
        this.atlas,
      );
      this.repeatPast(layer.target, pixels, toPixels(page, scale, this.sceneWidth, this.sceneHeight));
      painted.push(pixelsToCss(pixels, scale));
    }
    // Only what was painted: frost and the levels above read no pixel outside it.
    layer.valid = withPainted(current ? layer.valid : [], painted);
    layer.signature = level.signature;
  }

  /** Coast: past the end of the page, its last row or column goes on, in the `box` just painted. */
  private repeatPast(target: Target, box: Box, page: Box): void {
    const gl = this.gl;
    const [x0, y0, x1, y1] = box;
    const strips: [from: Box, to: Box][] = [];
    if (y0 < page[1] && y1 > page[1]) strips.push([[x0, page[1], x1, page[1] + 1], [x0, y0, x1, page[1]]]);
    if (y1 > page[3] && y0 < page[3]) strips.push([[x0, page[3] - 1, x1, page[3]], [x0, page[3], x1, y1]]);
    // The corners go along with the sides.
    if (x0 < page[0] && x1 > page[0]) strips.push([[page[0], y0, page[0] + 1, y1], [x0, y0, page[0], y1]]);
    if (x1 > page[2] && x0 < page[2]) strips.push([[page[2] - 1, y0, page[2], y1], [page[2], y0, x1, y1]]);
    if (!strips.length) return;
    // One row of a texture cannot be copied to another part of the same one.
    const line = (this.line ??= { row: createTarget(gl, this.sceneWidth, 1), column: createTarget(gl, 1, this.sceneHeight) });
    const state = drawState(gl);
    const copy = (from: Target, source: Box, to: Target, place: Box) => {
      state.unclip();
      state.framebuffer(to.framebuffer);
      state.readFrom(from.framebuffer);
      gl.blitFramebuffer(...source, ...place, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    };
    for (const [from, to] of strips) {
      const flat = from[3] - from[1] === 1, kept = flat ? line.row : line.column;
      const there: Box = flat ? [from[0], 0, from[2], 1] : [0, from[1], 1, from[3]];
      copy(target, from, kept, there);
      copy(kept, there, target, to);
    }
  }

  private ensureLayer(
    gpu: Gpu,
    level: Level,
    below: Level | undefined,
    lower: readonly Plan[],
    need: Region,
    scale: number,
    view: Box,
    viewport: { readonly width: number; readonly height: number },
    frostFor: (plan: Plan, level: Level, sigma?: number) => Frost | null,
    progressiveFor: (plan: Plan, level: Level) => readonly Frost[],
  ): void {
    const layer = level.layer;
    const source = below?.layer.target;
    if (!below || !source) return;
    const current = layer.signature === level.signature && layer.target !== null;
    const missing = current ? need.filter((box) => !covers(layer.valid, box)) : need;
    if (!missing.length) return;
    const margin = this.marginFor(layer, current);
    const gl = this.gl;
    const target = (layer.target ??= createTarget(gl, this.sceneWidth, this.sceneHeight));
    const composed: Box[] = [];
    const regions: { region: Box; pixels: Box }[] = [];
    for (const box of missing) {
      const region = intersect(
        intersect(expand(box, margin), holding(below.layer.valid, box)),
        view,
      );
      const pixels = toPixels(region, scale, this.sceneWidth, this.sceneHeight);
      if (!isEmpty(pixels)) regions.push({ region, pixels });
    }
    // Frost and labels are made before the layer is touched, so drawing into it is one pass, and
    // only for the surfaces drawn into it.
    const prepared: { plan: Plan; labels: Job["labels"]; frost: Frost | null; lowFrost: Frost | null; progressive?: readonly (Frost | null)[]; reflectionFrost: Frost | null }[] = [];
    for (const plan of lower) {
      if (isHidden(plan)) continue;
      if (!regions.some(({ region }) => intersects(plan.ink, region))) continue;
      const slot = this.slots.get(plan.surface.id);
      prepared.push({
        plan,
        labels: slot ? this.labelsFor(gpu, plan, slot, scale) : null,
        frost: frostFor(plan, below),
        lowFrost: frostFor(plan, below, plan.facts.material.lowSigma),
        progressive: progressiveFor(plan, below),
        reflectionFrost: frostFor(plan, below, plan.facts.material.reflectionSigma),
      });
    }
    for (const { region, pixels } of regions) {
      const state = drawState(gl);
      state.unclip();
      state.framebuffer(target.framebuffer);
      state.readFrom(source.framebuffer);
      gl.blitFramebuffer(
        pixels[0],
        pixels[1],
        pixels[2],
        pixels[3],
        pixels[0],
        pixels[1],
        pixels[2],
        pixels[3],
        gl.COLOR_BUFFER_BIT,
        gl.NEAREST,
      );
      // When surfaces on this level do not overlap each other (the normal case for distinct
      // ranks), draw all glass in one batch, then paint all their items in one batch: no GL
      // program/framebuffer ping-pong between surfaces.
      let disjoint = true;
      for (let a = 0; a < prepared.length && disjoint; a += 1) {
        const fa = prepared[a]!.plan.ink;
        if (!intersects(fa, region)) continue;
        for (let b = a + 1; b < prepared.length; b += 1) {
          const fb = prepared[b]!.plan.ink;
          if (intersects(fb, region) && intersects(fa, fb)) {
            disjoint = false;
            break;
          }
        }
      }
      if (disjoint) {
        const owners: number[] = [];
        for (const { plan, labels, frost, lowFrost, reflectionFrost, progressive } of prepared) {
          if (!intersects(plan.ink, region)) continue;
          const surface = plan.surface;
          const [kx, ky] = plan.scale;
          gpu.glass.draw({
            surface,
            set: plan.set,
            framebuffer: target.framebuffer,
            targetWidth: this.sceneWidth,
            targetHeight: this.sceneHeight,
            scissor: toPixels(
              intersect(plan.ink, region),
              scale,
              this.sceneWidth,
              this.sceneHeight,
            ),
            fragToLocal: [
              1 / (scale * kx),
              1 / (scale * ky),
              -surface.screen.x / kx,
              -surface.screen.y / ky,
            ],
            pixel: 1 / (scale * Math.min(kx, ky)),
            backdrop: source.texture,
            viewport,
            frost,
            lowFrost,
            progressive,
            reflectionFrost,
            labels,
            blend: true,
            opacity: surface.opacity,
          });
          if (!(surface.labelsInGlass && labels) && gpu.painter.hasItems(surface.id))
            owners.push(surface.id);
        }
        if (owners.length) {
          gpu.painter.paintMany(
            owners,
            target,
            { space: 0, localOrigin: [0, 0], scale, region: pixels },
            this.atlas,
          );
        }
      } else {
        for (const { plan, labels, frost, lowFrost, reflectionFrost, progressive } of prepared) {
          if (!intersects(plan.ink, region)) continue;
          const surface = plan.surface;
          const [kx, ky] = plan.scale;
          gpu.glass.draw({
            surface,
            set: plan.set,
            framebuffer: target.framebuffer,
            targetWidth: this.sceneWidth,
            targetHeight: this.sceneHeight,
            scissor: toPixels(
              intersect(plan.ink, region),
              scale,
              this.sceneWidth,
              this.sceneHeight,
            ),
            fragToLocal: [
              1 / (scale * kx),
              1 / (scale * ky),
              -surface.screen.x / kx,
              -surface.screen.y / ky,
            ],
            pixel: 1 / (scale * Math.min(kx, ky)),
            backdrop: source.texture,
            viewport,
            frost,
            lowFrost,
            progressive,
            reflectionFrost,
            labels,
            blend: true,
            opacity: surface.opacity,
          });
          // Items on the surface (its DOM content) sit over its glass, unless the glass drew them.
          if (!(surface.labelsInGlass && labels) && gpu.painter.hasItems(surface.id)) {
            gpu.painter.paint(
              surface.id,
              target,
              { space: 0, localOrigin: [0, 0], scale, region: pixels },
              this.atlas,
            );
          }
        }
      }
      composed.push(pixelsToCss(pixels, scale));
    }
    layer.valid = withPainted(current ? layer.valid : [], composed);
    layer.signature = level.signature;
  }

  /** A surface's own items in its canvas space, for glass that draws its labels. */
  private labelsFor(
    gpu: Gpu,
    plan: Plan,
    slot: Slot,
    scale: number,
  ): { texture: WebGLTexture; map: readonly [number, number, number, number] } | null {
    const surface = plan.surface;
    // Coast: without a body there is no glass to draw them, and the glass above still has to see them.
    if (!surface.labelsInGlass || !plan.set.shapes.length || !gpu.painter.hasItems(surface.id)) return null;
    const gl = this.gl;
    // Retain the higher-resolution glyphs through magnification. This texture
    // stays cached while the lens moves, and needs no room for glass shadows.
    // Coast: also at 2x, where a bar that grows under the pointer stretches its words by 4%.
    const magnified =
      plan.set.shapes[0]?.selectionColor &&
      plan.dpr <= 2 &&
      Math.max(plan.width, plan.height) * 2 <= this.maxTexture;
    const dpr = plan.dpr * (magnified ? 2 : 1);
    const top = magnified ? 1 : surface.bleed[0];
    const left = magnified ? 1 : surface.bleed[3];
    const width = magnified ? Math.ceil((surface.size.width + 2) * dpr) : plan.width;
    const height = magnified ? Math.ceil((surface.size.height + 2) * dpr) : plan.height;
    if (!slot.labels || slot.labels.width !== width || slot.labels.height !== height) {
      deleteTarget(gl, slot.labels);
      slot.labels = createTarget(gl, width, height);
      slot.labelSignature = "";
    }
    hash.begin();
    this.hashOwnerScroll(surface.id);
    hash.finish();
    const signature = `${this.list.ownerVersion(surface.id)}:${hash.lo}:${hash.hi}:${surface.bleed.join(",")}:${dpr}:${scale}`;
    if (slot.labelSignature !== signature) {
      const state = drawState(gl);
      state.framebuffer(slot.labels.framebuffer);
      state.unclip();
      state.clear(0, 0, 0, 0);
      gpu.painter.paint(
        surface.id,
        slot.labels,
        { space: 1, localOrigin: [left, top], scale: dpr, region: [0, 0, width, height] },
        this.atlas,
      );
      slot.labelSignature = signature;
    }
    return {
      texture: slot.labels.texture,
      map: [dpr / width, dpr / height, (left * dpr) / width, (top * dpr) / height],
    };
  }

  /**
   * Draw the collected surfaces into the GL canvas, then measure what is behind them. The canvas
   * is cleared whole and once: it holds nothing worth keeping (its last frame was handed over),
   * and a whole clear starts the pass without loading the canvas first.
   */
  private drawJobs(
    gpu: Gpu,
    jobs: readonly Job[],
    casts: readonly DueCast[],
    viewport: { readonly width: number; readonly height: number },
  ): void {
    if (!jobs.length && !casts.length) return;
    const gl = this.gl;
    const state = drawState(gl);
    state.framebuffer(null);
    state.viewport(0, 0, this.canvas.width, this.canvas.height);
    state.unclip();
    state.clear(0, 0, 0, 0);
    // Each job replaces its own rectangle of the canvas, so the order they are drawn in doesn't
    // show: drawn by program, backdrop, frost and material, one draw leaves most of the state
    // the next needs. They are measured in the order they came, which decides who waits when
    // more surfaces than the meter holds are measured in one frame.
    const sorted = this.sortedJobs;
    sorted.length = 0;
    for (const job of jobs) sorted.push(job);
    sorted.sort(byDrawState);
    for (const job of sorted) this.drawPlaceholder(gpu, job, viewport);
    sorted.length = 0;
    for (const due of casts) this.drawCast(gpu, due, viewport);
    for (const { plan, backdrop } of jobs) this.measure(gpu, plan, backdrop, viewport);
  }

  private measure(
    gpu: Gpu,
    plan: Plan,
    backdrop: Target,
    viewport: { readonly width: number; readonly height: number },
  ): void {
    if (plan.surface.meterBackdrop === false) return;
    const body = bodyScreenBox(plan);
    if (!isEmpty(body)) gpu.meter.measure(plan.surface.id, backdrop.texture, body, viewport);
  }

  /** The backdrops go away: surfaces still to be measured on them are drawn, and measured, again. */
  private forgetMeasurements(gpu: Gpu | null): void {
    if (!gpu) return;
    for (const id of gpu.meter.forget()) {
      const slot = this.slots.get(id);
      if (slot) forget(slot);
    }
  }

  /** What a placeholder shows of the surface itself, wherever on screen that is. */
  private hashOwn({ surface, facts, dpr }: Plan): void {
    const { material, shapes } = facts;
    hashLook(hash, surface, shapes.lo, shapes.hi, material.lo, material.hi);
    // A stopped meter must get one fresh frame when it is enabled again.
    if (surface.meterBackdrop === false) hash.flag(false);
    hash.exact(this.list.ownerVersion(surface.id));
    this.hashOwnerScroll(surface.id);
    hash.exact(dpr);
  }

  /** How far the scrollers of `owner`'s items have moved from the one the surface moves with. */
  private hashOwnerScroll(owner: number): void {
    const inner = this.list.ownerScrollers(owner);
    if (!inner.length) return;
    const offsets = this.lastOffsets;
    const base = this.list.ownerBaseScroller(owner);
    for (const index of inner) {
      hash.exact(this.list.scrollerId(index));
      // As the item shader subtracts them, in single precision.
      hash.exact(Math.fround((offsets[index * 4] ?? 0) - (offsets[base * 4] ?? 0)));
      hash.exact(Math.fround((offsets[index * 4 + 1] ?? 0) - (offsets[base * 4 + 1] ?? 0)));
    }
  }

  /**
   * Draw the job's `region` (device px of the placeholder) of a surface's glass into the GL
   * canvas, with the placeholder's origin at the job's (x, y) there (outside the canvas when
   * only a part is drawn).
   */
  private drawPlaceholder(
    gpu: Gpu,
    { plan, x, y, region, backdrop, frost, lowFrost, reflectionFrost, progressive, labels }: Job,
    viewport: { readonly width: number; readonly height: number },
  ): void {
    const surface = plan.surface;
    const [stepX, stepY] = plan.sampleStep;
    const [top, right, bottom, left] = surface.bleed;
    const canvasHeight = this.canvas.height;
    // The canvas's framebuffer is bottom-up: canvas row y is GL row (height - 1 - y).
    // The DOM already applies opacity. A first frame in a fade-in can have opacity
    // zero and still needs real pixels before the page hands off its labels.
    if (plan.set.shapes.length === 0) return;
    // Only the shapes and what they cast need the shader; the rest stays clear.
    const drawn = intersect(plan.facts.draw, [
      -left,
      -top,
      surface.size.width + right,
      surface.size.height + bottom,
    ]);
    const local = intersect(
      placeholderPixels(plan, [drawn[0] + left, drawn[1] + top, drawn[2] + left, drawn[3] + top]),
      region,
    );
    if (isEmpty(local)) return;
    gpu.glass.draw({
      surface,
      set: plan.set,
      framebuffer: null,
      targetWidth: this.canvas.width,
      targetHeight: canvasHeight,
      scissor: [
        x + local[0],
        canvasHeight - y - local[3],
        x + local[2],
        canvasHeight - y - local[1],
      ],
      // CSS stretches the full rounded backing store back to the surface dimensions.
      // Using nominal DPR here drifts as thin moving details cross fractional pixels.
      fragToLocal: [stepX, -stepY, -x * stepX - left, (canvasHeight - y) * stepY - top],
      pixel: Math.max(stepX, stepY),
      backdrop: backdrop.texture,
      viewport,
      frost,
      lowFrost,
      progressive,
      reflectionFrost,
      labels,
      blend: false,
      opacity: 1,
      cast: surface.cast !== undefined,
    });
  }

  /**
   * The shadows that have a canvas of their own (see `SurfaceFrame.cast`) and look different from
   * what is on it, which is only while the glass itself moves or changes shape. CSS scales the
   * picture up to the canvas's box: a pixel is a quarter of the shadow's sigma, too small to tell
   * from the shadow itself (a tenth of a step of the 8 bits a pixel holds).
   */
  private castsDue(plans: readonly Plan[]): DueCast[] {
    const due: DueCast[] = [];
    for (const plan of plans) {
      const { cast: bleed, size, material } = plan.surface;
      const cast = this.slots.get(plan.surface.id)?.cast;
      if (!cast || !bleed) continue;
      const { shadow } = material;
      const { bodyEnd } = plan.set;
      hash.begin();
      hash.numbers(bleed);
      hash.exact(size.width);
      hash.exact(size.height);
      hash.exact(plan.dpr);
      hash.exact(bodyEnd);
      for (let i = 0; i < bodyEnd * 2; i += 1) hash.exact(plan.facts.shapes.hashes[i]!);
      hash.flag(shadow !== null);
      if (shadow) {
        hash.exact(shadow.x);
        hash.exact(shadow.y);
        hash.exact(shadow.blur);
        hash.exact(shadow.spread);
        hash.exact(shadow.color[3]);
      }
      hash.finish();
      if (cast.lo === hash.lo && cast.hi === hash.hi) continue;
      cast.lo = hash.lo;
      cast.hi = hash.hi;
      const px = Math.max(1 / plan.dpr, (shadow?.blur ?? 0) / 2 / 4);
      const [top, right, bottom, left] = bleed;
      const width = Math.max(1, Math.ceil((size.width + left + right) / px));
      const height = Math.max(1, Math.ceil((size.height + top + bottom) / px));
      due.push({ cast, plan, width, height, spot: null });
    }
    return due;
  }

  private drawCast(
    gpu: Gpu,
    { plan, width, height, spot }: DueCast,
    viewport: { readonly width: number; readonly height: number },
  ): void {
    const { surface, set } = plan;
    if (!spot || !surface.cast || !surface.material.shadow || !set.bodyEnd) return;
    const [x, y] = spot;
    const [top, right, bottom, left] = surface.cast;
    const sx = (surface.size.width + left + right) / width;
    const sy = (surface.size.height + top + bottom) / height;
    const down = this.canvas.height - y;
    gpu.glass.drawCast({
      surface,
      set: { ...set, shapes: set.shapes.slice(0, set.bodyEnd), lensEnd: set.bodyEnd },
      framebuffer: null,
      targetWidth: this.canvas.width,
      targetHeight: this.canvas.height,
      scissor: [x, down - height, x + width, down],
      fragToLocal: [sx, -sy, -x * sx - left, down * sy - top],
      pixel: Math.max(sx, sy),
      backdrop: gpu.glass.empty,
      viewport,
      frost: null,
      labels: null,
      blend: false,
      opacity: 1,
    });
  }

  /**
   * Take what is in the GL canvas now, for `copies`. Returns ms spent. One snapshot serves every
   * placeholder: drawing the canvas itself into each would make the browser resolve its whole
   * drawing buffer once per surface.
   */
  private take(copies: readonly Copy[]): number {
    if (!copies.length) return 0;
    const started = performance.now();
    this.drawn.push({ bitmap: this.picture(), copies });
    this.lastCopyMs = performance.now() - started;
    return this.lastCopyMs;
  }

  /** Copy a drawn region into its placeholder. */
  private copy(from: ImageBitmap, copy: Copy): void {
    const { slot, x, y, width, height, dx, dy, canvasWidth, canvasHeight } = copy;
    const { canvas, context } = slot;
    if (!canvas || !context) return;
    if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      // Resizing resets the 2D context state back to "source-over".
      slot.compositeOp = "source-over";
    }
    if (width === canvasWidth && height === canvasHeight) {
      if (slot.compositeOp !== "copy") {
        context.globalCompositeOperation = "copy";
        slot.compositeOp = "copy";
      }
    } else {
      // "copy" would clear the rest of the placeholder: replace only this region.
      if (slot.compositeOp !== "source-over") {
        context.globalCompositeOperation = "source-over";
        slot.compositeOp = "source-over";
      }
      context.clearRect(dx, dy, width, height);
    }
    context.drawImage(from, x, y, width, height, dx, dy, width, height);
  }

  /** Coast: puts what is drawn so far where it goes, when a frame takes more than one turn, so no turn waits in memory for the next. */
  shows: (() => void) | undefined;

  /** Coast: lets go of the backdrops that are deeper than glass has stood lately, like after a side has closed. */
  settle(now = performance.now(), drawing = false): void {
    for (const layer of this.layers) {
      if (!layer?.target || now - (layer.wantedAt ?? 0) < DEEP_FOR) continue;
      // Where a picture takes more than that second, the one before it still counts as lately:
      // else every backdrop was made anew, and painted whole, with every picture.
      if (drawing && layer.wantedIn === this.frameIndex - 1) continue;
      this.forgetMeasurements(this.gpu);
      deleteTarget(this.gl, layer.target);
      layer.target = null;
      layer.signature = "";
      layer.valid = [];
    }
  }

  /**
   * Coast: the most px a browser gave a canvas that asked for more. Chrome stops at 5760 by 5760 and says nothing: the canvas keeps
   * the size it asked for and what is drawn is a smaller one stretched over it, so every picture would be cut out in the wrong place.
   */
  private mostArea = Infinity;

  /** Coast: how high a canvas this wide can be. */
  private highest(width: number): number {
    return Math.min(this.maxCanvas, Math.max(CANVAS_STEP, Math.floor(this.mostArea / width / CANVAS_STEP) * CANVAS_STEP));
  }

  /** Coast: each of the two makes a new drawing buffer, also with the size it has. */
  private resize(width: number, height: number): void {
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    const { drawingBufferWidth, drawingBufferHeight } = this.gl;
    if (drawingBufferWidth >= width && drawingBufferHeight >= height) return;
    this.mostArea = Math.min(this.mostArea, drawingBufferWidth * drawingBufferHeight);
    this.canvas.height = Math.min(height, this.highest(width));
  }

  /**
   * Where each dirty surface is drawn in the GL canvas, sized for this frame. The whole canvas is
   * snapshot every frame (transferToImageBitmap), which costs in proportion to its area in some
   * engines (Gecko reads it back), so it is kept close to what the dirty surfaces need: it grows
   * at once, and shrinks after a run of smaller frames. Resizing
   * reallocates the drawing buffer, so it is not done every frame. Empty when they don't fit
   * even the largest canvas: the caller then packs as it goes and copies when full.
   */
  private place(
    plans: readonly Plan[],
    regions: Map<Plan, Box>,
    casts: readonly DueCast[],
  ): Map<Plan | DueCast, [number, number]> {
    const spots = this.spots;
    spots.clear();
    const sorted: { readonly what: Plan | DueCast; readonly w: number; readonly h: number }[] = [];
    for (const plan of plans) {
      const r = regions.get(plan) ?? [0, 0, plan.width, plan.height];
      sorted.push({ what: plan, w: r[2] - r[0], h: r[3] - r[1] });
    }
    for (const cast of casts) sorted.push({ what: cast, w: cast.width, h: cast.height });
    const area = sorted.reduce((sum, { w, h }) => sum + w * h, 0);
    const widest = sorted.reduce((most, { w }) => Math.max(most, w), 0);
    // Tallest first, then widest; ties keep their order (sort is stable).
    sorted.sort((a, b) => b.h - a.h || b.w - a.w);
    const pack = (width: number, height: number): boolean => {
      spots.clear();
      const packer = new Packer(width, height);
      for (const { what, w, h } of sorted) {
        const spot = packer.place(w, h);
        if (!spot) return false;
        spots.set(what, spot);
      }
      return true;
    };
    // Coast: all of the canvas is copied with every picture, so it never holds more than this.
    const cap = Math.max(MOST_SCREENS * this.sceneWidth * this.sceneHeight, widest * (sorted[0]?.h ?? 0));
    // Coast: of a few widths, the one that leaves the least empty. Upstream takes the third.
    const side = Math.sqrt(Math.min(area, cap / 1.5625));
    let width = 0, height = 0, used = 0;
    for (const share of [1.6, 1, 1.25]) {
      const wide = Math.min(
        this.maxCanvas,
        Math.max(roundUp(widest, CANVAS_STEP), Math.floor(this.mostArea / Math.max(1, sorted[0]?.h ?? 1) / CANVAS_STEP) * CANVAS_STEP),
        roundUp(Math.max(widest, side * share, CANVAS_STEP), CANVAS_STEP),
      );
      const dry = new Packer(wide, this.maxCanvas);
      for (const { w, h } of sorted) dry.place(w, h);
      const high = Math.min(this.highest(wide), roundUp(Math.max(Math.min(dry.used, Math.max(cap / wide, sorted[0]?.h ?? 0)), CANVAS_STEP), CANVAS_STEP));
      if (width && wide * high >= width * height) continue;
      width = wide;
      height = high;
      used = dry.used;
    }
    // The size the last frames needed: shrinking to less would only grow again.
    this.recentWidths[this.recentNext] = width;
    this.recentHeights[this.recentNext] = height;
    this.recentNext = (this.recentNext + 1) % SHRINK_AFTER_FRAMES;
    this.recentCount = Math.min(this.recentCount + 1, SHRINK_AFTER_FRAMES);
    let keepWidth = 0;
    let keepHeight = 0;
    const areaNow = this.canvas.width * this.canvas.height;
    let oversized = false;
    // Coast: upstream lets it be twice as large.
    const spare = 1.3;
    for (let age = 1; age <= this.recentCount; age += 1) {
      const index = (this.recentNext + SHRINK_AFTER_FRAMES - age) % SHRINK_AFTER_FRAMES;
      const wide = this.recentWidths[index] ?? 0, high = this.recentHeights[index] ?? 0;
      // Coast: the largest of them as it was. The widest and the highest of different frames made one that none had needed.
      if (wide * high > keepWidth * keepHeight) [keepWidth, keepHeight] = [wide, high];
      // A single tall edge beside wide glass can leave several screens to copy on every small frame.
      // Keep the usual history for cheap copies and small changes, avoiding needless reallocations.
      const keptArea = keepWidth * keepHeight;
      if (
        (age === 1 && this.lastCopyMs >= SLOW_COPY_MS && areaNow > MAX_COPY_RATIO * keptArea) ||
        (this.onPage && age === IOS_SHRINK_AFTER_FRAMES && areaNow > spare * keptArea)
      ) {
        this.recentCount = age;
        oversized = true;
        break;
      }
    }
    oversized ||= this.recentCount >= SHRINK_AFTER_FRAMES && areaNow > spare * keepWidth * keepHeight;
    if (!oversized && pack(this.canvas.width, this.canvas.height)) return spots;
    // Coast: in turns, and it is large enough for each of them.
    if (!oversized && used > height && this.canvas.width >= width && this.canvas.height >= height) { spots.clear(); return spots; }
    const wide = Math.max(width, keepWidth), high = Math.min(this.highest(wide), Math.max(height, Math.min(keepHeight, roundUp(cap / wide, CANVAS_STEP))));
    this.resize(wide, high);
    if (!pack(this.canvas.width, this.canvas.height)) spots.clear();
    return spots;
  }

  private sweep(gpu: Gpu): void {
    gpu.frost.sweep();
    for (let index = 0; index < this.layers.length; index += 1) {
      const layer = this.layers[index];
      if (layer?.target && this.frameIndex - layer.usedAt > 120) {
        this.forgetMeasurements(gpu);
        deleteTarget(this.gl, layer.target);
        layer.target = null;
        layer.signature = "";
        layer.valid = [];
      }
    }
  }
}

/**
 * Start compiling and linking every startup shader at once so ANGLE can compile them in parallel
 * across worker threads before any status query stalls the thread.
 */
function beginGpu(gl: GL): Starting {
  return {
    item: ItemPainter.begin(gl),
    frost: FrostCache.begin(gl),
    glass: GlassPass.begin(gl),
    measure: BackdropMeter.begin(gl),
  };
}

/** The passes, from programs `beginGpu` started; the meter's may still be linking. */
function finishGpu(gl: GL, starting: Starting): Gpu {
  const { item, frost, glass, measure } = starting;
  let painter: ItemPainter | null = null;
  let frostCache: FrostCache | null = null;
  let glassPass: GlassPass | null = null;
  try {
    painter = new ItemPainter(gl, item);
    frostCache = new FrostCache(gl, frost);
    glassPass = new GlassPass(gl, glass);
    const meter = new BackdropMeter(gl, measure);
    return { painter, frost: frostCache, glass: glassPass, meter, backlog: new Backlog(gl) };
  } catch (error) {
    if (painter) painter.dispose();
    else abortProgram(gl, item);
    if (frostCache) frostCache.dispose();
    else {
      abortProgram(gl, frost.down);
      abortProgram(gl, frost.blur);
    }
    if (glassPass) glassPass.dispose();
    else abortProgram(gl, glass);
    abortProgram(gl, measure);
    throw error;
  }
}

function planSurface(
  surface: SurfaceFrame,
  facts: Facts,
  span: Box | null,
  view: Box,
  /** What of it is on the screen. */
  seen: Box,
  dpr: number,
): Plan {
  const scale = surfaceScale(surface);
  // Coast: a blur that bends and mirrors nothing reads where it is, not 60 px around it.
  const flat = (isFlat(facts.material.material) || !!surface.unshown) && facts.shapes.set.lensEnd === 1 && facts.shapes.set.shapes.length === 1;
  const reads = toScreen(surface, scale, flat ? facts.shapes.inside : facts.shapes.read);
  const read = intersect(reads, view);
  const { sigma, gamma, frostReach } = facts.material;
  // The reflected backdrop can be filtered even when the face's sigma is zero.
  // Both need a fully painted apron on the first draw after entering the viewport.
  const paint = frostReach > 0 ? intersect(expand(read, frostReach), view) : read;
  const reach = frostReach > 0 ? expand(reads, frostReach) : reads;
  const [top, right, bottom, left] = surface.bleed;
  const around = ([t, r, b, l]: SurfaceFrame["bleed"], within = seen) =>
    intersect(
      toScreen(surface, scale, [-l, -t, surface.size.width + r, surface.size.height + b]),
      within,
    );
  const footprint = around(surface.bleed);
  const shows = surface.cast ? union(footprint, around(surface.cast)) : footprint;
  // What glass above may read of it, also past the screen.
  const whole = surface.cast ? union(around(surface.bleed, view), around(surface.cast, view)) : around(surface.bleed, view);
  const cssWidth = surface.size.width + left + right;
  const cssHeight = surface.size.height + top + bottom;
  const width = placeholderSize(cssWidth, dpr);
  const height = placeholderSize(cssHeight, dpr);
  return {
    ink: span ? intersect(toScreen(surface, scale, union(facts.draw, span)), whole) : whole,
    shows,
    surface,
    facts,
    set: facts.shapes.set,
    scale,
    read,
    paint,
    reach,
    spread: flat ? frostReach + 3 : undefined,
    footprint,
    sigma,
    gamma,
    width,
    height,
    dpr,
    sampleStep: [cssWidth > 0 ? cssWidth / width : 1 / dpr, cssHeight > 0 ? cssHeight / height : 1 / dpr],
    level: 0,
    selfLo: 0,
    selfHi: 0,
    lo: 0,
    hi: 0,
    ownLo: 0,
    ownHi: 0,
    pageLo: 0,
    pageHi: 0,
    unders: [],
    calmLo: NaN,
    calmHi: NaN,
    stamp: 0,
    below: NOTHING_BELOW,
    awayLo: NaN,
    awayHi: NaN,
    away: EMPTY,
    part: null,
    backdropLo: 0,
    backdropHi: 0,
    stillLo: 0,
    stillHi: 0,
  };
}

/** Coast: whether a material only blurs, so that every px of it shows what is right behind it. */
const isFlat = (material: Material): boolean =>
  (material.progressiveBlur ?? 0) > 0 && !material.pull && !material.dispersion &&
  !material.sheen && !material.shine;

/** Whether a surface is wholly transparent: it shows nowhere, neither itself nor under others. */
const isHidden = (plan: Plan): boolean => plan.surface.opacity <= 0;

/**
 * Coast: whether two surfaces stand next to each other on the same one, like the rows of a list, or stand on
 * two that do, like the buttons in two rows. Then neither is behind the other, however far their frost reads.
 * Upstream stacks them, a backdrop as big as the screen for every row that is closer to the last than its
 * frost reaches, and one more for what stands on it.
 */
export const isBeside = (a: SurfaceFrame, b: SurfaceFrame, all: ReadonlyMap<number, SurfaceFrame>): boolean => {
  // Two pages of which one covers the other: what the lower one's glass shows is under a picture that is drawn before it.
  if (isOther(a, b)) return true;
  // Two cards of a row: each has only its own picture behind it. Upstream stacks the glass of all that a pointer passed.
  if (a.apart !== undefined && b.apart !== undefined && a.apart !== b.apart && clears(a.screen, b.screen)) return true;
  // What each stands on, from itself outwards.
  const chain: SurfaceFrame[] = [];
  for (let at: SurfaceFrame | undefined = a; at && chain.length < 16; at = at.within === undefined ? undefined : all.get(at.within)) chain.push(at);
  let below: SurfaceFrame | undefined;
  for (let at: SurfaceFrame | undefined = b, steps = 0; at && steps < 16; steps += 1) {
    if (at.within === undefined) return false;
    const index = chain.findIndex((one) => one.within === at!.within);
    // One stands on the other: that is behind it.
    if (at === a || chain.includes(at)) return false;
    if (index >= 0) {
      below = chain[index];
      if (!below || below === at) return false;
      return clears(below.screen, at.screen);
    }
    at = all.get(at.within);
  }
  return false;
};

/** Whether two boxes have nothing in common. */
const clears = (p: SurfaceFrame["screen"], q: SurfaceFrame["screen"]): boolean =>
  p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;

/** Coast: whether they are on two pages of which one covers the other (`sheet`). */
const isOther = (a: SurfaceFrame, b: SurfaceFrame): boolean => !!a.sheet && !!b.sheet && a.sheet !== b.sheet;

/** Whether `lower` can show in what `plan` reads: only what is a level below is in there. */
const isUnder = (lower: Plan, plan: Plan): boolean =>
  !isHidden(lower) && !isOther(lower.surface, plan.surface) && lower.surface.rank < plan.surface.rank && lower.level < plan.level && intersects(lower.ink, plan.paint);

const shapesOnScreen = ({ surface, scale, facts }: Plan): Box =>
  toScreen(surface, scale, facts.shapes.inside);

/** Where the shapes of `other` are from `plan`: scrolling together, neither moves for the other. */
const shapesFrom = ({ surface }: Plan, other: Plan): Box => {
  const { x, y } = surface.screen;
  const [x0, y0, x1, y1] = shapesOnScreen(other);
  return [x0 - x, y0 - y, x1 - x, y1 - y];
};

/**
 * How far the glass under `plan` has moved since it was as in `before`, in sigmas of what blurs
 * it: the frost of `plan`, or of a panel in between that it lies on.
 */
function shiftUnder(plan: Plan, plans: readonly Plan[], before: Map<number, Box>): number {
  const own = shapesOnScreen(plan);
  let shift = 0;
  let count = 0;
  for (const lower of plans) {
    if (!isUnder(lower, plan)) continue;
    count += 1;
    const was = before.get(lower.surface.id);
    if (!was) return Infinity;
    const is = shapesFrom(plan, lower);
    let sigma = plan.sigma;
    for (const between of plans)
      if (
        between.sigma > sigma &&
        isUnder(lower, between) &&
        isUnder(between, plan) &&
        contains(shapesOnScreen(between), own)
      )
        sigma = between.sigma;
    for (let side = 0; side < 4; side += 1)
      shift = Math.max(shift, Math.abs(is[side]! - was[side]!) / sigma);
  }
  return count === before.size ? shift : Infinity;
}

/** A box in the surface's local CSS px on screen. */
function toScreen(surface: SurfaceFrame, scale: readonly [number, number], box: Box): Box {
  if (isEmpty(box)) return EMPTY;
  return [
    surface.screen.x + box[0] * scale[0],
    surface.screen.y + box[1] * scale[1],
    surface.screen.x + box[2] * scale[0],
    surface.screen.y + box[3] * scale[1],
  ];
}

function materialFacts(material: Material): MaterialFacts {
  part.begin();
  hashMaterial(part, material);
  part.finish();
  const lo = part.lo;
  const hi = part.hi;
  part.begin();
  part.text(material.kind);
  part.text(material.appearance);
  hashShadow(part, material.shadow);
  part.finish();
  const sigma = material.frost >= 0.5 ? Math.round(material.frost * 2) / 2 : 0;
  const lowSigma = (material.frostLow ?? 0) >= 0.5
    ? Math.min(sigma, Math.round(material.frostLow! * 2) / 2) : 0;
  const reflectionSigma = Math.round(reflectionFrostOf(material) * 2) / 2;
  const shadow = material.shadow;
  return {
    material,
    lo,
    hi,
    wholeLo: part.lo,
    wholeHi: part.hi,
    sigma,
    lowSigma,
    reflectionSigma,
    gamma: frostGamma(material),
    frostReach: Math.max(frostReach(sigma), frostReach(lowSigma), frostReach(reflectionSigma),
      frostReach(progressiveSigmas(material.progressiveBlur).at(-1) ?? 0)),
    shadowReach:
      shadow && shadow.color[3] > 0
        ? shadowFade(shadow) +
          Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) +
          Math.max(0, shadow.spread)
        : 0,
  };
}

/** A quarter of a step of the 8 bits a pixel holds: ink this faint leaves it as it was. */
const FAINTEST = 0.25 / 255;

/**
 * How far past its edge a shadow still changes a pixel, CSS px. Three sigma at most, and much
 * less for a faint one: resting glass casts 1 to 4% of black.
 */
function shadowFade(shadow: BoxShadow): number {
  const sigma = shadow.blur / 2;
  // As the shader has it (`gaussianEdge` in glass.frag.glsl).
  const left = (x: number) => {
    const a = x * Math.SQRT1_2;
    const t = 1 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
    return 0.5 / (t * t * t * t);
  };
  let sigmas = 0;
  while (sigmas < 3 && shadow.color[3] * left(sigmas) > FAINTEST) sigmas += 0.125;
  return sigmas * sigma;
}

function shapeFacts(surface: SurfaceFrame): ShapeFacts {
  const set = arrangeShapes(surface);
  const merge = set.merge.reduce((most, radius) => Math.max(most, radius), 0);
  let body: Box = EMPTY;
  let inside: Box = EMPTY;
  const hashes: number[] = [];
  set.shapes.forEach((shape, index) => {
    const box = rectBox(shape.rect);
    if (index < set.bodyEnd) body = union(body, box);
    inside = union(inside, expand(box, merge + 3));
    part.begin();
    hashShape(part, shape);
    part.exact(set.merge[index] ?? NaN);
    part.finish();
    hashes.push(part.lo, part.hi);
  });
  part.begin();
  hashShapes(part, surface.shapes);
  part.finish();
  return {
    shapes: surface.shapes,
    set,
    read: readBounds(set),
    body,
    inside,
    lo: part.lo,
    hi: part.hi,
    hashes,
  };
}

const placeholderOf = (
  surface: number,
  canvas: OffscreenCanvas | null,
  shadow: boolean,
): Placeholder => {
  const context = canvas?.getContext("2d", { alpha: true }) ?? null;
  if (canvas && !context) throw new Error("Cannot present glass without a worker 2D canvas");
  return {
    surface,
    shadow,
    canvas,
    context,
    compositeOp: "source-over",
  };
};

/** Device px along one side of a placeholder `length` CSS px long. */
const placeholderSize = (length: number, dpr: number): number =>
  Math.min(8192, Math.max(1, Math.ceil(length * dpr)));

/** Convert local CSS coordinates with the same per-axis pixel mapping as the shader. */
function placeholderPixels(plan: Plan, box: Box): Box {
  const [x, y] = plan.sampleStep;
  return toPixels([box[0] / x, box[1] / y, box[2] / x, box[3] / y], 1, plan.width, plan.height);
}

const NOTHING_BELOW: Below = new Map();

type Cut = readonly [boolean, boolean, boolean, boolean];

/** Coast: whether a placeholder is one blur and nothing else, so that a part of it can be drawn by itself. */
const isPlainBlur = (plan: Plan): boolean => plan.spread !== undefined && plan.sigma <= 0 && !plan.surface.labelsInGlass;

/** Coast: a box on the screen in the device px of the placeholder, not rounded. */
function onPlaceholder(plan: Plan, box: Box): Box {
  const { screen, bleed } = plan.surface;
  const [kx, ky] = plan.scale;
  const [x, y] = plan.sampleStep;
  return [
    ((box[0] - screen.x) / kx + bleed[3]) / x,
    ((box[1] - screen.y) / ky + bleed[0]) / y,
    ((box[2] - screen.x) / kx + bleed[3]) / x,
    ((box[3] - screen.y) / ky + bleed[0]) / y,
  ];
}

/** Coast: the device px of the placeholder in sight, or up to `past` CSS px out of it. */
function sightPixels(plan: Plan, seen: Box, past: number): Box {
  return toPixels(onPlaceholder(plan, expand(seen, past)), 1, plan.width, plan.height);
}

/** Coast: those that read nothing past an edge where the page goes on but its picture does not. */
function rightPixels(plan: Plan, cut: Cut, view: Box): Box {
  const spread = plan.spread ?? 0;
  const inside: Box = [
    view[0] + (cut[0] ? spread : 0),
    view[1] + (cut[1] ? spread : 0),
    view[2] - (cut[2] ? spread : 0),
    view[3] - (cut[3] ? spread : 0),
  ];
  if (isEmpty(inside)) return EMPTY;
  const [x0, y0, x1, y1] = onPlaceholder(plan, inside);
  return intersect([Math.ceil(x0), Math.ceil(y0), Math.floor(x1), Math.floor(y1)], [0, 0, plan.width, plan.height]);
}

/** Coast: what a plain blur needs behind it to draw `region` (device px of its placeholder), and to show in `above`. */
function partOf(plan: Plan, region: Box | undefined, above: Region, view: Box): { read: Box; paint: Box } {
  const { surface: { screen, bleed }, scale: [kx, ky], sampleStep: [x, y] } = plan;
  let shows: Box = region ? [
    screen.x + (region[0] * x - bleed[3]) * kx,
    screen.y + (region[1] * y - bleed[0]) * ky,
    screen.x + (region[2] * x - bleed[3]) * kx,
    screen.y + (region[3] * y - bleed[0]) * ky,
  ] : EMPTY;
  // A backdrop is made with some room around it.
  for (const box of above) shows = union(shows, intersect(expand(box, MARGIN), plan.ink));
  const read = intersect(expand(shows, 3), plan.read);
  return { read, paint: intersect(expand(read, plan.facts.material.frostReach), view) };
}

/** The placeholder shows nothing known: its next draw is whole. */
function forget(slot: Slot): void {
  slot.signatureLo = NaN;
  slot.signatureHi = NaN;
  slot.stillLo = NaN;
  slot.stillHi = NaN;
  slot.shown = null;
  slot.calmLo = NaN;
  slot.calmHi = NaN;
  slot.right = EMPTY;
  slot.below = NOTHING_BELOW;
  if (slot.cast) slot.cast.lo = slot.cast.hi = NaN;
}

function rectBox(rect: { x: number; y: number; width: number; height: number }): Box {
  return fromRect(rect.x, rect.y, rect.width, rect.height);
}

/**
 * How far past its rect a change of each shape can change pixels: a body moves its shadow and
 * outline, a lens or thumb its ring of shadow (see glass.frag), a pill only itself. Plus 3 px for
 * antialiasing and rounding, and the largest merge radius.
 */
function changeBoxes(set: ShapeSet, shadowReach: number): Box[] {
  const merge = set.merge.reduce((most, radius) => Math.max(most, radius), 0);
  return set.shapes.map((shape, index) => {
    const reach =
      index < set.bodyEnd ? shadowReach + 3 : index < set.lensEnd ? lensReach(shape) + 3 : 3;
    return expand(rectBox(shape.rect), reach + merge);
  });
}

/** Local CSS px a surface's shader touches: shapes plus shadow, hairline and lens ring. */
function localDrawBounds(set: ShapeSet, shadowReach: number): Box {
  const reach = Math.max(3, shadowReach) + meltReach(set);
  let box: Box = EMPTY;
  set.shapes.forEach((shape, index) => {
    let extra = reach;
    if (index >= set.bodyEnd && index < set.lensEnd) {
      extra = Math.max(extra, lensReach(shape));
    }
    box = union(
      box,
      expand(fromRect(shape.rect.x, shape.rect.y, shape.rect.width, shape.rect.height), extra),
    );
  });
  return box;
}

/** The screen CSS px box of a surface's body shapes, where its backdrop is measured. */
function bodyScreenBox(plan: Plan): Box {
  const box = plan.facts.shapes.body;
  if (isEmpty(box)) return EMPTY;
  const { screen } = plan.surface;
  const [kx, ky] = plan.scale;
  return intersect(plan.read, [
    screen.x + box[0] * kx,
    screen.y + box[1] * ky,
    screen.x + box[2] * kx,
    screen.y + box[3] * ky,
  ]);
}

function boxArea(box: Box): number {
  return (box[2] - box[0]) * (box[3] - box[1]);
}

/** Jobs in an order that changes the least GL state from one draw to the next. */
function byDrawState(a: Job, b: Job): number {
  const am = a.plan.facts.material;
  const bm = b.plan.facts.material;
  return (
    variantOf(a.plan.set) - variantOf(b.plan.set) ||
    a.backdropKey - b.backdropKey ||
    a.frostKey - b.frostKey ||
    am.lo - bm.lo ||
    am.hi - bm.hi
  );
}

/**
 * Whether a lower surface's `ink` can draw where a layer holds pixels (`valid`) or will
 * compose this frame (each box of `need` and the MARGIN around it, see `ensureLayer`).
 */
function reaches(ink: Box, valid: Region, need: Region): boolean {
  if (isEmpty(ink)) return false;
  for (const box of valid) if (intersects(ink, box)) return true;
  for (const box of need) {
    if (isEmpty(box)) continue;
    if (
      ink[0] < box[2] + MARGIN &&
      box[0] - MARGIN < ink[2] &&
      ink[1] < box[3] + MARGIN &&
      box[1] - MARGIN < ink[3]
    )
      return true;
  }
  return false;
}

const scalar = new Float64Array(1);
const scalarWords = new Uint32Array(scalar.buffer);
// Exponent all ones and a mantissa: no finite number has these words.
const NULL = 0x7ff00001;
const UNDEFINED = 0x7ff00002;
const TRUE = 0x7ff00003;
const FALSE = 0x7ff00004;
const PRESENT = 0x7ff00005;
const NAN = 0x7ff00006;

/**
 * A 64-bit hash in two 32-bit lanes (`lo`, `hi`), fed value by value without allocating. Every
 * value is two words, and null, undefined and non-finite numbers are words no finite number has,
 * so different inputs feed different words. `json` treats numbers as JSON.stringify does (-0 is
 * 0, non-finite is null), `exact` as String does (-0 is 0, NaN, Infinity and -Infinity apart).
 */
export class Hash {
  lo = 0;
  hi = 0;

  begin(): void {
    this.lo = 0x2545f491;
    this.hi = 0x9e3779b9;
  }

  finish(): void {
    this.lo = mix32(this.lo);
    this.hi = mix32(this.hi ^ 0x5bd1e995);
  }

  json(value: number): void {
    if (Number.isFinite(value)) this.number(value);
    else this.token(NULL);
  }

  exact(value: number): void {
    if (value !== value) this.token(NAN);
    else this.number(value);
  }

  /** A JSON value that may be missing: undefined, null, or a number. */
  optional(value: number | null | undefined): void {
    if (value === undefined) this.token(UNDEFINED);
    else if (value === null) this.token(NULL);
    else this.json(value);
  }

  flag(value: boolean | undefined): void {
    this.token(value === undefined ? UNDEFINED : value ? TRUE : FALSE);
  }

  text(value: string): void {
    this.exact(value.length);
    for (let index = 0; index < value.length; index += 1) this.word(value.charCodeAt(index));
  }

  /** A JSON array of numbers (null or missing elements are null, as in JSON). */
  numbers(values: readonly number[] | null | undefined): void {
    if (values === undefined) return this.token(UNDEFINED);
    if (values === null) return this.token(NULL);
    this.exact(values.length);
    for (const value of values) {
      if (typeof value === "number") this.json(value);
      else this.token(NULL);
    }
  }

  /** Another hash, as one value. */
  pair(lo: number, hi: number): void {
    this.word(lo);
    this.word(hi);
  }

  present(): void {
    this.token(PRESENT);
  }

  private number(value: number): void {
    scalar[0] = value + 0;
    this.word(scalarWords[0] ?? 0);
    this.word(scalarWords[1] ?? 0);
  }

  private token(token: number): void {
    this.word(token);
    this.word(token);
  }

  private word(value: number): void {
    // lo: a Murmur3 round. hi: xor, xorshift and odd multiplies, each reversible.
    let k = Math.imul(value, 0xcc9e2d51);
    k = (k << 15) | (k >>> 17);
    let lo = this.lo ^ Math.imul(k, 0x1b873593);
    lo = (lo << 13) | (lo >>> 19);
    this.lo = (Math.imul(lo, 5) + 0xe6546b64) | 0;
    let hi = this.hi ^ Math.imul(value ^ (value >>> 15), 0x85ebca6b);
    hi = Math.imul(hi ^ (hi >>> 13), 0xc2b2ae35);
    this.hi = hi ^ (hi >>> 16);
  }
}

function mix32(value: number): number {
  let h = value ^ (value >>> 16);
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The worker renders one frame at a time, so one hash serves every signature. */
const hash = new Hash();
/** For the hashes `hash` takes in as one value (a material, shapes). */
const part = new Hash();

/** Every field of a surface, equal where JSON.stringify of it is equal. */
export function hashSurface(h: Hash, surface: SurfaceFrame): void {
  part.begin();
  hashShapes(part, surface.shapes);
  part.finish();
  const shapesLo = part.lo;
  const shapesHi = part.hi;
  part.begin();
  hashMaterial(part, surface.material);
  part.finish();
  hashSurfaceWith(h, surface, shapesLo, shapesHi, part.lo, part.hi);
}

/** `hashSurface`, given the hashes of the surface's shapes and material. */
function hashSurfaceWith(
  h: Hash,
  surface: SurfaceFrame,
  shapesLo: number,
  shapesHi: number,
  materialLo: number,
  materialHi: number,
): void {
  h.json(surface.screen.x);
  h.json(surface.screen.y);
  hashLook(h, surface, shapesLo, shapesHi, materialLo, materialHi);
}

/** Every field of a surface but where it is on screen, given the hashes of its shapes and material. */
function hashLook(
  h: Hash,
  surface: SurfaceFrame,
  shapesLo: number,
  shapesHi: number,
  materialLo: number,
  materialHi: number,
): void {
  h.json(surface.id);
  h.json(surface.rank);
  h.json(surface.screen.width);
  h.json(surface.screen.height);
  h.json(surface.size.width);
  h.json(surface.size.height);
  h.pair(shapesLo, shapesHi);
  h.pair(materialLo, materialHi);
  h.json(surface.opacity);
  h.numbers(surface.bleed);
  h.flag(surface.cast !== undefined);
  if (surface.cast) h.numbers(surface.cast);
  h.flag(surface.labelsInGlass);
}

function hashShapes(h: Hash, shapes: readonly Shape[]): void {
  h.exact(shapes.length);
  for (const shape of shapes) hashShape(h, shape);
}

function hashShape(h: Hash, shape: Shape): void {
  h.text(shape.role);
  h.json(shape.rect.x);
  h.json(shape.rect.y);
  h.json(shape.rect.width);
  h.json(shape.rect.height);
  h.numbers(shape.radii);
  h.optional(shape.smoothing);
  h.json(shape.lift);
  h.optional(shape.expansion);
  h.optional(shape.give?.[0]);
  h.optional(shape.give?.[1]);
  h.json(shape.magnify);
  h.json(shape.alpha);
  h.json(shape.merge);
  h.flag(!!shape.taperMerge);
  h.numbers(shape.tint);
  if (shape.selectionColor) h.numbers(shape.selectionColor);
  for (const { to, color } of shape.selectionInks ?? []) {
    h.json(to);
    h.numbers(color);
  }
  h.text(shape.selectionLens ?? "");
  h.flag(!!shape.stretchLabels);
  h.json(shape.light);
}

function hashMaterial(h: Hash, material: Material): void {
  h.text(material.kind);
  h.text(material.appearance);
  h.json(material.frost);
  h.json(material.progressiveBlur ?? 0);
  h.json(material.progressiveAngle ?? 90);
  h.json(material.progressiveCurve ?? 0);
  h.json(material.progressiveOver ?? 0);
  h.text(material.progressiveSliver?.join() ?? "");
  h.text(material.progressiveFalloff?.join() ?? "");
  h.optional(material.blurGamma);
  h.json(material.frostSpread ?? -1);
  h.json(material.frostLow ?? 0);
  h.json(material.frostTexture ?? 0);
  h.flag(!!material.textureFollowsFrost);
  h.json(material.textureStyle ?? 0);
  h.json(material.textureScale ?? 1);
  h.json(material.bezel);
  h.json(material.pull);
  h.json(material.falloff);
  h.json(material.rimProfile ?? 0);
  h.json(material.dispersion);
  h.json(material.sharp);
  h.json(material.rimSharp);
  h.json(material.lift);
  h.json(material.gain);
  h.json(material.curve);
  h.json(material.saturation);
  h.json(material.shine);
  h.json(material.sheen);
  for (const side of REFLECTION_EDGES) h.numbers(material.reflectionEdges?.[side] ?? DEFAULT_REFLECTION_EDGE);
  h.json(material.reflectionFrost ?? 0);
  h.json(material.hairline);
  h.json(material.hairlineCap);
  h.numbers(material.tint);
  h.flag(!!material.tintFlat);
  h.json(material.dim);
  hashShadow(h, material.shadow);
  h.optional(material.lightAngle);
}

function hashShadow(h: Hash, shadow: BoxShadow | null | undefined): void {
  if (shadow === undefined) return h.optional(undefined);
  if (shadow === null) return h.optional(null);
  h.present();
  h.json(shadow.x);
  h.json(shadow.y);
  h.json(shadow.blur);
  h.json(shadow.spread);
  h.numbers(shadow.color);
}

function frostId(level: Level, sigma: number, gamma: number): string {
  return `${level.key}|${sigma}|${gamma}`;
}

/** Positions are compared to a 64th of a device px: finer differences are rounding, not motion. */
const STEPS = 64;

function steps(pixels: number): number {
  return Math.round(pixels * STEPS);
}

const bandsOf = new WeakMap<Material, ReturnType<typeof progressiveBands>>();

function progressiveNeeds(plan: Plan): (readonly [number, Box])[] {
  const { surface, set } = plan;
  const read = plan.part?.read ?? plan.read;
  const { material } = surface;
  const maximum = material.progressiveBlur ?? 0;
  if (maximum <= 0) return [];
  const body = set.shapes[0];
  const angle = (((material.progressiveAngle ?? 90) % 360) + 360) % 360;
  // Only a flat, upright sheet is cut up: elsewhere what is read is not what is above it.
  if (!body || set.shapes.length !== 1 || angle % 90 !== 0 || material.pull || material.dispersion)
    return progressiveSigmas(maximum).map((sigma) => [sigma, read] as const);
  const { x, y, width, height } = body.rect;
  const across = angle % 180 === 0;
  const flipped = angle >= 180;
  const length = across ? width : height;
  // Coast: past here the curve is complete, see `progressiveOver`.
  const way = Math.max(1, length - (material.progressiveOver ?? 0));
  let bands = bandsOf.get(material);
  if (!bands) {
    const curve = material.progressiveCurve ?? 0;
    const [deep, much, share] = material.progressiveSliver ?? [0, 0, 1];
    // Coast: the same mix as `progressiveSigmaAt`, which only grows towards the strong end too.
    const ramp = (t: number) => progressiveRamp(t, curve) * share + (deep > 0 ? (1 - share) * much * progressiveRamp(Math.max(0, 1 - ((1 - t) * way) / deep), curve) : 0);
    bands = progressiveBands(maximum, deep > 0 ? ramp : curve);
    // Its size counts too then, and that may change.
    if (!deep) bandsOf.set(material, bands);
  }
  // Two px spare for what a pixel's own blending reads.
  return bands.map(({ sigma, from, to }) => {
    const start = from <= 0 ? -1e5 : from * way - 2;
    const end = to >= 1 ? 1e5 : to * way + 2;
    const [near, far] = flipped ? [length - end, length - start] : [start, end];
    const band: Box = across ? [x + near, -1e5, x + far, 1e5] : [-1e5, y + near, 1e5, y + far];
    return [sigma, intersect(toScreen(surface, plan.scale, band), read)] as const;
  });
}

function pixelsToCss(pixels: Box, scale: number): Box {
  return [pixels[0] / scale, pixels[1] / scale, pixels[2] / scale, pixels[3] / scale];
}

function sameFloats(a: Float32Array, b: Float32Array): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false;
  return true;
}

function roundUp(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

/**
 * Coast: packs placeholder regions into the GL canvas, each as high up as it fits and then as far left. Upstream fills
 * rows, which left all the room under the lower ones of a row empty: a tall edge next to a hero took half the canvas.
 */
export class Packer {
  /** The lower edge of what is placed, from left to right: where each step starts, and how far down it is taken. */
  private steps: [x: number, y: number][] = [[0, 0]];
  used = 0;

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {}

  place(width: number, height: number): [number, number] | null {
    const { steps } = this;
    let from = -1, left = 0, top = Infinity;
    for (let index = 0; index < steps.length; index += 1) {
      const x = steps[index]![0];
      if (x + width > this.width) break;
      let y = 0;
      for (let over = index; over < steps.length && steps[over]![0] < x + width; over += 1) y = Math.max(y, steps[over]![1]);
      if (y < top) [from, left, top] = [index, x, y];
    }
    if (from < 0 || top + height > this.height) return null;
    const right = left + width;
    let to = from, under = 0;
    while (to < steps.length && steps[to]![0] < right) under = steps[to++]![1];
    const rest: [number, number][] = right < this.width && steps[to]?.[0] !== right ? [[right, under]] : [];
    steps.splice(from, to - from, [left, top + height], ...rest);
    this.used = Math.max(this.used, top + height);
    return [left, top];
  }

  reset(): void {
    this.steps = [[0, 0]];
    this.used = 0;
  }
}
