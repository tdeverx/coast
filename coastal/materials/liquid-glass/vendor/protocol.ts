/**
 * Everything the page and the render worker say to each other. The page owns the DOM: it
 * captures what is drawn into a display list, measures glass surfaces and drives motion. The
 * worker owns the GPU: it repaints the display list, frosts it and draws glass over it into each
 * surface's canvas. Nothing else crosses the boundary.
 *
 * Units: CSS pixels unless a name says otherwise. Colors are straight (not premultiplied) RGBA
 * in 0..1. All positions are in viewport coordinates of the scene root at the moment they were
 * captured or measured.
 */

export type Rgba = readonly [r: number, g: number, b: number, a: number];

/**
 * Corner radii, clockwise from the top left. Glass draws them as continuous corners (`Shape`'s
 * `smoothing`); display list items, which redraw CSS boxes, as circular ones.
 */
export type Radii = readonly [
  topLeft: number,
  topRight: number,
  bottomRight: number,
  bottomLeft: number,
];

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// ---------------------------------------------------------------------------------------------
// Display list
// ---------------------------------------------------------------------------------------------

/**
 * A scroll container whose content moves under glass without a recapture. Id 0 is the viewport
 * itself. Items record which scroller they scroll with; every frame says how far each scroller
 * has moved since capture, and the worker shifts its items (and clips) by that much.
 */
export interface Scroller {
  readonly id: number;
  /** The scroller this one scrolls with (0 for the viewport). */
  readonly parent: number;
  /** Coast: the surface it stands in (0 for none). The surface itself does not move with it. */
  readonly owner: number;
}

/** Matches the bounded loop in items.frag.glsl. */
export const MAX_CLIP_POINTS = 64;
export interface ClipPolygon {
  /** Alternating local x/y coordinates, relative to the clip's bounding box. */
  readonly points: readonly number[];
  readonly evenOdd: boolean;
}

export function sameClipPolygon(a: ClipPolygon | undefined, b: ClipPolygon | undefined): boolean {
  return a === b || (!!a && !!b && a.evenOdd === b.evenOdd &&
    a.points.length === b.points.length && a.points.every((n, i) => n === b.points[i]));
}

/** Matches the bounded shader loop. Entries above the polygon range denote alpha masks. */
export const MAX_MASK_STOPS = 16;
export const MASK_CLIP_TAG = 128;
export interface ClipMask {
  /** Unit gradient position = dot(localPixels, axis.xy) + axis.z. */
  readonly axis: readonly [number, number, number];
  /** Alternating gradient positions and alpha values. */
  readonly stops: readonly number[];
}

export function sameClipMask(a: ClipMask | undefined, b: ClipMask | undefined): boolean {
  return a === b || (!!a && !!b && a.axis.every((n, i) => n === b.axis[i]) &&
    a.stops.length === b.stops.length && a.stops.every((n, i) => n === b.stops[i]));
}

/** Coast: how far something is turned, in radians, and round which place. Its rect is where it stands before that. */
export interface Turn {
  readonly angle: number;
  readonly x: number;
  readonly y: number;
}

/** A rounded rectangle, polygon, or alpha gradient that clips the items referring to it. */
export interface Clip {
  readonly id: number;
  /** The clip this one is nested in (0 for none). */
  readonly parent: number;
  readonly scroller: number;
  readonly rect: Rect;
  readonly radii: Radii;
  readonly polygon?: ClipPolygon;
  readonly mask?: ClipMask;
  readonly turn?: Turn;
}

export interface BoxShadow {
  readonly x: number;
  readonly y: number;
  readonly blur: number;
  readonly spread: number;
  readonly color: Rgba;
}

interface ItemBase {
  /** Stable while the node it came from lives; a recapture replaces items by key. */
  readonly key: number;
  /**
   * The glass surface this item is drawn on (0 for the page). An item owned by a surface is
   * painted after that surface's glass, so glass above it refracts both.
   */
  readonly owner: number;
  /** Paint order within the whole page, ascending. */
  readonly order: number;
  readonly scroller: number;
  readonly clip: number;
  /** Product of every ancestor's opacity. */
  readonly opacity: number;
  /** Coast: only its paint order is new. Where it is was read before, when its surface may have been elsewhere. */
  readonly reordered?: true;
  readonly turn?: Turn;
}

/** A filled, bordered, shadowed, rounded rectangle: every CSS box background. */
export interface BoxItem extends ItemBase {
  readonly kind: "box";
  readonly rect: Rect;
  readonly radii: Radii;
  readonly fill: Rgba;
  /** Border widths, clockwise from the top. All zero for none. */
  readonly border: readonly [top: number, right: number, bottom: number, left: number];
  readonly borderColor: Rgba;
  /** Overlay compositing for a captured generated edge. Other boxes use source-over. */
  readonly overlay?: true;
  readonly shadows: readonly BoxShadow[];
}

/**
 * A bitmap placed on the page: a text run rasterised with its color, an image, an icon, a
 * gradient, a video or canvas frame. `bitmap` names an entry sent in `BitmapUpload`.
 */
export interface BitmapItem extends ItemBase {
  readonly kind: "bitmap";
  readonly rect: Rect;
  readonly radii: Radii;
  readonly bitmap: number;
  /** The part of the bitmap to draw, in bitmap pixels. */
  readonly source: Rect;
  /** Coast: how much of its colour is taken off, from 0 to 1. */
  readonly grey?: number;
}

export type Item = BoxItem | BitmapItem;

export interface BitmapUpload {
  readonly id: number;
  readonly image: ImageBitmap;
  /** Taken from a 2D canvas: some engines upload these with straight alpha. */
  readonly snapshot: boolean;
}

/**
 * A change to the display list. The first capture sends everything with `reset`; after that
 * only what changed. Removing an item frees nothing by itself; bitmaps are freed with
 * `releaseBitmaps` once no item uses them.
 */
export interface DisplayListPatch {
  readonly reset: boolean;
  readonly scrollers: readonly Scroller[];
  readonly clips: readonly Clip[];
  readonly upsert: readonly Item[];
  readonly remove: readonly number[];
  readonly bitmaps: readonly BitmapUpload[];
  readonly releaseBitmaps: readonly number[];
  /** Color drawn where the page is transparent (an app over a see-through window). */
  readonly backdrop: Rgba;
}

// ---------------------------------------------------------------------------------------------
// Glass
// ---------------------------------------------------------------------------------------------

export type MaterialKind = "regular" | "clear";

export type Appearance = "light" | "dark";

/**
 * How a surface's glass looks. The page resolves every option to numbers before sending, so the
 * worker never guesses. `core/material.ts` turns a kind, an appearance and a size into these.
 */
export const REFLECTION_EDGES = ["top", "bottom", "left", "right"] as const;
export type ReflectionEdgeName = typeof REFLECTION_EDGES[number];
/** Shine opacity, sheen opacity, shine spread, sheen spread, all as multipliers. */
export type ReflectionEdge = readonly [number, number, number, number];
export type ReflectionEdges = Partial<Record<ReflectionEdgeName, ReflectionEdge>>;
export const DEFAULT_REFLECTION_EDGE: ReflectionEdge = [1, 1, 1, 1];

export interface Material {
  readonly kind: MaterialKind;
  readonly appearance: Appearance;
  /** Gaussian sigma of the frost, CSS px. 0 for sharp (clear) glass. */
  readonly frost: number;
  /** Experimental edge-in frost coverage, 0..1. Omitted means uniform frost. */
  readonly frostSpread?: number;
  /** Lower blur sample for cloud frost, CSS px. Zero uses the sharp backdrop. */
  readonly frostLow?: number;
  /** Opt-in scale-space blur study: maximum Gaussian sigma in screen CSS px. */
  readonly progressiveBlur?: number;
  /** Local direction from clear to maximum blur, clockwise degrees from right. */
  readonly progressiveAngle?: number;
  /** -1 builds the blur early; +1 holds clear longer. */
  readonly progressiveCurve?: number;
  /** Coast: how much of its strong end is past the edge of the screen, CSS px. The curve is complete before that. */
  readonly progressiveOver?: number;
  /** Coast: a blur that is a sliver first and grows into the whole where it stands: how deep the sliver is in CSS px, how much of it there is, and how far it is on its way to the whole, both from 0 to 1. */
  readonly progressiveSliver?: readonly [number, number, number];
  /** Coast: lets the blur's opacity fall off towards a side, on the same curve: left, top, right, bottom, in multiples of the blur's own depth. */
  readonly progressiveFalloff?: readonly [number, number, number, number];
  /** Experimental optical microtexture strength, 0..1. */
  readonly frostTexture?: number;
  /** Apply surface texture in proportion to the local frost coverage. */
  readonly textureFollowsFrost?: boolean;
  /** Surface: none (0), satin (1), reeded (2), hammered (3), water (4), cross-reeded (5), seeded (6), rain (7), prismatic (8), glue-chip (9), linen (10), cast glass (11). */
  readonly textureStyle?: number;
  /** Pattern size multiplier, independent of refraction amplitude. Default 1. */
  readonly textureScale?: number;
  /** How deep the rim's bend runs, CSS px. */
  readonly bezel: number;
  /**
   * How far the very rim looks inward, as a share of the corner radius: a point on the edge
   * shows what is `pull × radius` further in, falling off as (1 − depth / bezel)^falloff.
   * A zero exponent selects a circular lens with pull relative to half the short side.
   */
  readonly pull: number;
  readonly falloff: number;
  /** Optional blend around the stock circular rim, from soft (-1) to sharp (+1). */
  readonly rimProfile?: number;
  /** Red/blue split of the rim's bend, 0..1. */
  readonly dispersion: number;
  /**
   * How much of the sharp backdrop frosted glass lets through, mixed with its frost: `sharp` in
   * the middle, rising by `rimSharp` towards the rim where the bend is. Part sharp and part
   * blurred, the bend stays visible as the glass moves.
   */
  readonly sharp: number;
  readonly rimSharp: number;
  /**
   * The face's tone on luma: seen + lift + luma × (gain − curve × luma) − luma. Light glass
   * lifts its darks (milky); dark glass also pulls its brights down.
   */
  readonly lift: number;
  readonly gain: number;
  readonly curve: number;
  readonly saturation: number;
  /** Optional gamma used to average Face, Surface and Reflection blur. */
  readonly blurGamma?: number;
  /** The two specular rims of the bevel (top and bottom). */
  readonly shine: number;
  /** A soft sheen just inside the lit edges, screen-blended. */
  readonly sheen: number;
  /** Each omitted edge keeps the stock reflection profile. */
  readonly reflectionEdges?: ReflectionEdges;
  /** Optional blur sigma for ambient reflection only, not the transmitted scene. */
  readonly reflectionFrost?: number;
  /** The hairline just outside the edge: strength on the flanks, share kept at top and bottom. */
  readonly hairline: number;
  readonly hairlineCap: number;
  /** Optional color laid over the body, alpha is its strength. */
  readonly tint: Rgba | null;
  /** Coast: the tint is laid on as it is, like a colour on the page. */
  readonly tintFlat?: boolean;
  /**
   * A black layer between the backdrop and the glass, 0..1: how much of what is behind is
   * dimmed before the glass draws it. Clear glass over bright content needs it;
   * `core/adapt.ts` sets it from what the worker measures behind the surface.
   */
  readonly dim: number;
  readonly shadow: BoxShadow | null;
  /**
   * Specular glass: the axis its two moving highlights lie on, radians on screen (y down,
   * following the pointer or the device's tilt). Null: the fixed light from above.
   */
  readonly lightAngle?: number | null;
}

export type ShapeRole = "body" | "lens" | "pill" | "thumb" | "slider";

/**
 * One rounded rectangle of glass inside a surface, in the surface's own (untransformed) CSS px.
 * Shapes of one surface melt into each other as they near (`merge` is the largest blend radius).
 */
export interface Shape {
  readonly role: ShapeRole;
  readonly rect: Rect;
  readonly radii: Radii;
  /**
   * How the corners curve: 0 for circular arcs, 1 for continuous corners, which
   * leave the edges gradually (a radius-r corner starts 1.3 r from the corner). A corner with no
   * room for that (a capsule's ends) is drawn rounder, down to a circle. Default: the surface's
   * `smoothing`, which defaults to 1; the scene fills it in before a frame is sent.
   */
  readonly smoothing?: number;
  /** 0..1: a lifted lens magnifies and casts a stronger shadow. */
  readonly lift: number;
  /** Geometry spring for lens displacement, including overshoot. Defaults to lift. */
  readonly expansion?: number;
  /** Coast: how far a lens is stretched to the sides and up and down, 1 for not. The words seen in it stretch along. */
  readonly give?: readonly [number, number];
  /** Center magnification, 1 for none. */
  readonly magnify: number;
  readonly alpha: number;
  readonly merge: number;
  /** Gradually narrow the glass joining two moving morph pieces. */
  readonly taperMerge?: boolean;
  readonly tint: Rgba | null;
  /** Tint of labels seen through this bar's selection pill and moving lens. */
  readonly selectionColor?: Rgba;
  /** Coast: a colour per stretch of the bar at rest, each up to `to` (CSS px), instead of `selectionColor`'s. In order, at most eight. */
  readonly selectionInks?: readonly { readonly to: number; readonly color: Rgba }[];
  /** Lifted selections share refraction and dispersion, with distinct surface lighting. */
  readonly selectionLens?: "tab" | "segment";
  /** Remap captured labels with a deforming button body. */
  readonly stretchLabels?: boolean;
  /** Extra brightness from a press, 0..1. */
  readonly light: number;
}

/** A glass surface for one frame. */
export interface SurfaceFrame {
  readonly id: number;
  /** Stacking rank, ascending: a higher rank sees every lower surface in its backdrop. */
  readonly rank: number;
  /** Coast: the surface it stands on, if any. */
  readonly within?: number;
  /** Coast: which of two whole pages it is on while one covers the other. Glass on one never shows in glass on the other. */
  readonly sheet?: string;
  /** Coast: which of several things that stand apart on the page it is part of, like the cards of a row (`data-lg-apart`). */
  readonly apart?: number;
  /** Where the surface's border box is on screen now (after CSS transforms). */
  readonly screen: Rect;
  /** The surface's border box size before transforms; shapes are in these units. */
  readonly size: { readonly width: number; readonly height: number };
  readonly shapes: readonly Shape[];
  readonly material: Material;
  readonly opacity: number;
  /**
   * How far the canvas reaches outside the border box on each side (top, right, bottom, left),
   * for shadows and shapes that overhang. A side can be trimmed so the canvas never makes the
   * page scroll further.
   */
  readonly bleed: readonly [top: number, right: number, bottom: number, left: number];
  /**
   * The same for the canvas under it that holds the shadow, for a surface that has one: a wide
   * shadow is many times the glass, but so soft that a picture of a few px does. The glass's own
   * canvas, which is drawn on every frame the page scrolls, then holds only the glass.
   */
  readonly cast?: readonly [top: number, right: number, bottom: number, left: number];
  /** Whether items owned by this surface are drawn by the worker on top of the glass. */
  readonly labelsInGlass: boolean;
  /** False when neither adaptation channel needs backdrop measurements. */
  readonly meterBackdrop?: boolean;
  /** Coast: a film behind it is a still picture to it, taken when something else about it changed. */
  readonly still?: boolean;
  /** Coast: the page draws it. It is only drawn into what the glass above it sees. */
  readonly unshown?: boolean;
  /** Coast: it moves together with what is behind it, so it keeps what it shows until that has come to rest. */
  readonly rides?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------------------------

export interface FrameMessage {
  readonly type: "frame";
  /** Request IDs of the surfaces actually redrawn, only during a frame trace. */
  readonly trace?: boolean;
  readonly sequence: number;
  /** performance.now() on the page when the frame's inputs were read. */
  readonly time: number;
  /** Coast: `page` is how far the page itself goes, in viewport coordinates: left, top, right, bottom. */
  readonly viewport: { readonly width: number; readonly height: number; readonly dpr: number; readonly page?: readonly [number, number, number, number] };
  /** Flat [scrollerId, dx, dy, ...]: how far each scroller has moved since capture. */
  readonly scroll: Float32Array;
  /** The surfaces that can show or read something inside the viewport. */
  readonly surfaces: readonly SurfaceFrame[];
  /** Where the other visible surfaces are, so items captured for them are anchored on time. */
  readonly offscreen: readonly SurfacePlace[];
}

/** Where a surface is, without what it shows. */
export type SurfacePlace = Pick<SurfaceFrame, "id" | "screen" | "size">;

/**
 * A surface as the page posts it: `material` and `shapes` are left out while they are the ones
 * last posted for that surface since it was attached. The worker fills them in from what it kept.
 */
export type SurfaceUpdate = Omit<SurfaceFrame, "material" | "shapes"> & {
  readonly material?: Material;
  readonly shapes?: readonly Shape[];
};

/** A frame as the page posts it (see `SurfaceUpdate`). */
export interface FrameUpdate extends Omit<FrameMessage, "type" | "surfaces"> {
  readonly type: "frame";
  readonly surfaces: readonly SurfaceUpdate[];
}

/**
 * Motion a scene's surfaces can show beyond what they show at rest, so the worker links the
 * shaders for it before anyone touches them: "thumb", a switch's or slider's lifted thumb (a
 * lens without a body); "lens", a tab bar's or segmented control's lens over its body.
 */
export type PreparedMotion = "thumb" | "lens";

export type PageMessage =
  | {
      readonly type: "start";
      /** True on iOS and iPadOS: the page keeps its canvases and is sent pictures (`Picture`). */
      readonly pictures: boolean;
      readonly telemetry: boolean;
      readonly epoch?: number;
    }
  | {
      readonly type: "attach";
      readonly surface: number;
      /** Null where the page keeps it. */
      readonly canvas: OffscreenCanvas | null;
      /** The canvas is to show the surface's shadow (see `SurfaceFrame.cast`), not its glass. */
      readonly cast?: boolean;
    }
  | { readonly type: "detach"; readonly surface: number }
  | { readonly type: "display"; readonly patch: DisplayListPatch }
  | FrameUpdate
  /** Whether anyone reads the worker's counters; it counts nothing while nobody does. */
  | { readonly type: "telemetry"; readonly enabled: boolean }
  /** What the scene's surfaces can show (replaces what was said before). */
  | { readonly type: "prepare"; readonly motion: readonly PreparedMotion[] }
  /** Clear scene state so a pooled worker can serve a new scene without recompiling shaders. */
  | { readonly type: "reset"; readonly epoch: number }
  | { readonly type: "dispose" };

/**
 * What is behind a surface, measured by the worker on the backdrop it reads, over the body's
 * box. All 0..1, on luma (Rec. 709 weights of the sRGB-encoded color). Sent when a surface is
 * redrawn and its reading moved; the page decides what to do with it (core/adapt.ts).
 */
export interface BackdropReading {
  readonly id: number;
  /** Mean luma. */
  readonly luma: number;
  /** Twice the standard deviation of luma: 0 over a flat color, near 1 over black text on white. */
  readonly contrast: number;
  /** Share of the area brighter than 0.6 luma. */
  readonly bright: number;
  /**
   * Fine detail: the mean luma step between points 1.5 px apart, doubled. Near 0 over flat
   * color and soft photos, higher over running text.
   */
  readonly detail: number;
}

/**
 * What a frame draws, for the page to put on its canvases itself (iOS).
 *
 * WebKit shows a canvas that was handed to a worker by copying it for its layer: twice whenever
 * the worker draws it, and once more, for every such canvas on the page, whenever the page
 * scrolls. On an iPhone that was over half of all the work a scrolling page of glass gave the
 * whole system, and what made it hot and slow. A canvas of the page's own is painted once, with
 * the page, when it changes.
 */
export interface Picture {
  readonly bitmap: ImageBitmap;
  readonly parts: readonly PicturePart[];
}

/** A region of a picture (x, y, size) and the place in a canvas it goes to (dx, dy). */
export interface PicturePart {
  /** Whose canvas, and which of them: see the `attach` message. */
  readonly surface: number;
  readonly cast: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly dx: number;
  readonly dy: number;
  /** The canvas's size; a part smaller than it leaves the rest as it was. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

export type WorkerMessage =
  | { readonly type: "lost"; readonly epoch?: number }
  | { readonly type: "ready"; readonly epoch?: number }
  | {
      readonly type: "backdrop";
      readonly readings: readonly BackdropReading[];
      readonly epoch?: number;
    }
  | {
      readonly type: "presented";
      readonly sequence: number;
      readonly at: number;
      readonly redrawn?: readonly number[];
      readonly pictures?: readonly Picture[];
      readonly epoch?: number;
    }
  | { readonly type: "telemetry"; readonly counters: TelemetryCounters; readonly epoch?: number }
  | { readonly type: "error"; readonly message: string; readonly epoch?: number };

/** Counts and summed milliseconds since the last report, keyed by counter name. */
export type TelemetryCounters = Readonly<
  Record<string, { readonly count: number; readonly ms: number }>
>;
