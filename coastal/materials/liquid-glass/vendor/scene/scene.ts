/**
 * The glass scene: owns the render worker's client, the DOM capture, telemetry and the frame
 * loop, and turns the app's glass elements into one `frame` message per tick.
 *
 * A frame: run motion callbacks (they may write styles), then read: measure the surfaces that
 * might have moved, flush pending capture patches, read scroll offsets; then post one message.
 * Layout is never written between the reads and the post; canvas placement changes are applied
 * after posting.
 */

import type {
  Appearance,
  BackdropReading,
  Material,
  MaterialKind,
  PreparedMotion,
  Radii,
  Rect,
  Rgba,
  Shape,
  SurfacePlace,
  SurfaceUpdate,
} from "../protocol";
import type { Capture, CaptureHost } from "../capture";
import { parseColor, resolveColor } from "../core/color";
import {
  adaptMaterial,
  combineLevels,
  hear,
  settle,
  type AdaptState,
  initialAdapt,
  isSmall,
  mixMaterials,
  readingLevels,
  stepAdapt,
  tintTone,
  TONE_FADE_S,
} from "../core/adapt";
import { materialReach, reflectionFrostOf, resolveMaterial, tuneMaterial } from "../core/material";
import type { OpticalTuning, TintAmount } from "../core/material";
import type { RadiusSpec } from "../core/geometry";
import { capsuleRadii, fromDomRect, resolveRadii } from "../core/geometry";
import type { RenderClient } from "../render/client";
import { createActivity } from "./activity";
import { createAhead } from "./ahead";
import { FIXED, VIEWPORT } from "../capture/frames";
import { isRevealStyle, panelBoxes, panelChildBox } from "./ios/panel";
import { supportsIOSPacing, isAppleTouchDevice, showsFromElement } from "./ios/detect";
import { createDragPad } from "./ios/drag-pad";
import type { DragPad, DragPadHandlers } from "./ios/drag-pad";
import { createGlide, inlineGlide } from "./ios/glide";
import type { GlidePlan, GlideStyle } from "./ios/glide";
import { createDisplayRate } from "./ios/rate";
import { createRoomWatch, restingRoom, room } from "./ios/room";
import type { RoomWatch } from "./ios/room";
import { whenCalm } from "./calm";
import { RESERVE_AFTER_MS, onlyHeld } from "./reserve";
import { createPacer } from "./pacer";
import { cardsHeld, tellStop } from "./cards";
import { createReturns, glassPossible } from "./returns";
import { rankAll, stillRanked, transformOnlyChange, type Ranking } from "./stacking";
import { freshClass, injectStyles, internalScroll } from "./styles";
import {
  canvasGeometry,
  clipsContent,
  computedRadii,
  createSurfaceCanvas,
  deliveredBox,
  isSurfaceVisible,
  opacityProduct,
  placeCanvas,
  reachesViewport,
  resetSiblingStyles,
  siblingStyles,
} from "./surface";
import type { Bleed, CanvasHost } from "./surface";
import { TelemetryCounter, createTelemetry } from "./telemetry";
import { RESTING_ANGLE, approachAngle, lightAngle, subscribeLight } from "./light";
import type { Telemetry } from "./telemetry";

export interface GlassSceneOptions {
  /** Coast preview experiment. Default keeps the upstream presentation path. */
  readonly presentation?: "direct";
  /** Coast: false when nothing in the page has a `:hover` style, so what a pointer passes is not read again. */
  readonly hoverStyles?: false;
  /** The element whose content glass refracts. Default: `document.body`. */
  readonly root?: HTMLElement;
  /** Default material for surfaces. Default: "regular". */
  readonly material?: MaterialKind;
  /** Default: follows `prefers-color-scheme`. */
  readonly appearance?: Appearance | "auto";
  /**
   * How tinted regular glass is: "clear" shows more of what is behind, "tinted" frosts it more, or a
   * number from 0 (clear) to 1 (tinted). Default: "default" (0.5). Clear
   * glass (`material: "clear"`, meant for controls over media) doesn't change with it.
   */
  readonly tintAmount?: TintAmount;
  /**
   * CSS color drawn where the page is transparent (an app over a see-through window).
   * Default: the first opaque background from the root up, else white or black by appearance.
   */
  readonly backdrop?: string;
  /** Coast: hears when the engine starts to run and when it goes to rest. */
  readonly onRunning?: (running: boolean) => void;
  /** Count frames and timings and report them to `telemetry.subscribe`. Default: false. */
  readonly telemetry?: boolean;
  /**
   * Adapt glass to what is behind it: small regular glass flips between
   * light and dark, shadows deepen over text, clear glass dims bright content, and each surface
   * reports the tone its labels should take (`data-lg-tone`, `onTone`). Default: true.
   */
  readonly adaptive?: boolean;
  /** Adapt shade, dimming, shadow and label tone. Default: true when adaptive is enabled. */
  readonly adaptiveTint?: boolean;
  /** Add adaptive frost to clear glass. Does not disable the chosen material's base frost. */
  readonly adaptiveBlur?: boolean;
  /**
   * Every surface's default for `specular`: highlights that follow the pointer, or the device's
   * tilt. Default: false.
   */
  readonly specular?: boolean;
}

export interface SurfaceOptions {
  /** Optional Coast preview overrides; absent in the upstream preset. */
  readonly optics?: OpticalTuning;
  /** Corners: "capsule", one radius, or each corner. Default: the element's border-radius. */
  readonly radius?: RadiusSpec;
  /**
   * How the corners curve, for the body and every shape on the surface that doesn't set its own:
   * 0 for circular arcs, 1 for continuous corners. Default: 1.
   */
  readonly smoothing?: number;
  /** Default: the scene's material. */
  readonly material?: MaterialKind;
  /** CSS color laid over the glass; alpha is its strength. */
  readonly tint?: string | null;
  /**
   * Draw the surface's own text and icons in the glass (their DOM copies turn transparent), so
   * a lens passing over them magnifies them. Default: false.
   */
  readonly labelsInGlass?: boolean;
  /**
   * How far the canvas reaches outside the element on each side, px. Default: room for the
   * material's shadow, plus `overhang`, plus the ring of a `lensHeight` lens.
   */
  readonly bleed?: number;
  /** How far shapes may reach outside the element (press growth, a lifted lens), px. */
  readonly overhang?: number;
  /** Room above and below instead of the all-around `overhang`, px. */
  readonly overhangY?: number;
  /** The height of the tallest lifted lens the surface shows, so its shadow ring fits. */
  readonly lensHeight?: number;
  /** Glass floating above content (menus, popovers, dialogs): panel look and deeper shadow. */
  readonly floating?: boolean;
  /**
   * Light or dark glass for this surface whatever the scene's appearance (a media viewer that
   * is always dark). Default: the scene's.
   */
  readonly appearance?: Appearance;
  /**
   * Draw the element's own box as glass. Turn off for surfaces that only show extra shapes
   * (a thumb's lens). Default: true.
   */
  readonly body?: boolean;
  /** Adapt to what is behind (see the scene's `adaptive`). Default: the scene's. */
  readonly adaptive?: boolean;
  /** Coast: it adapts, and the words on it keep the tone of its appearance all the same. */
  readonly keepsTone?: boolean;
  /** 0..1: the shadow moving from resting glass's towards floating glass's (see material). */
  readonly shadowLift?: number;
  /**
   * Highlights along the rim that follow the pointer, or the device's tilt where the browser
   * reports it. Default: false.
   */
  readonly specular?: boolean;
  /** The shadow will lift (a menu's button): keep room for a floating shadow from the start. */
  readonly liftable?: boolean;
  /**
   * Keep the canvas in place when a folding surface switches to its smaller resting box.
   */
  readonly steady?: boolean;
  /**
   * Coast: the page draws this one, and the glass above it has to see it the same. It is never shown, only drawn into what
   * that glass sees. Gives how much of its body there is, 0 to 1; what stands on it stays whole.
   */
  readonly unshown?: () => number;
}

/**
 * The tone of a surface's glass as resolved against what is behind it: "dark" glass wants light
 * labels, "light" glass dark ones. Small regular glass flips with its backdrop; large regular
 * glass keeps its appearance; clear glass carries light labels except over flat light content.
 */
export type GlassTone = Appearance;

export interface GlassSurfaceHandle {
  readonly id: number;
  readonly element: HTMLElement;
  /** The element's size before transforms, as last measured. */
  readonly size: { readonly width: number; readonly height: number };
  /** The body's resolved corners at its current size. */
  readonly radii: Radii;
  /** How the corners curve (see `SurfaceOptions.smoothing`). */
  readonly smoothing: number;
  /**
   * The tone labels on this surface should take, resolved against what is behind it. Also on
   * the element as `data-lg-tone`, which the library's styles use for the default label color.
   */
  readonly tone: GlassTone;
  /** Called whenever `tone` changes. Returns a function that stops listening. */
  onTone(listener: (tone: GlassTone) => void): () => void;
  /**
   * Extra shapes (lens, pill, thumb) in the surface's px, replacing those previously set under
   * the same `layer`. A shape with role "body" replaces the default body.
   */
  setShapes(shapes: readonly Shape[], layer?: string): void;
  update(options: SurfaceOptions): void;
  remove(): void;
}

export interface GlassScene {
  readonly root: HTMLElement;
  readonly telemetry: Telemetry;
  readonly material: MaterialKind;
  readonly appearance: Appearance;
  /** Whether the person asked for reduced motion. */
  readonly reducedMotion: boolean;
  /** Whether input can come from 120 Hz controllers (iOS, iPadOS). */
  readonly controllers: boolean;
  /** Why glass is unavailable, once the renderer has failed (surfaces then fall back to CSS). */
  readonly error: string | null;
  /** Coast: no glass is shown right now although there should be. It comes back by itself, see `createReturns`. */
  readonly away: boolean;
  /** Coast: hears `away` now and whenever it changes. Gives back how to stop. */
  onAway(listener: (away: boolean) => void): () => void;
  /** Coast: whether the engine is loaded and off, since no surface has anything to draw. */
  readonly resting: boolean;
  addSurface(element: HTMLElement, options?: SurfaceOptions): GlassSurfaceHandle;
  surfaceOf(element: Element): GlassSurfaceHandle | null;
  /**
   * Run `callback` every frame, before surfaces are measured; it may write styles. Return true
   * while still moving, which keeps frames coming. Returns a function that stops it.
   * Pass `{ movesLayout: false }` for shape-only animations that do not change any surface's DOM
   * box, so the scene skips re-measuring every other surface on screen each frame.
   */
  animate(
    callback: (now: number, dt: number) => boolean,
    options?: { readonly movesLayout?: boolean },
  ): () => void;
  /**
   * Feed a canvas or video element's frames live. Returns a stop function.
   * Coast: `paint` brings a canvas up to date. It is called before each drawing of the glass, and says with `drew` when it drew.
   */
  addSource(element: HTMLCanvasElement | HTMLVideoElement, paint?: () => void): () => void;
  /** Recapture an element's subtree (or everything) before the next frame. */
  invalidate(element?: Element): void;
  /** Draw a frame soon (something changed that the scene can't see). */
  requestFrame(): void;
  /** Present glass for these just-updated overflow scrollers in the caller's task.
   * Synchronous only for direct rendering; never intercepts native input by itself. */
  syncScroll(elements: readonly Element[]): void;
  /**
   * Whether surfaces may have moved since the last frame: a scroll, a resize, a change to the
   * page, an animation that moves glass, or motion still running. Read it from `animate`
   * callbacks: glass placed from the layout only needs to read the layout again then.
   */
  readonly layoutChanged: boolean;
  /**
   * The number of the frame being prepared, and of the newest one on screen for a surface's
   * element (-1 while its canvas waits for a new size). Content moved along with shapes follows
   * `shown`, so it keeps to the glass however far that trails the page.
   */
  frameOf(element: HTMLElement): { readonly next: number; readonly shown: number };
  /**
   * Write motion styles from an `animate` callback. Styles are set inline immediately.
   * With `plan`, the rest of the motion if nothing else happens, iOS plays it in the
   * compositor at the display's rate instead of the page's. Layout reads during playback
   * see the displayed pose. Keep geometry that drives shapes separately. Pass null to
   * cancel playback without clearing the inline styles.
   */
  glide(element: HTMLElement, style: GlideStyle | null, plan?: GlidePlan): void;
  /**
   * Resolves once every visible surface's glass is on screen and settled: the engine has loaded,
   * the capture holds everything under glass, adaptive glass has heard what is behind it, nothing
   * is moving, and the frame showing all of that has been presented. Resolves at once when glass
   * is unavailable (surfaces show their fallback) or the scene is gone. An app can keep its window
   * hidden until then, so the glass is there in its first frame; glass that keeps moving (a CSS
   * animation under it) never settles, so wait for it with a limit.
   */
  drawn(): Promise<void>;
  configure(options: Omit<GlassSceneOptions, "root">): void;
  /**
   * Lay an invisible endless scroller over `host` that reports touch drags at the display's
   * rate. Null where controllers aren't used (anything but iOS): use pointer events there.
   */
  createDragPad(host: HTMLElement, handlers: DragPadHandlers): DragPad | null;
  destroy(): void;
}

/** Corner smoothing as given, in 0..1; continuous (1) when not given. */
const smoothingOf = (smoothing: number | undefined): number =>
  smoothing === undefined || !Number.isFinite(smoothing) ? 1 : Math.min(1, Math.max(0, smoothing));

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface SurfaceRecord {
  readonly id: number;
  readonly element: HTMLElement;
  /** Where its glass is drawn. */
  canvas: HTMLCanvasElement;
  readonly options: {
    radius: RadiusSpec | null;
    smoothing: number;
    material: MaterialKind | null;
    /** As given: a CSS color, maybe with `var()`s, resolved on the element every frame. */
    tint: string | null;
    labelsInGlass: boolean;
    bleed: number | null;
    overhang: number;
    overhangY: number | undefined;
    lensHeight: number;
    floating: boolean;
    appearance: Appearance | null;
    body: boolean;
    adaptive: boolean | null;
    keepsTone: boolean;
    shadowLift: number;
    specular: boolean | null;
    steady: boolean;
    unshown?: () => number;
    optics?: OpticalTuning;
  };
  /** The specular highlights' axis now, easing towards the light. */
  lightAngle: number;
  /** The material with the highlights' axis, kept while neither it nor the axis changes. */
  specular: { readonly base: Material; readonly material: Material } | null;
  /**
   * The material and shapes the worker holds for this surface (posted last). Both are replaced,
   * never changed, so a frame leaves out the ones that are still the same objects.
   */
  sentMaterial: Material | null;
  sentShapes: readonly Shape[] | null;
  /** The shadow has lifted towards a floating one at least once; its room is kept. */
  lifted?: boolean;
  /** Adapting to the backdrop: readings, the resolved tone and the flip in progress. */
  adapt: AdaptState;
  /** The tone last written to `data-lg-tone`. */
  tone: Appearance;
  /**
   * The adapting glass whose tone and flip this surface follows (this frame): the glass it sits
   * on, or the largest glass of the group it adapts with.
   */
  adaptParent: SurfaceRecord | null;
  /** Whether its labels are fading to a new tone (`data-lg-fading` is set). */
  fading: boolean;
  readonly toneListeners: Set<(tone: Appearance) => void>;
  readonly layers: Map<string, readonly Shape[]>;
  shapes: readonly Shape[] | null;
  cssRadii: Radii | null;
  /**
   * Its computed position or overflow may have changed (it was added, resized, restyled, or
   * something above it was): where its canvas lives is read again at the next measure.
   */
  styleDirty: boolean;
  /** The nearest surface element above it, as of the last ranking (see `ranksDirty`). */
  surfaceParent: SurfaceRecord | null;
  /** Coast: it stands in something marked `data-lg-still`, so it does not follow a film behind it. */
  still: boolean;
  /** Coast: what holds this glass with everything under it (`data-lg-rides`). When that lifts or gives, the glass looks the same all the while. */
  readonly rides: HTMLElement | null;
  /** Coast: the opacity last sent. */
  sentOpacity: number;
  radii: Radii;
  size: { width: number; height: number };
  border: { left: number; top: number };
  screen: Rect;
  /** NaN while unread: off screen it isn't needed (see `culled`). */
  opacity: number;
  visible: boolean;
  /** Visible but off screen in the last frame: the worker wasn't told about it. */
  culled: boolean;
  measured: boolean;
  material: Material | null;
  materialKey: string;
  /** What `materialKey` was last built from: when none of it changed, neither did the key. */
  readonly materialInputs: MaterialInputs;
  /** Cached tint color and tone, re-evaluated per frame only when the CSS string is dynamic. */
  readonly tintCache: {
    raw: string | null;
    dynamic: boolean;
    rgba: Rgba | null;
    tone: Appearance | null;
    frame: number;
  };
  /** How far the surface draws past its border box: shadow, overhanging shapes. */
  reach: number;
  reachY: number;
  /** The same without the shadow, for a canvas whose shadow is on another. */
  glassReach: number;
  glassReachY: number;
  /** The reach per side, trimmed where it would make the page scroll further. */
  bleed: Bleed;
  /** The bleed the canvas was last placed with: its box may reach the viewport with it. */
  placedBleed: Bleed;
  /** The canvas it keeps after getting smaller, as a bleed (see `SurfaceOptions.steady`). */
  room: Bleed | null;
  /** The canvas under it with only its shadow, on iOS (see `SurfaceFrame.cast`). */
  cast: { readonly canvas: HTMLCanvasElement; bleed: Bleed; room: Bleed | null } | null;
  /**
   * On iOS, the canvas is to be shown or hidden together with the picture of this frame, in which
   * other glass takes over from it or hands back: sooner or later than that, both would be on
   * screen for a moment, or neither, or the canvas with what was on it long ago.
   */
  turn: { readonly shown: boolean; readonly frame: number } | null;
  /** Whether its canvas needs its full room on iOS. */
  readonly watch: RoomWatch;
  host: CanvasHost;
  /** A sibling canvas's place in the containing block it shares with the surface. */
  offset: { left: number; top: number };
  /** The surface's computed style, kept while its canvas is a sibling (it mirrors it). */
  style: CSSStyleDeclaration | null;
  /** Its live computed style (CSSOM keeps it current), fetched once while it is connected. */
  computedStyle: CSSStyleDeclaration | null;
  /** The `visibilityEpoch` its hidden ancestors were last checked at (see `measure`). */
  visibilityChecked: number;
  /** Where the canvas was last placed, or null when it is to be placed and shown afresh. */
  placed: CanvasPlace | null;
  /**
   * A new size or place for the canvas, waiting for the worker to present the frame drawn at it:
   * written earlier, the browser would stretch the last frame into the new box for a frame or
   * two (a menu's first open, a shadow growing).
   */
  pendingGeometry: {
    boxes: {
      /** The canvas's pixels when the frame for this box has arrived. */
      readonly pixels: { readonly width: number; readonly height: number };
      /** That frame. */
      readonly frame: number;
      readonly box: SurfaceBox;
    }[];
    polls: number;
  } | null;
  enterFrom: number;
  enterPolls: number;
  labelsShown: boolean;
  /** First frame with the requested label mode, for synchronizing the native labels. */
  labelsFrom: number;
  /** Animation frames since the worker showed that one (see `LABELS_OVERLAP`). */
  labelsPolls: number;
  rank: number;
  handle: GlassSurfaceHandle;
}

/** Everything a surface's material key is made of, as read (see `materialOf`). */
interface MaterialInputs {
  kind: MaterialKind | null;
  tintAmount: TintAmount | undefined;
  look: Appearance | null;
  width: number;
  height: number;
  tint: Rgba | null;
  floating: boolean;
  exiting: boolean;
  flipping: boolean;
  mix: number;
  levels: { luma: number; contrast: number; bright: number; detail: number } | null;
  tone: Appearance | null;
  adapts: boolean;
  labels: number;
  shadowLift: number;
  optics?: OpticalTuning;
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Where a surface's canvas is, and the one for its shadow. */
interface SurfaceBox extends Box {
  readonly cast: Box | null;
}

interface CanvasPlace {
  readonly host: CanvasHost;
  readonly box: SurfaceBox;
  readonly mirrored: ReturnType<typeof siblingStyles> | null;
}

const sameTint = (a: Rgba | null, b: Rgba | null): boolean =>
  a === b ||
  (a !== null && b !== null && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]);

const sameMirror = (
  a: ReturnType<typeof siblingStyles> | null,
  b: ReturnType<typeof siblingStyles> | null,
): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.position === b.position &&
    a.zIndex === b.zIndex &&
    a.transform === b.transform &&
    a.transformOrigin === b.transformOrigin &&
    a.opacity === b.opacity &&
    a.visibility === b.visibility);

/** Coast: `data-lg-sheet` on a page that covers another, or is covered, for as long as that takes. */
const sheetOf = (element: Element): { sheet?: string } => {
  const sheet = element.closest('[data-lg-sheet]')?.getAttribute('data-lg-sheet');
  return sheet ? { sheet } : {};
};

/** Coast: `data-lg-apart` on something that stands by itself beside others like it, a card in a row. */
const standing = new WeakMap<Element, number>();
let stands = 0;
const apartOf = (element: Element): { apart?: number } => {
  const one = element.closest('[data-lg-apart]');
  if (!one) return {};
  let apart = standing.get(one);
  if (apart === undefined) standing.set(one, (apart = ++stands));
  return { apart };
};

const sameBox = (a: Box | null, b: Box | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

const sameBoxes = (a: SurfaceBox | null, b: SurfaceBox): boolean =>
  a !== null && sameBox(a, b) && sameBox(a.cast, b.cast);

const movedBox = <B extends Box | null>(box: B, dx: number, dy: number): B =>
  box && { ...box, left: box.left + dx, top: box.top + dy };

const movedBoxes = (box: SurfaceBox, dx: number, dy: number): SurfaceBox => ({
  ...movedBox(box, dx, dy),
  cast: movedBox(box.cast, dx, dy),
});

const writeBox = (canvas: HTMLCanvasElement, box: Box): void => {
  canvas.style.left = `${box.left}px`;
  canvas.style.top = `${box.top}px`;
  canvas.style.width = `${box.width}px`;
  canvas.style.height = `${box.height}px`;
};

const writeBoxes = (record: SurfaceRecord, box: SurfaceBox): void => {
  writeBox(record.canvas, box);
  if (record.cast && box.cast) writeBox(record.cast.canvas, box.cast);
};

const addBleed = (a: Bleed, b: Bleed): Bleed => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
  a[3] + b[3],
];

const capBleed = (bleed: Bleed, x: number, y: number): Bleed => [
  Math.min(bleed[0], y),
  Math.min(bleed[1], x),
  Math.min(bleed[2], y),
  Math.min(bleed[3], x),
];

/** Coast: a 2D canvas of fewer device px than this is not on the graphics card in Firefox. */
const CARD_PX = 128 * 128;

/**
 * Coast: `bleed` with so much more room that Firefox keeps the canvas on the card. Drawing on a small one waits for the
 * card and takes the picture it is drawn from off it too, so one badge slowed all glass down. The room goes to the left
 * and over the top, where a canvas never makes a page or a row scroll further.
 */
export const cardRoom = (bleed: Bleed, size: { readonly width: number; readonly height: number }, dpr: number): Bleed => {
  const width = size.width + bleed[1] + bleed[3];
  const height = size.height + bleed[0] + bleed[2];
  const least = CARD_PX / (dpr * dpr);
  if (width * height >= least || width <= 0 || height <= 0) return bleed;
  const more = Math.ceil((Math.sqrt((width - height) ** 2 + 4 * least) - width - height) / 2);
  return [bleed[0] + more, bleed[1], bleed[2], bleed[3] + more];
};

/** The room a canvas keeps, if it is enough. Offsets are whole px, so it can be a pixel off. */
const enough = (room: Bleed | null, bleed: Bleed): Bleed | null =>
  room?.every((side, i) => side >= bleed[i]! - 1) ? room : null;

/** The canvas keeps its place on the page while its surface changes by `sides`. */
const keepRoom = (record: SurfaceRecord, sides: Bleed): void => {
  record.room = addBleed(record.room ?? record.placedBleed, sides);
  const { cast } = record;
  if (cast) cast.room = addBleed(cast.room ?? cast.bleed, sides);
};

const showCanvases = (record: SurfaceRecord, shown: boolean): void => {
  const display = shown ? "" : "none";
  record.canvas.style.display = display;
  if (record.cast) record.cast.canvas.style.display = display;
};

const removeCanvases = (record: SurfaceRecord): void => {
  record.canvas.remove();
  record.cast?.canvas.remove();
  record.cast = null;
};

/** A shadow that reaches less than this past the glass, px, stays on the glass's own canvas. */
const CAST_WORTH_PX = 16;

/** Zero-size rect handed to capture for hidden surfaces so it skips them without reading DOM. */
const HIDDEN_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };

/** Given to `isSurfaceVisible` in place of an element: only the surface's own style is checked. */
const OWN_STYLE_ONLY = {};

/** Opacity is read before the capture's flush unless the surface is this far off screen (px). */
const OPACITY_DEFER_PX = 300;

/**
 * Animation frames a bar keeps its own labels on a phone after the worker says the glass shows
 * them: its picture can take some 50 ms more to reach the screen, and without either the labels
 * blink. The two lie exactly over each other.
 */
const LABELS_OVERLAP = 7;

/**
 * Glass this close (CSS px) to other glass of the same material adapts with it as one group: a
 * bar and the buttons beside it take one tone and one dimming from what is behind all of them,
 * as controls in one place on a screen should. Alone, each would follow its own small patch of
 * the content and the row would break up into light and dark pieces.
 */
const ADAPT_GROUP_GAP = 24;

/** Keep drawing this long after the page last scrolled, so a fling's last frames aren't missed. */
const coastMs = 120;

const transparent = (color: Rgba | null) => !color || color[3] === 0;
const DYNAMIC_COLOR = /var\(|currentcolor|light-dark\(|color-mix\(/i;

interface MediaQueryLike {
  readonly matches: boolean;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

/**
 * Popups whose stylesheet keeps their own preview until the first glass frame: a background on
 * the inner clip that follows the open motion's shape. The CSS fallback body would instead paint
 * (and backdrop-blur) the whole final rect on the frames before glass, at the busiest moment.
 */
const OWN_PREVIEW = "[data-lg-menu-popup],[data-lg-popover],[data-lg-dialog-popup]";

/** Frames from one new control of an opening panel to the next, on iOS. */
const ENTER_EVERY = 3;
/** Coast: how long the engine stays once nothing needs it, so that a sheet of glass that comes and goes does not start it anew each time. */
const REST_AFTER_MS = 1000;
/** Coast: how long the page may take to let glass that was away come up again. */
const BACK_MS = 1000;
/** Coast: as good as nothing of a body, less than a step of the 8 bits a pixel holds. */
const LEAST_BODY = 0.001;

/** Whether a surface shows the CSS fallback body while waiting for its first glass frame. */
export const previewsFallback = (element: Element, body: boolean): boolean =>
  body && !element.matches(OWN_PREVIEW);

const FALLBACK_MEDIA: MediaQueryLike = { matches: false };

const safeMatchMedia = (query: string): MediaQueryLike =>
  typeof matchMedia === "function" ? (matchMedia(query) ?? FALLBACK_MEDIA) : FALLBACK_MEDIA;

/** The tone a surface's tint calls for; its variables resolve against the surface's element. */
const tintToneOf = (
  tint: string | null,
  element: Element,
  computed?: CSSStyleDeclaration | null,
): Appearance | null =>
  tint ? tintTone(resolveColor(tint, element, computed ?? undefined)) : null;

/** Cached engine modules once loaded, so later scenes start synchronously without a microtask hop. */
let loadedModules: {
  createRenderClient: typeof import("../render/client").createRenderClient;
  createCapture: typeof import("../capture").createCapture;
} | null = null;

export function primeEngineModules(
  createRenderClient: typeof import("../render/client").createRenderClient,
  createCapture: typeof import("../capture").createCapture,
): void {
  loadedModules = { createRenderClient, createCapture };
}

export function createGlassScene(options: GlassSceneOptions = {}): GlassScene {
  const root = options.root ?? document.body;
  const doc = root.ownerDocument;
  injectStyles(doc);

  const gesture = supportsIOSPacing();
  const telemetry = createTelemetry({ enabled: options.telemetry ?? false });
  telemetry.mark("liquid-glass:scene");

  const colorScheme = safeMatchMedia("(prefers-color-scheme: dark)");
  const motionQuery = safeMatchMedia("(prefers-reduced-motion: reduce)");
  const touchQuery = safeMatchMedia("(pointer: coarse)");
  let appearanceOption = options.appearance ?? "auto";
  let material: MaterialKind = options.material ?? "regular";
  let tintAmount: TintAmount | undefined = options.tintAmount;
  let backdropOption = options.backdrop;
  let adaptiveOption = options.adaptive ?? true;
  let adaptiveTint = options.adaptiveTint ?? true;
  let adaptiveBlur = options.adaptiveBlur ?? true;
  let specularOption = options.specular ?? false;
  const specularOf = (record: SurfaceRecord): boolean =>
    !Number.isFinite(record.options.optics?.lightAngle) && (record.options.specular ?? specularOption);
  const appearance = (): Appearance =>
    appearanceOption === "auto" ? (colorScheme.matches ? "dark" : "light") : appearanceOption;

  const lookOf = (record: SurfaceRecord): Appearance => record.options.appearance ?? appearance();
  // Keep measuring with both channels off so either can resume without moving the glass.
  const adaptsOf = (record: SurfaceRecord): boolean => record.options.adaptive ?? adaptiveOption;
  const metersBackdrop = (record: SurfaceRecord): boolean =>
    adaptiveTint || (adaptiveBlur && (record.options.material ?? material) === "clear");
  /**
   * Whether a surface flips its tone. Tinted glass keeps its color (its label is drawn for that
   * color), a pinned appearance is pinned, and surfaces without a body (a thumb's lens) have
   * nothing to measure.
   */
  const flipsOf = (record: SurfaceRecord): boolean =>
    adaptiveTint &&
    (record.options.material ?? material) === "regular" &&
    record.options.appearance === null &&
    record.options.tint === null &&
    record.options.body &&
    isSmall(record.size.width, record.size.height, record.options.floating);
  /** Frame counter for dynamic tint caching (re-resolved at most once per frame per surface). */
  let tintFrame = 0;
  const resolvedTintOf = (
    record: SurfaceRecord,
  ): { readonly rgba: Rgba | null; readonly tone: Appearance | null } => {
    const raw = record.options.tint;
    const cache = record.tintCache;
    if (!raw) {
      if (cache.raw !== null) {
        cache.raw = null;
        cache.dynamic = false;
        cache.rgba = null;
        cache.tone = null;
      }
      return cache;
    }
    if (cache.raw === raw && (!cache.dynamic || cache.frame === tintFrame)) return cache;
    const dynamic = DYNAMIC_COLOR.test(raw);
    const rgba = resolveColor(raw, record.element, record.computedStyle ?? undefined);
    cache.raw = raw;
    cache.dynamic = dynamic;
    cache.rgba = rgba;
    cache.tone = tintTone(rgba);
    cache.frame = tintFrame;
    return cache;
  };
  /**
   * How a surface adapts: its material kind, the appearance it would have, whether it flips and
   * the tone its tint calls for.
   */
  const adaptInputOf = (record: SurfaceRecord) => ({
    kind: record.options.material ?? material,
    appearance: lookOf(record),
    flips: flipsOf(record),
    adaptiveTint: adaptiveTint && !record.options.keepsTone,
    tintTone: resolvedTintOf(record).tone,
  });

  /** The backdrop the current capture was started with. */
  let capturedBackdrop: Rgba | null = null;
  /**
   * The backdrop travels with every patch, so a new one means the capture starts over. It is
   * checked every frame because it can come from a theme variable or the root's background,
   * which change without the scene being told (a theme switch).
   */
  const restartCaptureIfBackdropChanged = (force = false) => {
    if (error || destroyed || !capture || !createCapture) return;
    const next = backdrop();
    const same =
      capturedBackdrop && next.every((value, index) => value === capturedBackdrop?.[index]);
    if (same && !force) return;
    capturedBackdrop = next;
    capture.destroy();
    capture = createCapture(root, host, { backdrop: next, hoverStyles: options.hoverStyles, onCard });
  };

  /**
   * The root and its ancestors as `backdrop` last walked them, each with its live computed style
   * and its background color as last read and parsed: the colors are read every frame, but only
   * a changed one is parsed again.
   */
  const backdropChain: {
    node: Element;
    style: CSSStyleDeclaration;
    text: string;
    color: Rgba | null;
  }[] = [];
  /** `backdropOption` as parsed, while it has nothing in it that changes with the page. */
  let staticBackdrop: { readonly option: string; readonly color: Rgba | null } | null = null;
  const backdrop = (): Rgba => {
    let given: Rgba | null = null;
    if (backdropOption && staticBackdrop?.option === backdropOption) given = staticBackdrop.color;
    else if (backdropOption) {
      given = resolveColor(backdropOption, root);
      if (!DYNAMIC_COLOR.test(backdropOption))
        staticBackdrop = { option: backdropOption, color: given };
    }
    if (given) return given;
    let index = 0;
    for (let node: Element | null = root; node; node = node.parentElement, index += 1) {
      let entry = backdropChain[index];
      if (entry?.node !== node) {
        backdropChain.length = index;
        entry = { node, style: getComputedStyle(node), text: "", color: null };
        backdropChain.push(entry);
      }
      const text = entry.style.backgroundColor;
      if (text !== entry.text) {
        entry.text = text;
        entry.color = parseColor(text);
      }
      const color = entry.color;
      if (color && !transparent(color)) return color;
    }
    return appearance() === "dark" ? [0, 0, 0, 1] : [1, 1, 1, 1];
  };

  const surfaces = new Map<HTMLElement, SurfaceRecord>();
  /** Each grouped surface's group, its largest glass first (see `ADAPT_GROUP_GAP`). */
  const adaptGroups = new Map<SurfaceRecord, SurfaceRecord[]>();
  /** Scratch for `groupAdaptiveSurfaces`, kept between frames. */
  const adaptCandidates: SurfaceRecord[] = [];
  const adaptGroupList: SurfaceRecord[][] = [];

  /**
   * Group adaptive glass that sits close to glass of the same material and appearance. Glass on
   * other glass follows that glass instead, so it is left out.
   */
  const groupAdaptiveSurfaces = (parentOf: (record: SurfaceRecord) => SurfaceRecord | null) => {
    const candidates = adaptCandidates;
    candidates.length = 0;
    for (const record of surfaces.values()) {
      const { body, floating } = record.options;
      if (!record.visible || !body || floating || !adaptsOf(record) || parentOf(record)) continue;
      if (record.screen.width <= 0 || record.screen.height <= 0) continue;
      candidates.push(record);
    }
    adaptGroups.clear();
    if (candidates.length < 2) {
      candidates.length = 0;
      return;
    }
    // Swept left to right: once a surface starts further right than the gap past another's
    // right edge, it and every one after it are too far from that one.
    candidates.sort((a, b) => a.screen.x - b.screen.x);
    const groupOf = adaptGroups;
    const groups = adaptGroupList;
    const near = (a: Rect, b: Rect) =>
      Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)) <= ADAPT_GROUP_GAP &&
      Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)) <= ADAPT_GROUP_GAP;
    const sameLook = (a: SurfaceRecord, b: SurfaceRecord) =>
      (a.options.material ?? material) === (b.options.material ?? material) &&
      lookOf(a) === lookOf(b);
    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i]!;
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j]!;
        if (b.screen.x - (a.screen.x + a.screen.width) > ADAPT_GROUP_GAP) break;
        if (!sameLook(a, b) || !near(a.screen, b.screen)) continue;
        const ga = groupOf.get(a);
        const gb = groupOf.get(b);
        if (ga && gb) {
          if (ga === gb) continue;
          for (const member of gb) {
            ga.push(member);
            groupOf.set(member, ga);
          }
          gb.length = 0;
        } else if (ga) {
          ga.push(b);
          groupOf.set(b, ga);
        } else if (gb) {
          gb.push(a);
          groupOf.set(a, gb);
        } else {
          const group = [a, b];
          groups.push(group);
          groupOf.set(a, group);
          groupOf.set(b, group);
        }
      }
    }
    const area = (record: SurfaceRecord) => record.screen.width * record.screen.height;
    for (const group of groups) group.sort((a, b) => area(b) - area(a) || a.id - b.id);
    groups.length = 0;
    candidates.length = 0;
  };
  /** Registered animation callbacks mapped to whether they can move a surface's DOM layout. */
  const animations = new Map<(now: number, dt: number) => boolean, boolean>();
  const samplers = new Set<() => void>();
  let nextId = 1;
  let sequence = 0;
  let destroyed = false;
  let error: string | null = null;
  /** Coast: from the moment what was drawn is gone until the first picture after that, see `away`. */
  let missing = false;
  const awayListeners = new Set<(away: boolean) => void>();
  const setMissing = (is: boolean) => {
    if (missing === is) return;
    missing = is;
    for (const listener of awayListeners) listener(is);
  };
  let shownTimer = 0;

  // What the next frame must do.
  let dirty = true;
  let measureAll = true;
  let ranksDirty = true;
  /** Coast: the last ranking, and what had its inline style changed since. See `stillRanked`. */
  let ranking: Ranking | null = null;
  const restacked = new Set<Element>();
  /** Something adaptive grouping reads changed other than a measurement (options, appearance). */
  let groupsDirty = true;
  /** Surfaces came, went or changed what they can show (see `preparedMotion`). */
  let motionDirty = true;
  /** What the worker was last told the surfaces can show, as a key. */
  let sentMotion = "";
  let moving = false;
  /** True while an animation that can change DOM layout (not purely WebGL shapes) is moving. */
  let layoutMoving = false;
  /** From the read pass to the end of the capture's flush: measured rects are still current. */
  let rectsLive = false;
  /**
   * Bumped by whatever may hide or show a surface through its ancestors (scrolling, resizing,
   * DOM changes other than script moving glass): `measure` asks the browser again only then.
   */
  let visibilityEpoch = 0;
  /** The viewport as of the last frame, for the cheap off-screen test in `measure`. */
  let lastViewportWidth = window.innerWidth;
  let lastViewportHeight = window.innerHeight;
  let touching = false;
  let lastScrollAt = -Infinity;
  let lastScrollPollAt = -Infinity;
  let lastScroll: Float32Array = new Float32Array(0);
  // Coast: where the page will be by the next picture, and which glass rides along with it.
  const guess = createAhead();
  const rides = new WeakMap<Element, boolean>();
  const ridesPage = (element: Element) => {
    let known = rides.get(element);
    if (known === undefined) {
      known = true;
      for (let at: Element | null = element; at && known; at = at.parentElement)
        if (getComputedStyle(at).position === "fixed") known = false;
      rides.set(element, known);
    }
    return known;
  };
  /** `wants` skipped comparing scroll offsets because a full frame was coming anyway. */
  let scrollUnchecked = false;

  /** Waiting on `drawn()`, and the settled frame that releases them once it's presented. */
  const drawnWaiters: (() => void)[] = [];
  let drawnFrame = 0;
  let presentedFrame = 0;
  /** The last frame that brought a control of an opening panel (see `ENTER_EVERY`). */
  let enteredAt = -Infinity;
  const releaseDrawn = () => {
    drawnFrame = 0;
    if (!destroyed && !error) telemetry.mark("liquid-glass:drawn");
    // The worker says a frame is presented before the browser commits it; one more frame is.
    const waiters = drawnWaiters.splice(0);
    if (waiters.length) requestAnimationFrame(() => waiters.forEach((resolve) => resolve()));
  };

  // ------------------------------------------------------------------------------------------
  // Worker, capture, loop
  // ------------------------------------------------------------------------------------------

  /** Coast: whether frames of films and canvases stay on the card (see `frameOnCard`). A canvas can't be sent to a worker. */
  const onCard = options.presentation === "direct" && showsFromElement();

  // The capture and the render client (with the worker inlined in it) are most of the library's
  // weight, so they load on demand: importing the library costs a few KB, and the engine arrives
  // once a scene exists. Until then the scene keeps its state (surfaces, shapes, motion) and only
  // skips drawing; `startEngine` hands everything over when both modules are in.
  let client: RenderClient | null = null;
  let capture: Capture | null = null;
  let createCapture: typeof import("../capture").createCapture | null = null;
  // Coast: the engine rests while no surface draws anything, see `tend`.
  let engine: Parameters<typeof startEngine> | null = null;
  let restTimer = 0;
  /** Sources added before the capture exists, and the stop function each one gets from it. */
  const pendingSources = new Set<{
    element: HTMLCanvasElement | HTMLVideoElement;
    paint?: () => void;
    stop: (() => void) | null;
  }>();
  let unsubscribePresented: (() => void) | null = null;
  let unsubscribeBackdrop: (() => void) | null = null;
  const recordsById = new Map<number, SurfaceRecord>();

  const host: CaptureHost = {
    surfaceOf(element) {
      const record = element instanceof HTMLElement ? surfaces.get(element) : undefined;
      return record
        ? {
            id: record.id,
            labelsInGlass: record.options.labelsInGlass,
            body: record.options.body && !record.options.unshown,
            unshown: !!record.options.unshown,
            // 0 until ranked (a surface added since the last frame): not known.
            rank: record.rank || undefined,
            clear: !record.options.body && shapesOf(record).length === 0,
          }
        : null;
    },
    surfaces: () => surfaces.keys(),
    surfaceRect(element) {
      if (!rectsLive) return null;
      const record = element instanceof HTMLElement ? surfaces.get(element) : undefined;
      if (!record) return null;
      if (!record.visible) return HIDDEN_RECT;
      return record.measured ? record.screen : null;
    },
    scriptedAnimations: () => (root.getRootNode() === doc ? activity.scriptedAnimations() : null),
    onScrolled() {
      lastScrollAt = performance.now();
      measureAll = true;
      scene.requestFrame();
      // Native overflow moves the DOM immediately. After its capture listener
      // records the new offsets, present the direct glass in this scroll task.
      if (options.presentation === "direct") scheduleImmediateDraw();
    },
    send(patch, transfer) {
      if (client) client.display(patch, transfer);
      // Nobody will draw them: free the bitmaps now.
      else for (const upload of patch.bitmaps) upload.image.close();
    },
    requestFrame() {
      scene.requestFrame();
    },
    busy: () => moving || layoutMoving || activity.active,
    telemetry,
  };

  const startEngine = (
    createRenderClient: typeof import("../render/client").createRenderClient,
    capturing: typeof import("../capture").createCapture,
  ) => {
    // The scene may have been destroyed, or failed, while the modules were loading.
    if (destroyed || error) return;
    telemetry.mark("liquid-glass:engine");
    follow();
    createCapture = capturing;
    client = createRenderClient({
      pictures: isAppleTouchDevice(),
      telemetry,
      // Deferred: the client may fail while it is being created, before it is assigned.
      onError: (message, cause) => queueMicrotask(() => fail(message, cause)),
      onLost: () => {
        tell("taken");
        cancelGeometryPoll();
        setMissing(true);
        drawnFrame = 0;
        for (const record of surfaces.values()) {
          record.enterFrom = 0;
          record.enterPolls = 0;
          record.labelsFrom = 0;
          record.labelsShown = false;
          record.pendingGeometry = record.turn = null;
          showCanvases(record, false);
          record.placed = null;
          record.element.removeAttribute("data-lg-entered");
          record.element.removeAttribute("data-lg-labels");
          record.element.toggleAttribute(
            "data-lg-fallback",
            previewsFallback(record.element, record.options.body && !record.options.unshown),
          );
        }
      },
      onReady: () => {
        if (destroyed || error) return;
        dirty = true;
        pacer.drawNow();
      },
    });
    unsubscribePresented = client.onPresented(onPresented);
    let again: ReturnType<typeof setTimeout> | undefined;
    const unsettled = new Map<number, BackdropReading>();
    const takeReadings = (readings: readonly BackdropReading[]) => {
      telemetry.mark("liquid-glass:first-reading");
      tintFrame += 1;
      let changed = false;
      const heard = new Set<SurfaceRecord>();
      for (const reading of readings) {
        const record = recordsById.get(reading.id);
        if (!record) continue;
        record.adapt = hear(record.adapt, adaptInputOf(record), readingLevels(reading));
        heard.add(record);
      }
      // Coast: clear glass averages its readings, and one is only sent when it moved. After a single
      // change it would stop halfway, so the last ones are heard again until they have settled.
      for (const reading of readings) unsettled.set(reading.id, reading);
      for (const [id, reading] of unsettled) {
        const now = recordsById.get(id)?.adapt.heard;
        if (!now || (["luma", "contrast", "bright", "detail"] as const).every((key) => Math.abs(now[key] - reading[key]) < 0.02)) unsettled.delete(id);
      }
      if (unsettled.size) again ??= setTimeout(() => {
        again = undefined;
        if (!destroyed) takeReadings([...unsettled.values()]);
      }, 120);
      // A group acts on what all of it hears, weighted by area. Readings wobble as content moves
      // under the glass; a change nobody could see would still redraw the whole surface and its
      // shadow every frame, so `settle` drops it.
      const settled = new Set<SurfaceRecord>();
      for (const record of heard) {
        const members = adaptGroups.get(record) ?? [record];
        const levels =
          members.length === 1
            ? record.adapt.heard
            : combineLevels(
                members.flatMap((member) =>
                  member.adapt.heard
                    ? [
                        {
                          levels: member.adapt.heard,
                          weight: member.screen.width * member.screen.height,
                        },
                      ]
                    : [],
                ),
              );
        if (!levels) continue;
        for (const member of members) {
          if (settled.has(member)) continue;
          settled.add(member);
          const next = settle(member.adapt, adaptInputOf(member), levels);
          member.adapt = next.state;
          if (next.changed) changed = true;
        }
      }
      if (changed) scene.requestFrame();
    };
    unsubscribeBackdrop = client.onBackdrop(takeReadings);
    for (const record of surfaces.values()) client.attach(record.id, record.canvas);
    // The first capture walks the whole root, so invalidations made before it need no replay.
    capturedBackdrop = backdrop();
    capture = createCapture(root, host, { backdrop: capturedBackdrop, hoverStyles: options.hoverStyles, onCard });
    for (const source of pendingSources) source.stop = capture.addSource(source.element, source.paint);
    dirty = true;
    measureAll = true;
    ranksDirty = true;
    motionDirty = true;
    sentMotion = "";
    // The first frame is drawn at once: the page is laid out already, and waiting for the next
    // display frame would only show the glass a frame later.
    if (client.inFlight() < 2) pacer.drawNow();
  };

  /** Coast: whether any surface has something to draw. A clear sheet, like `Plane`, has not. */
  const anyDrawn = () => {
    for (const { options, layers } of surfaces.values()) if (!options.unshown && (options.body || options.lensHeight > 0 || layers.size)) return true;
    return false;
  };
  /** Coast: lets go of the capture and the renderer, and leaves every surface as it was before they came. */
  const stopEngine = () => {
    if (!client) return;
    mutations.disconnect();
    restacked.clear();
    ranking = null;
    ranksDirty = true;
    cancelGeometryPoll();
    capture?.destroy();
    capture = null;
    for (const source of pendingSources) source.stop = null;
    unsubscribePresented?.();
    unsubscribeBackdrop?.();
    client.dispose();
    client = null;
    drawnFrame = 0;
    // A renderer that comes back counts on from here, so nothing of the last one may pass for shown.
    presentedFrame = sequence;
    for (const record of surfaces.values()) {
      record.enterFrom = record.enterPolls = record.labelsFrom = 0;
      record.labelsShown = false;
      record.pendingGeometry = record.turn = record.placed = null;
      record.sentMaterial = record.sentShapes = null;
      record.sentOpacity = NaN;
      showCanvases(record, false);
      for (const name of ["data-lg-entered", "data-lg-labels"]) record.element.removeAttribute(name);
    }
    options.onRunning?.(false);
    releaseDrawn();
  };
  /**
   * Coast: starts the engine once there is something for it to draw, and lets it rest a second after there is nothing left.
   * What moves goes on all the same: `draw` takes its steps before it asks for a renderer.
   */
  const tend = () => {
    if (destroyed || error) return;
    if (!engine) {
      if (load && anyDrawn()) { const fetch = load; load = null; fetch(); }
      return;
    }
    if (anyDrawn()) {
      window.clearTimeout(restTimer);
      restTimer = 0;
      if (!client) {
        startEngine(...engine);
        if (client) options.onRunning?.(true);
      }
    } else if (client) restTimer ||= window.setTimeout(() => { restTimer = 0; if (!destroyed && !error && !anyDrawn()) stopEngine(); }, REST_AFTER_MS);
    else releaseDrawn();
  };
  const ready = (...modules: Parameters<typeof startEngine>) => { engine = modules; tend(); };
  /** Coast: fetches the renderer, once something has to be drawn. Where nothing is glass, nobody waits for its code or keeps it. */
  let load: (() => void) | null = null;
  /** Coast: the same, for when it could not be fetched. */
  let fetchEngine: (() => void) | null = null;

  /** Coast: once the page has settled, see `calm.ts`. */
  const drawOnceCalm = whenCalm(() => {
    if (destroyed || error || !dirty || !client || !capture) return;
    if (client.inFlight() < 2) pacer.drawWithPage();
  });
  const scheduleImmediateDraw = () => {
    if (!destroyed && !error) drawOnceCalm();
  };

  // Content moved by script is painted with the page, unevenly there: the compositor plays it back.
  const glide =
    gesture && doc.defaultView
      ? createGlide(doc.defaultView, (element) => {
          if (destroyed || error || element.closest("[data-lg-ignore]")) return;
          measureAll = true;
          scene.invalidate(element);
        })
      : inlineGlide;
  /** The time of the tick whose motion is being stepped, NaN between ticks. */
  let motionAt = NaN;
  // A scroll-driven animation of a non-composited property: keeps WebKit sending fresh scroll
  // positions to the main thread while the URL bar resizes.
  const fresh = gesture ? doc.createElement("div") : null;
  if (fresh) {
    fresh.className = freshClass;
    fresh.setAttribute("aria-hidden", "true");
    fresh.setAttribute("data-lg-ignore", "");
    doc.body.append(fresh);
  }
  const rate = gesture ? createDisplayRate(doc.body) : null;

  const activity = createActivity(doc, () => {
    measureAll = true;
    scene.requestFrame();
  });

  const pacer = createPacer({
    gesture,
    telemetry,
    sample() {
      for (const read of samplers) read();
      if (client) capture?.paintSources();
    },
    wants(now) {
      // Input and spring motion still drive real DOM controls without a renderer.
      if (error) return { draw: dirty || moving, awake: touching };
      // The scroll offsets are read every tick on iOS (scroll events arrive late in a fling) and
      // while touching, and periodically while idle as a fallback. A frame that is coming
      // anyway and measures everything learns nothing from them here; `draw` notes the scroll itself.
      const knownActive = activity.peek();
      if ((dirty || moving || knownActive) && (measureAll || layoutMoving || knownActive)) {
        scrollUnchecked = true;
      } else if (
        gesture || touching ||
        (options.presentation === "direct" && now - lastScrollAt < coastMs) ||
        now - lastScrollPollAt >= 80
      ) {
        lastScrollPollAt = now;
        scrollUnchecked = false;
        if (capture?.scrolledFrom(lastScroll)) {
          dirty = true;
          measureAll = true;
          lastScrollAt = now;
        }
      } else {
        scrollUnchecked = true;
      }
      const draw = dirty || moving || knownActive || activity.check(true);
      return { draw, awake: draw || touching || now - lastScrollAt < coastMs };
    },
    inFlight: () => client?.inFlight() ?? 0,
    draw(now, dt) {
      const posted = draw(now, dt);
      if (posted) rate?.hold();
      return posted;
    },
    step(now, dt) {
      stepMotion(now, dt);
      // The frame that shows where motion got to is still owed.
      dirty = true;
    },
    park() {
      rate?.release();
      moving = false;
      layoutMoving = false;
    },
  });

  /**
   * Resized canvases take their new box on the frame their new picture shows: the canvas's size
   * changes the moment the worker's frame at that size reaches the page, and this checks it
   * every animation frame (giving up after a few, so a lost frame can't strand a canvas). Where
   * the page puts the pictures up itself, it does so at once: box and picture change together.
   */
  let geometryPoll = 0;
  const cancelGeometryPoll = () => {
    if (!geometryPoll) return;
    cancelAnimationFrame(geometryPoll);
    geometryPoll = 0;
  };
  /** Give a resized canvas the box of the picture it has. Whether a later one is on its way. */
  const takeBox = (record: SurfaceRecord, patience: number): boolean => {
    const pending = record.pendingGeometry;
    if (!pending) return false;
    // During a continuous resize the worker can stay one or more sizes behind.
    // Apply the box it actually delivered, keeping later sizes in flight.
    const { boxes } = pending;
    const index =
      pending.polls > patience
        ? boxes.length - 1
        : deliveredBox(record.canvas, boxes, presentedFrame, window.devicePixelRatio || 1);
    if (index >= 0) {
      writeBoxes(record, boxes[index]!.box);
      boxes.splice(0, index + 1);
      pending.polls = 0;
    }
    if (boxes.length) return true;
    record.pendingGeometry = null;
    return false;
  };
  const pollGeometry = () => {
    geometryPoll = 0;
    if (destroyed || error) return;
    let waiting = false;
    // A phone can take longer than a desktop's lost frame to deliver a resized picture, and the
    // old one would be squeezed into the new box.
    const patience = touchQuery.matches ? 40 : 12;
    for (const record of surfaces.values()) {
      if (record.enterFrom > 0 && presentedFrame >= record.enterFrom) {
        record.enterPolls += 1;
        if (!reveal(record) && record.enterPolls < 12) waiting = true;
      } else if (overlapping(record)) {
        record.labelsPolls += 1;
        if (!reveal(record)) waiting = true;
      }
      if (record.pendingGeometry) record.pendingGeometry.polls += 1;
      if (takeBox(record, patience)) waiting = true;
    }
    if (waiting) geometryPoll = requestAnimationFrame(pollGeometry);
    else if (drawnFrame !== 0 && presentedFrame >= drawnFrame) releaseDrawn();
  };

  /**
   * Whether the frame just posted shows everything as it is, with nothing left to settle: the
   * capture holds the page as it is now, adaptive glass has heard what's behind it, and nothing is
   * moving. A redraw asked for meanwhile doesn't count against it; it may change nothing visible.
   */
  const settledNow = (): boolean => {
    if (!client || !capture || moving || activity.active || !capture.settled()) return false;
    // A canvas waiting to take a new size or place still changes on screen.
    for (const record of surfaces.values())
      if (record.pendingGeometry || record.turn || (gesture && panelBoxes.has(record.element)))
        return false;
    // Glass off screen hears nothing until it is back, and shows nothing meanwhile.
    for (const record of surfaces.values())
      if (record.visible && !record.culled && adaptsOf(record) && metersBackdrop(record) && record.adapt.shown === null)
        return false;
    return true;
  };

  /** Whether glass at rest shows its labels now, and the page's own ones stay a little longer. */
  const overlapping = (record: SurfaceRecord): boolean =>
    record.options.steady &&
    record.options.labelsInGlass &&
    !record.labelsShown &&
    record.labelsFrom > 0 &&
    presentedFrame >= record.labelsFrom &&
    record.labelsPolls < LABELS_OVERLAP &&
    touchQuery.matches;

  // A worker message can beat the placeholder commit by several display frames.
  // Never trade readable labels for an empty canvas in that interval.
  function reveal(record: SurfaceRecord): boolean {
    if (record.enterFrom > 0 && presentedFrame >= record.enterFrom) {
      if (record.canvas.width === 1 && record.canvas.height === 1) return false;
      record.enterFrom = -1;
      record.element.removeAttribute("data-lg-fallback");
      record.element.setAttribute("data-lg-entered", "");
      // The fallback can style descendants (selection ink and the selected pill).
      // Internal data-lg-* changes are deliberately ignored by the capture observer.
      if (record.options.labelsInGlass) capture?.invalidate(record.element);
    }
    if (overlapping(record)) return false;
    if (
      record.labelsShown !== record.options.labelsInGlass &&
      record.labelsFrom > 0 &&
      presentedFrame >= record.labelsFrom
    ) {
      record.labelsShown = record.options.labelsInGlass;
      record.element.toggleAttribute("data-lg-labels", record.labelsShown);
      record.element.removeAttribute("data-lg-ink");
    }
    return true;
  }

  function onPresented(presented: number) {
    telemetry.mark("liquid-glass:first-present");
    presentedFrame = presented;
    if (missing) {
      // Coast: it comes up out of what stood there meanwhile, not from one picture to the next.
      setMissing(false);
      root.setAttribute("data-lg-back", "");
      window.clearTimeout(shownTimer);
      shownTimer = window.setTimeout(() => root.removeAttribute("data-lg-back"), BACK_MS);
    }
    returns.shown();
    told = false;
    stands ??= performance.now();
    for (const record of surfaces.values()) {
      // Coast: drawn in the page itself, the picture is already on its canvas here, so the box changes with it.
      if (gesture || options.presentation === "direct") takeBox(record, Infinity);
      if (record.turn && presented >= record.turn.frame) {
        showCanvases(record, record.turn.shown);
        record.turn = null;
      }
      if (!reveal(record) && (record.enterPolls < 12 || overlapping(record)) && !geometryPoll)
        geometryPoll = requestAnimationFrame(pollGeometry);
    }
    // Canvases resized by this frame take their new box once it reaches them (see pollGeometry).
    if (drawnFrame !== 0 && presented >= drawnFrame && !geometryPoll) releaseDrawn();
  }

  // ------------------------------------------------------------------------------------------
  // Observers
  // ------------------------------------------------------------------------------------------

  const ours = (node: Node | null) =>
    node instanceof Element &&
    (node.hasAttribute("data-lg-canvas") || node.closest("[data-lg-ignore]") !== null);

  /** Coast: only something the glass never sees came or went, like the snow on a card. Its own canvases are something else. */
  const beside = ({ type, addedNodes, removedNodes }: MutationRecord) =>
    type === "childList" &&
    [...addedNodes, ...removedNodes].every(
      (node) => node instanceof Element && node.hasAttribute("data-lg-ignore") && !node.hasAttribute("data-lg-canvas"),
    );

  const unseen = (style: string | null) => /(?:^|;)\s*opacity:\s*0\s*(?:;|$)/.test(style ?? "");

  /** Coast: takes note of what changed; whether any of it can matter to the glass. */
  const note = (records: readonly MutationRecord[]): boolean => {
    let relevant = false;
    let restyled = false;
    for (const record of records) {
      if (ours(record.target) || isRevealStyle(record) || beside(record)) continue;
      // Press elevation changes the order of independent canvases too.
      // Shared group members only reorder their DOM labels.
      if (record.attributeName === "data-lg-press" && record.target instanceof HTMLElement) {
        const surface = surfaces.get(record.target);
        if (surface) {
          ranksDirty = true;
          surface.styleDirty = true;
          relevant = true;
        }
        continue;
      }
      if (record.type === "attributes" && (record.attributeName?.startsWith("data-lg-") ?? false))
        continue;
      // These two leaves paint under the fixed thumb. Capture tracks their
      // transforms, but neither can move a surface or change its size.
      if (
        gesture &&
        record.attributeName === "style" &&
        record.target instanceof HTMLElement &&
        (record.target.hasAttribute("data-lg-slider-fill") ||
          record.target.hasAttribute("data-lg-slider-track")) &&
        transformOnlyChange(record.oldValue, record.target.getAttribute("style"))
      )
        continue;
      const target = record.target;
      if (record.attributeName === "style" && target instanceof HTMLElement) {
        // Coast: nobody saw it before and nobody sees it now, wherever it is moved meanwhile.
        const now = target.getAttribute("style");
        if (unseen(record.oldValue) && unseen(now) && transformOnlyChange(record.oldValue, now)) continue;
      }
      relevant = true;
      if (record.type === "childList") {
        visibilityEpoch += 1;
        ranksDirty = true;
        restyled = true;
      } else if (target instanceof HTMLElement) {
        // Glass moved by script: it is measured again, but nothing else about it changed.
        if (
          record.attributeName === "style" &&
          transformOnlyChange(record.oldValue, target.getAttribute("style"))
        )
          continue;
        visibilityEpoch += 1;
        const surface = surfaces.get(target);
        if (surface) {
          surface.cssRadii = null;
          surface.styleDirty = true;
        } else if (restyled || restacked.has(target)) {
          // Everything in it is read again already.
        } else if (record.attributeName === "style") {
          // Coast: an inline style reaches only what stands in it.
          if (target.querySelector("[data-lg-surface]")) {
            restacked.add(target);
            for (const [element, inside] of surfaces) if (target.contains(element)) inside.styleDirty = true;
          }
        } else if (target.querySelector("[data-lg-surface]")) {
          // Only a change on something that contains surfaces can restack or restyle them.
          ranksDirty = true;
          restyled = true;
        }
      } else visibilityEpoch += 1;
    }
    if (!relevant) return false;
    activity.hint();
    if (restyled) for (const surface of surfaces.values()) surface.styleDirty = true;
    measureAll = true;
    scene.requestFrame();
    return true;
  };
  const mutations = new MutationObserver((records) => {
    if (note(records) && options.presentation === "direct") scheduleImmediateDraw();
  });
  /** Coast: follows the page only while there is an engine to tell. Without one nobody ever cleared what was noted, so pages long gone stayed in memory. */
  const follow = () => {
    mutations.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeOldValue: true,
    });
    // Whatever changed until now was not seen.
    visibilityEpoch += 1;
    for (const record of surfaces.values()) {
      record.cssRadii = null;
      record.styleDirty = true;
    }
  };

  const resizes =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver((entries) => {
          visibilityEpoch += 1;
          for (const entry of entries) {
            const record =
              entry.target instanceof HTMLElement ? surfaces.get(entry.target) : undefined;
            if (record) {
              record.cssRadii = null;
              record.styleDirty = true;
              // Before the new layout is painted; the next frame may be a few away.
              holdPicture(record, (write) => write());
            }
          }
          measureAll = true;
          scene.requestFrame();
        })
      : null;
  resizes?.observe(root);

  // What the scene is in can move or scale it with nothing in the scene itself changing.
  let widthOnScreen = root.getBoundingClientRect().width;
  const ancestors = new MutationObserver(() => {
    const { width } = root.getBoundingClientRect();
    // Labels are drawn for the size they have on screen.
    if (width !== widthOnScreen) capture?.invalidate();
    widthOnScreen = width;
    visibilityEpoch += 1;
    measureAll = true;
    scene.requestFrame();
  });
  for (let el = root.parentElement; el; el = el.parentElement)
    ancestors.observe(el, { attributes: true });

  const abort = new AbortController();
  const passive = { passive: true, capture: true, signal: abort.signal } as const;
  // Coast: where `syncScroll` last drew the page itself. Its own scroll event then has nothing to add.
  let syncedPage = "";
  const pageAt = () => `${window.scrollX},${window.scrollY}`;
  const onScroll = (event: Event) => {
    if (internalScroll(event)) return;
    if (event.type === "scroll" && event.target === doc && syncedPage === pageAt()) return;
    visibilityEpoch += 1;
    const target = event.target;
    const elementScroll = event.type === "scroll" && target instanceof Element &&
      target !== doc.documentElement && target !== doc.body;
    // An owned overflow scroller is handled by capture, which knows its sticky descendants
    // and knows whether this position has already been submitted by syncScroll.
    if (elementScroll && capture && root.contains(target)) return;
    lastScrollAt = performance.now();
    measureAll = true;
    scene.requestFrame();
    if (elementScroll && options.presentation === "direct") scheduleImmediateDraw();
  };
  window.addEventListener("scroll", onScroll, passive);
  // What else can hide or show glass through an ancestor's `content-visibility` with nothing in
  // the DOM changing: nearing the viewport (`auto`), a pseudo-class (`:checked`, `:focus-within`,
  // `:target`, `:open`), or a transition or animation ending on its final value.
  const bumpVisibility = () => {
    visibilityEpoch += 1;
  };
  window.addEventListener("contentvisibilityautostatechange", () => {
    // The browser can reveal an auto-content subtree after our scroll frame or while idle.
    visibilityEpoch += 1;
    measureAll = true;
    scene.requestFrame();
  }, passive);
  for (const type of [
    "change",
    "focusin",
    "focusout",
    "hashchange",
    "toggle",
    "transitionend",
    "transitioncancel",
    "animationend",
    "animationcancel",
  ])
    window.addEventListener(type, bumpVisibility, passive);
  window.addEventListener("resize", onScroll, passive);
  window.visualViewport?.addEventListener("resize", onScroll, passive);
  window.visualViewport?.addEventListener("scroll", onScroll, passive);
  window.addEventListener(
    "touchstart",
    () => {
      touching = true;
      pacer.wake();
    },
    passive,
  );
  const touchEnd = (event: TouchEvent) => {
    if (event.touches.length > 0) return;
    touching = false;
    pacer.wake();
  };
  window.addEventListener("touchend", touchEnd, passive);
  window.addEventListener("touchcancel", touchEnd, passive);
  const onScheme = () => {
    if (appearanceOption !== "auto") return;
    for (const record of surfaces.values())
      record.element.setAttribute("data-lg-appearance", lookOf(record));
    groupsDirty = true;
    scene.requestFrame();
  };
  colorScheme.addEventListener?.("change", onScheme);

  // ------------------------------------------------------------------------------------------
  // Frames
  // ------------------------------------------------------------------------------------------

  const resolvedRadii = (record: SurfaceRecord, style?: CSSStyleDeclaration): Radii => {
    const { size } = record;
    if (record.options.radius !== null) return resolveRadii(record.options.radius, size);
    record.cssRadii ??= computedRadii(
      style ?? getComputedStyle(record.element),
      size.width,
      size.height,
    );
    return record.cssRadii;
  };

  const measure = (record: SurfaceRecord, opacities: Map<Element, number>) => {
    const { element } = record;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    if (!element.isConnected || width <= 0 || height <= 0) {
      if (!element.isConnected) record.computedStyle = null;
      record.visible = false;
      record.styleDirty = true;
      return;
    }
    const style = (record.computedStyle ??= getComputedStyle(element));
    // Its own style is read every time; whether an ancestor hides it (`content-visibility`) is
    // asked of the browser only when something that could change that has happened.
    const askBrowser =
      !record.visible || record.styleDirty || record.visibilityChecked !== visibilityEpoch;
    if (askBrowser) record.visibilityChecked = visibilityEpoch;
    if (!isSurfaceVisible(askBrowser ? element : OWN_STYLE_ONLY, style)) {
      record.visible = false;
      record.styleDirty = true;
      return;
    }
    const wasMeasured = record.measured;
    record.visible = true;
    const sizeChanged = width !== record.size.width || height !== record.size.height;
    if (sizeChanged) {
      if (record.options.steady && record.placed)
        keepRoom(record, [0, record.size.width - width, record.size.height - height, 0]);
      record.size = { width, height };
      record.cssRadii = null;
      record.styleDirty = true;
    }
    const border = record.border;
    if (border.left !== element.clientLeft || border.top !== element.clientTop)
      record.border = { left: element.clientLeft, top: element.clientTop };
    const restingBox = gesture ? panelBoxes.get(element) : undefined;
    const parent = record.surfaceParent?.element;
    const destination = gesture && parent ? panelBoxes.get(parent) : undefined;
    record.screen =
      restingBox ??
      (destination && parent
        ? panelChildBox(
            element.getBoundingClientRect(),
            parent.getBoundingClientRect(),
            destination,
          )
        : fromDomRect(element.getBoundingClientRect()));
    // Where the canvas lives follows the surface's position and overflow.
    if (record.styleDirty || record.host === "sibling") {
      record.styleDirty = false;
      record.host = clipsContent(style) && style.position !== "sticky" ? "sibling" : "child";
      record.style = record.host === "sibling" ? style : null;
      if (!touchQuery.matches && !record.options.steady)
        record.offset = { left: element.offsetLeft, top: element.offsetTop };
    }
    // Every time, so a change of size is compared with where the surface last was.
    if (touchQuery.matches || record.options.steady) {
      if (sizeChanged) holdPicture(record, (write) => writes.push(write));
      record.offset = { left: element.offsetLeft, top: element.offsetTop };
    }
    // Read now, with the rest of the read pass; glass far off screen is culled and doesn't need
    // it (read after the flush, if it turns out it does).
    const s = record.screen;
    const far = OPACITY_DEFER_PX + record.reach;
    const farY = OPACITY_DEFER_PX + record.reachY;
    record.opacity =
      s.x + s.width < -far ||
      s.y + s.height < -farY ||
      s.x > lastViewportWidth + far ||
      s.y > lastViewportHeight + farY
        ? NaN
        : restingBox
          ? 1
          : opacityProduct(element, opacities, style);
    // Radii given as an option follow the size alone (a new option clears `measured`).
    if (sizeChanged || !wasMeasured || record.options.radius === null) {
      const radii = resolvedRadii(record, style);
      if (sizeChanged || radii.some((r, i) => r !== record.radii[i])) {
        record.radii = radii;
        record.shapes = null;
      }
    }
    record.measured = true;
  };

  /**
   * A surface that changes size usually moves too (a centred one grows both ways) and takes its
   * canvas with it at once, while the canvas still shows the last size. Phones show it for several
   * frames, so keep that picture where it was drawn until the new one arrives.
   */
  const holdPicture = (record: SurfaceRecord, write: (change: () => void) => void) => {
    const { canvas, cast, element, offset } = record;
    if (
      (!touchQuery.matches && !record.options.steady) ||
      record.host !== "child" ||
      !record.placed
    )
      return;
    const dx = element.offsetLeft - offset.left;
    const dy = element.offsetTop - offset.top;
    if (!dx && !dy) return;
    record.offset = { left: offset.left + dx, top: offset.top + dy };
    if (record.options.steady) keepRoom(record, [dy, -dx, -dy, dx]);
    // It no longer sits at any surface's geometry, so the next frame places it again.
    record.placed = { ...record.placed, box: { ...record.placed.box, left: NaN } };
    write(() => {
      const pending = record.pendingGeometry;
      if (pending)
        pending.boxes = pending.boxes.map((waiting) => ({
          ...waiting,
          box: movedBoxes(waiting.box, -dx, -dy),
        }));
      for (const { style } of cast ? [canvas, cast.canvas] : [canvas]) {
        style.left = `${parseFloat(style.left) - dx}px`;
        style.top = `${parseFloat(style.top) - dy}px`;
      }
    });
  };

  const materialOf = (record: SurfaceRecord): Material => {
    const kind = record.options.material ?? material;
    const look = lookOf(record);
    const width = Math.round(record.size.width);
    const height = Math.round(record.size.height);
    // Variables follow the theme, so a dynamic tint like `var(--accent)` is resolved once per frame;
    // static tints are parsed once and reused across frames.
    const tint = resolvedTintOf(record).rgba;
    const { floating, overhang, lensHeight, shadowLift, optics } = record.options;
    // Popups become inert at dismissal, before the first return frame. Keep the
    // normal bleed below so dropping the shadow never resizes the worker canvas.
    const exiting =
      floating && record.element.hasAttribute("inert") && record.element.matches(OWN_PREVIEW);
    const adapts = adaptsOf(record);
    const { mix, shown, tone, labels } = record.adapt;
    const levels = adapts ? shown : null;
    const flipping = adapts && flipsOf(record.adaptParent ?? record);
    // The key is made of these alone: when none changed since it was last built, it is the same.
    const last = record.materialInputs;
    const unchanged =
      last.kind === kind &&
      last.tintAmount === tintAmount &&
      last.look === look &&
      last.width === width &&
      last.height === height &&
      sameTint(last.tint, tint) &&
      last.floating === floating &&
      last.exiting === exiting &&
      last.flipping === flipping &&
      last.mix === mix &&
      (last.levels === levels ||
        (last.levels !== null &&
          levels !== null &&
          last.levels.luma === levels.luma &&
          last.levels.contrast === levels.contrast &&
          last.levels.bright === levels.bright &&
          last.levels.detail === levels.detail)) &&
      last.tone === tone &&
      last.adapts === adapts &&
      last.labels === labels &&
      last.shadowLift === shadowLift && last.optics === optics;
    if (record.material && unchanged) return record.material;
    last.kind = kind;
    last.tintAmount = tintAmount;
    last.look = look;
    last.width = width;
    last.height = height;
    last.tint = tint;
    last.floating = floating;
    last.exiting = exiting;
    last.flipping = flipping;
    last.mix = mix;
    last.levels = levels;
    last.tone = tone;
    last.adapts = adapts;
    last.labels = labels;
    last.shadowLift = shadowLift;
    last.optics = optics;
    const levelsKey = levels
      ? `${levels.luma.toFixed(3)},${levels.contrast.toFixed(3)},${levels.bright.toFixed(3)},${levels.detail.toFixed(3)}`
      : "";
    const opticsKey = optics
      ? "|" + [
          optics.frost, optics.progressiveBlur, optics.progressiveAngle, optics.progressiveCurve, optics.progressiveOver, optics.progressiveSliver?.join(), optics.progressiveFalloff?.join(), optics.minimumFrost, optics.frostSpread, optics.frostLow, optics.cloudFrostMax, optics.frostTexture, optics.textureFollowsFrost, optics.textureStyle, optics.textureScale,
          optics.bezel, optics.falloff, optics.bend, optics.dispersion,
          optics.shine, optics.sheen, optics.lightAngle, optics.shadow, optics.rimProfile,
          optics.shadowBlur, optics.shadowSpread, optics.shadowX, optics.shadowY,
          JSON.stringify(optics.reflectionEdges), optics.reflectionFrost,
          optics.blackLift, optics.contrast, optics.highlightRolloff, optics.saturation,
          optics.blurBlend, optics.outline, optics.outlineCaps, optics.dimming,
          optics.adaptiveTintWeight, optics.adaptiveBlurWeight, optics.cover?.join(),
        ].join(",")
      : "";
    const key = `${kind}|${String(tintAmount)}|${look}|${width}|${height}|${tint?.join(",") ?? ""}|${floating}|${exiting}|${flipping ? mix.toFixed(3) : ""}|${levelsKey}|${tone}|${adapts ? labels.toFixed(3) : ""}|${shadowLift.toFixed(3)}${opticsKey}`;
    if (!record.material || key !== record.materialKey) {
      const resolve = (appearance: Appearance) =>
        resolveMaterial({
          kind,
          appearance,
          width,
          height,
          tint,
          floating,
          tintAmount,
          shadowLift,
        });
      // A small regular surface shows the glass its backdrop calls for, cross-fading on a flip.
      const base = flipping ? mixMaterials(resolve("light"), resolve("dark"), mix) : resolve(look);
      const adapted = tuneMaterial(adaptMaterial(base, levels, tone, adapts ? labels : undefined, adaptiveTint, adaptiveBlur), optics);
      record.material = exiting ? { ...adapted, shadow: null } : adapted;
      record.materialKey = key;
      // The bleed is sized for the deepest shadow the surface can adapt to, so it doesn't change
      // (and resize the canvas) as the shadow follows the backdrop.
      // A surface whose shadow can lift to a floating one keeps room for it all along.
      // Once lifted, keep the room: the shadow falls back at the end of a close (a spring that
      // dips past zero and back), and resizing the canvas each time it does makes it flash.
      if (record.options.shadowLift > 0) record.lifted = true;
      const roomy = record.lifted
        ? resolveMaterial({
            kind,
            appearance: look,
            width,
            height,
            tint,
            floating: true,
            tintAmount,
          })
        : base;
      const deepest = adapts
        ? adaptMaterial(roomy, { luma: 0, contrast: 1, bright: 0, detail: 1 }, tone, undefined, adaptiveTint, adaptiveBlur)
        : roomy;
      const customShadow = optics && (optics.shadow !== undefined || optics.shadowBlur !== undefined ||
        optics.shadowSpread !== undefined || optics.shadowX !== undefined || optics.shadowY !== undefined);
      // Explicit lab shadows may be much wider than any adapted preset, and can be fully disabled.
      const shadow = customShadow ? materialReach(tuneMaterial(deepest, optics), lensHeight, 3)
        : materialReach(deepest, lensHeight);
      const glass = materialReach({ ...deepest, shadow: null }, lensHeight);
      const overhangY = Math.ceil(record.options.overhangY ?? overhang);
      record.reach = record.options.bleed ?? shadow + Math.ceil(overhang);
      record.reachY = record.options.bleed ?? shadow + overhangY;
      record.glassReach = glass + Math.ceil(overhang);
      record.glassReachY = glass + overhangY;
    }
    return record.material;
  };

  const shapesOf = (record: SurfaceRecord): readonly Shape[] => {
    if (record.shapes) return record.shapes;
    const extra: Shape[] = [];
    for (const layer of record.layers.values()) extra.push(...layer);
    const hasBody = extra.some((s) => s.role === "body");
    const smoothing = record.options.smoothing;
    const body: Shape[] =
      record.options.body && !hasBody
        ? [
            {
              role: "body",
              rect: { x: 0, y: 0, width: record.size.width, height: record.size.height },
              radii: record.radii,
              smoothing,
              lift: 0,
              magnify: 1,
              alpha: 1,
              merge: 0,
              tint: null,
              light: 0,
            },
          ]
        : [];
    record.shapes = [
      ...body,
      ...extra.map((s) => (s.smoothing === undefined ? { ...s, smoothing } : s)),
    ];
    return record.shapes;
  };

  const writes: (() => void)[] = [];
  /** How far canvases reached past the page's right and bottom edges in the last frame, px. */
  let overhang = 0;
  let overhangBottom = 0;

  // Specular glass: one light shared by the window, followed while any surface asks for it.
  let lightSource: ReturnType<typeof subscribeLight> | null = null;
  let lightTurning = false;
  let lastDt = 1 / 60;
  const syncLight = () => {
    let wanted = false;
    for (const record of surfaces.values()) {
      if (!specularOf(record)) continue;
      wanted = true;
      break;
    }
    if (wanted && !lightSource) lightSource = subscribeLight(window, () => scene.requestFrame());
    else if (!wanted && lightSource) {
      lightSource.release();
      lightSource = null;
    }
  };

  const stepMotion = (now: number, dt: number): { moving: boolean; layoutMoving: boolean } => {
    let stillMoving = false;
    let stillLayoutMoving = false;
    motionAt = now;
    // Write transforms before shape-only callbacks measure them. A group can
    // register before the spring moving its children, leaving the glass a frame
    // behind the icons if we only follow registration order.
    for (const layoutPhase of [true, false]) {
      for (const [callback, movesLayout] of animations) {
        if (movesLayout !== layoutPhase) continue;
        try {
          if (callback(now, dt)) {
            stillMoving = true;
            if (movesLayout) {
              stillLayoutMoving = true;
              layoutMoving = true;
            }
          }
        } catch (thrown) {
          console.error(thrown);
        }
      }
    }
    motionAt = NaN;
    moving = stillMoving;
    layoutMoving = stillLayoutMoving;
    return { moving: stillMoving, layoutMoving: stillLayoutMoving };
  };

  /** Scratch reused per frame (cleared before and after draw so DOM nodes are never retained). */
  const frameOpacities = new Map<Element, number>();
  const frameAdapted = new Set<SurfaceRecord>();
  /** Coast: how each whole was lifted in the last frame. */
  const lifts = new WeakMap<HTMLElement, string>();
  /**
   * Coast: glass on something that is on its way up or down, picture and all. Nothing in it changes, so its canvas goes along
   * as it is, like the picture does, and it is drawn once more when that has come to rest. The large blur on a hero was
   * drawn anew for every step of a hover. If any glass on it does change, all of it is drawn, as one may show through another.
   */
  const ridingAlong = (): Set<SurfaceRecord> => {
    const wholes = new Map<HTMLElement, SurfaceRecord[]>(), riding = new Set<SurfaceRecord>();
    for (const record of surfaces.values()) {
      if (!record.rides || !record.visible || record.culled || record.element.hasAttribute("data-lg-hidden")) continue;
      const others = wholes.get(record.rides);
      if (others) others.push(record);
      else wholes.set(record.rides, [record]);
    }
    for (const [whole, records] of wholes) {
      let lift = "";
      for (let at: HTMLElement | null = whole; at; at = at.parentElement) lift += at.style.getPropertyValue("--_lg-action-transform");
      const moves = lift !== (lifts.get(whole) ?? "");
      lifts.set(whole, lift);
      if (!moves) continue;
      const same = (record: SurfaceRecord) =>
        !!record.placed && !record.pendingGeometry && (record.enterFrom === -1 || !record.options.body) && record.sentShapes === shapesOf(record) &&
        record.opacity === record.sentOpacity && !specularOf(record) && record.sentMaterial === materialOf(record);
      if (records.every(same)) for (const record of records) riding.add(record);
    }
    return riding;
  };
  let roomTimer = 0;
  /** Coast: glass that is only held ready is drawn once the page is still, see `reserve.ts`. */
  let reserveTimer = 0, keepReady = false;
  /** Scratch for the cull test: the larger of each side's bleed now and as last placed. */
  const cullBleed: [number, number, number, number] = [0, 0, 0, 0];
  const draw = (now: number, dt: number): boolean => {
    lastDt = dt;
    tintFrame += 1;
    lightTurning = false;
    // Measure newly added surfaces before motion callbacks run, so callbacks reading `surface.size`
    // (such as a callout placing its tip) produce real shapes on the very first frame.
    let unmeasured = false;
    for (const record of surfaces.values()) {
      if (!record.measured) {
        unmeasured = true;
        break;
      }
    }
    if (unmeasured) {
      frameOpacities.clear();
      for (const record of surfaces.values()) if (!record.measured) measure(record, frameOpacities);
      frameOpacities.clear();
    }
    // Motion first: callbacks may write styles that the measurement then reads.
    const wasLayoutMoving = layoutMoving;
    const stepped = stepMotion(now, dt);
    // Coast: after the motion, which may have painted one of them.
    if (client) capture?.takeSources();
    // Coast: what the motion just wrote is measured below, in this same draw. Left to the observer
    // it would ask for a draw at once, which steps the motion again, and so on: a pressed button
    // kept the page standing still, drawing a thousand times, until its spring had come to rest.
    note(mutations.takeRecords());
    dirty = false;
    // Before the engine has loaded, motion still runs; there is just nothing to draw with yet.
    if (error || destroyed || !client || !capture) return false;

    window.clearTimeout(reserveTimer);
    if (!keepReady && onlyHeld(surfaces.values())) {
      // What moved until then is not known one by one any more.
      measureAll = true;
      reserveTimer = window.setTimeout(() => { keepReady = true; scene.requestFrame(); }, RESERVE_AFTER_MS);
      return false;
    }
    keepReady = false;

    if (restacked.size) {
      if (!ranksDirty) ranksDirty = !ranking || !stillRanked(ranking, ranking.ranks.keys(), restacked);
      restacked.clear();
    }
    if (ranksDirty) {
      ranksDirty = false;
      groupsDirty = true;
      ranking = rankAll([...surfaces.keys()].filter((element) => element.isConnected));
      const { ranks } = ranking;
      for (const record of surfaces.values()) {
        record.rank = ranks.get(record.element) ?? 0;
        // Which surface one sits in changes only with the tree or the set of surfaces, and
        // either makes the ranks dirty.
        const parentElement = record.element.parentElement?.closest("[data-lg-surface]");
        record.surfaceParent =
          (parentElement instanceof HTMLElement ? surfaces.get(parentElement) : undefined) ?? null;
      }
    }

    if (motionDirty) {
      motionDirty = false;
      const motion = preparedMotion(surfaces.values());
      const key = motion.join();
      if (key !== sentMotion) {
        sentMotion = key;
        client.prepare(motion);
      }
    }

    // Only layout-moving motion (sliders, switches, CSS/WAAPI transitions) invalidates surface
    // boxes. Pure WebGL shape animations (buttons, segmented pills, dialogs, root menu morphs)
    // skip re-measuring every unrelated surface on screen.
    const animating =
      activity.peek() ||
      (!(measureAll || wasLayoutMoving || stepped.layoutMoving) && activity.active);
    // A running animation may also flip what hides glass (`content-visibility` is discrete).
    if (animating) visibilityEpoch += 1;
    const all = measureAll || wasLayoutMoving || stepped.layoutMoving || animating;
    measureAll = false;
    const opacities = frameOpacities;
    opacities.clear();
    let measuredAny = false;
    telemetry.time(TelemetryCounter.measure, () => {
      for (const record of surfaces.values()) {
        if (!all && record.measured) continue;
        measure(record, opacities);
        measuredAny = true;
      }
    });

    // Adapting to the backdrop: ease readings in, resolve tones, run flips. Glass inside glass
    // (a button on a toolbar) takes the tone and flip of the glass it sits on, as symbols on
    // glass follow their glass; it keeps its own readings for dimming, shadow and frost. Glass
    // grouped with its neighbours takes the tone and flip of the group's largest glass, and the
    // group's readings (see `onBackdrop`).
    const parentOf = (record: SurfaceRecord): SurfaceRecord | null => {
      const parent = record.surfaceParent;
      return parent?.visible && adaptsOf(parent) ? parent : null;
    };
    // Groups follow what was measured, options and appearance: with none of them changed, the
    // last frame's groups stand.
    if (measuredAny || groupsDirty) {
      groupsDirty = false;
      groupAdaptiveSurfaces(parentOf);
    }
    const adapted = frameAdapted;
    adapted.clear();
    const adapt = (record: SurfaceRecord) => {
      if (adapted.has(record)) return;
      adapted.add(record);
      const leader = adaptGroups.get(record)?.[0];
      record.adaptParent = parentOf(record) ?? (leader && leader !== record ? leader : null);
      if (record.adaptParent) adapt(record.adaptParent);
      const input = adaptInputOf(record);
      // Without adapting, labels take the tint's tone, or else the appearance's.
      const fixedTone = input.tintTone ?? input.appearance;
      if (!adaptsOf(record)) {
        if (record.adapt.tone !== fixedTone || record.adapt.shown)
          record.adapt = {
            ...initialAdapt(input.appearance),
            tone: fixedTone,
            labels: fixedTone === "dark" ? 1 : 0,
          };
      } else {
        const before = record.adapt;
        const next = stepAdapt(before, input, dt, motionQuery.matches);
        const host = adaptiveTint ? record.adaptParent?.adapt : undefined;
        const state = next.state;
        if (
          host &&
          (state.tone !== host.tone ||
            state.mix !== host.mix ||
            state.labels !== host.labels ||
            state.pending !== host.pending ||
            state.pendingFor !== host.pendingFor)
        ) {
          // Coast: glass that comes to follow other glass, or another one than before, fades to
          // its tone as that glass itself would. Taking it at once cut its labels and its dimming
          // over while a side opened. In step with it, the two stay the same.
          const at = motionQuery.matches ? Infinity : Math.max(0, Math.min(dt, 0.1)) / TONE_FADE_S;
          const toward = (from: number, to: number) => (to > from ? Math.min(to, from + at) : Math.max(to, from - at));
          const mix = toward(before.mix, host.mix), labels = toward(before.labels, host.labels);
          if (mix !== host.mix || labels !== host.labels) moving = true;
          record.adapt = { ...state, tone: host.tone, mix, labels, pending: host.pending, pendingFor: host.pendingFor };
        } else record.adapt = state;
        if (next.moving) moving = true;
      }
      const tone = adaptsOf(record) ? record.adapt.tone : fixedTone;
      // While the labels fade to a new tone, their color transitions with them (see styles.ts).
      const fading = adaptsOf(record) && record.adapt.labels !== (tone === "dark" ? 1 : 0);
      if (fading !== record.fading) {
        record.fading = fading;
        writes.push(() => {
          if (fading) record.element.setAttribute("data-lg-fading", "");
          else {
            record.element.removeAttribute("data-lg-fading");
            // The capture may hold the labels mid-fade.
            capture?.invalidate(record.element);
          }
        });
      }
      if (tone !== record.tone) {
        record.tone = tone;
        writes.push(() => {
          record.element.setAttribute("data-lg-tone", tone);
          // Label colors may follow the tone; what the capture holds of them must too.
          capture?.invalidate(record.element);
          for (const listener of record.toneListeners) listener(tone);
        });
      }
    };
    for (const record of surfaces.values()) if (record.visible) adapt(record);

    restartCaptureIfBackdropChanged();
    // Nothing is written between the read pass and the flush: the capture may take the rects
    // measured above rather than read them again.
    rectsLive = true;
    try {
      capture.flush();
    } catch (thrown) {
      writes.length = 0;
      fail(
        `Could not capture the glass backdrop: ${thrown instanceof Error ? thrown.message : String(thrown)}`,
        thrown,
      );
      return false;
    } finally {
      rectsLive = false;
    }
    telemetry.mark("liquid-glass:first-capture");
    const scroll = capture.scrollDeltas();
    lastScrollPollAt = now;
    // `wants` may have left the check to this frame (see there).
    if (scrollUnchecked && !sameFloats(scroll, lastScroll)) {
      lastScrollAt = now;
      if (!all) {
        measureAll = true;
        scene.requestFrame();
      }
    }
    scrollUnchecked = false;
    lastScroll = scroll;

    const frames: SurfaceUpdate[] = [];
    const offscreen: SurfacePlace[] = [];
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
    };
    // A page laid out anew has no use for the canvases it kept.
    if (viewport.width !== lastViewportWidth)
      for (const record of surfaces.values()) {
        record.room = null;
        if (record.cast) record.cast.room = null;
      }
    lastViewportWidth = viewport.width;
    lastViewportHeight = viewport.height;
    const page = doc.documentElement;
    // Coast: the page is drawn where it will be. Glass that rides with it is asked for that much further on, which comes to the same picture as before.
    const [aheadX, aheadY] = guess.read(now, window.scrollX, window.scrollY);
    const pageLeft = -window.scrollX - aheadX, pageTop = -window.scrollY - aheadY;
    // Canvases reach past their surfaces; near the right or bottom edge of the page that would
    // make it scroll. When the page's overflow on an axis is no more than what canvases added
    // last frame, it is theirs, and their sides on that axis are trimmed to the page's size.
    const trimRight = page.scrollWidth - page.clientWidth <= overhang + 1;
    const trimBottom = page.scrollHeight - page.clientHeight <= overhangBottom + 1;
    let reached = 0;
    let reachedBottom = 0;
    let roomUntil = Infinity;
    const riding = ridingAlong();
    if (riding.size) scene.requestFrame();
    for (const record of surfaces.values()) {
      // Glass another part draws for a while (a menu's button while it morphs) is hidden.
      const hidden = record.element.hasAttribute("data-lg-hidden");
      if (!record.visible || hidden) {
        if (
          (hidden || record.host === "sibling") &&
          record.canvas.style.display !== "none" &&
          record.turn?.shown !== false
        ) {
          if (gesture && hidden) record.turn = { shown: false, frame: sequence + 1 };
          else writes.push(() => showCanvases(record, false));
          // Shown again, the canvas is placed and shown afresh.
          record.placed = null;
        }
        continue;
      }
      // WebKit can keep displaying a child's last canvas while its parent
      // changes shape. Recompose once the reveal ends, or immediately if the
      // control changes. Keep its anchor available to the capture list.
      const parent = record.surfaceParent;
      const held = gesture && !!parent && parent.element.hasAttribute("data-lg-revealing");
      // Its first picture takes a few ms, and nobody sees a panel's controls yet as it starts to
      // open. Drawn together or on every frame they would hold up the panel itself.
      if (held && record.enterFrom === 0) {
        const since = sequence + 1 - Math.max(enteredAt, parent.enterFrom);
        if (parent.enterFrom === 0 || since < ENTER_EVERY) continue;
        enteredAt = sequence + 1;
      }
      if (
        held &&
        record.placed &&
        !record.pendingGeometry &&
        record.sentShapes === record.shapes &&
        !record.culled &&
        // Once sent it is on its way. Now and then WebKit loses a canvas's first picture, though:
        // if it is not there soon after the worker showed it, it is drawn again.
        (record.enterFrom === -1 || (record.enterFrom > 0 && record.enterPolls < 2))
      ) {
        offscreen.push({ id: record.id, screen: record.screen, size: record.size });
        continue;
      }
      let surfaceMaterial = materialOf(record);
      if (specularOf(record)) {
        const s = record.screen;
        const turn = approachAngle(
          record.lightAngle,
          lightAngle(lightSource?.light ?? {}, s.x + s.width / 2, s.y + s.height / 2),
          lastDt,
        );
        record.lightAngle = turn.angle;
        if (turn.moving) lightTurning = true;
        const angle = Math.round(turn.angle * 1000) / 1000;
        let specular = record.specular;
        if (
          !specular ||
          specular.base !== surfaceMaterial ||
          specular.material.lightAngle !== angle
        )
          specular = record.specular = {
            base: surfaceMaterial,
            material: { ...surfaceMaterial, lightAngle: angle },
          };
        surfaceMaterial = specular.material;
      }
      const { reach, reachY } = record;
      const scaleX = record.size.width > 0 ? record.screen.width / record.size.width : 1;
      const scaleY = record.size.height > 0 ? record.screen.height / record.size.height : 1;
      let right = reach;
      let bottom = reachY;
      if (record.style?.position !== "fixed" && !record.options.unshown) {
        const room = (page.clientWidth - (record.screen.x + record.screen.width)) / (scaleX || 1);
        if (trimRight) right = Math.min(reach, Math.max(0, Math.floor(room)));
        reached = Math.max(reached, (reach - Math.max(0, room)) * scaleX);
        const below =
          (page.clientHeight - (record.screen.y + record.screen.height)) / (scaleY || 1);
        if (trimBottom) bottom = Math.min(reachY, Math.max(0, Math.floor(below)));
        reachedBottom = Math.max(reachedBottom, (reachY - Math.max(0, below)) * scaleY);
      }
      const { host, options } = record;
      const all: Bleed = [reachY, right, bottom, reach];
      // Popups come and go whole, and what a given bleed is for only its owner knows.
      const split = gesture && !options.unshown && host === "child" && !options.floating && options.bleed === null;
      if (!split && record.cast) {
        const { canvas } = record.cast;
        record.cast = null;
        writes.push(() => canvas.remove());
      }
      if (split && !record.cast && options.body && reach - record.glassReach >= CAST_WORTH_PX) {
        const canvas = createSurfaceCanvas(doc);
        // Under the glass, which stays the first of the surface's canvases.
        canvas.style.zIndex = "-2";
        record.cast = { canvas, bleed: all, room: null };
        client.attach(record.id, canvas, true);
      }
      const { cast } = record;
      if (cast) {
        cast.room = enough(cast.room, all);
        cast.bleed = cast.room ?? all;
      }
      const full = cast ? capBleed(all, record.glassReach, record.glassReachY) : all;
      const rest = restingRoom(options.lensHeight);
      const snug = split ? capBleed(full, rest.x, rest.y) : full;
      const roomy =
        snug.every((side, i) => full[i]! - side < room.worthPx) ||
        record.watch.wants(
          shapesOf(record),
          record.size,
          cast ? 0 : reach - record.glassReach,
          rest,
          now,
        );
      const own = onCard ? cardRoom(roomy ? full : snug, record.size, viewport.dpr) : roomy ? full : snug;
      record.room = enough(record.room, own);
      const bleed = record.room ?? own;
      const was = record.bleed;
      if (bleed.some((side, i) => side !== was[i])) record.bleed = bleed;
      // Off screen, child canvases keep their last picture and box while sibling canvases hide so
      // a jumped off-screen surface never leaves stale glass at its old box. The worker only hears
      // where the surface is; enter and label handoff wait until it first reaches the viewport. A
      // canvas still taking a new box counts as on screen.
      const canvasBleed = record.placedBleed;
      const outer = cast?.bleed ?? canvasBleed;
      cullBleed[0] = Math.max(record.bleed[0], canvasBleed[0], outer[0]);
      cullBleed[1] = Math.max(record.bleed[1], canvasBleed[1], outer[1]);
      cullBleed[2] = Math.max(record.bleed[2], canvasBleed[2], outer[2]);
      cullBleed[3] = Math.max(record.bleed[3], canvasBleed[3], outer[3]);
      record.culled =
        record.pendingGeometry === null &&
        !reachesViewport(
          record.screen,
          record.size,
          cullBleed,
          shapesOf(record),
          Math.max(surfaceMaterial.frost, reflectionFrostOf(surfaceMaterial)),
          viewport,
        );
      if (record.culled) {
        // A sibling canvas copies its surface's transform explicitly; hiding it while culled
        // prevents a jumped off-screen surface from leaving stale glass behind at its old box.
        if (record.host === "sibling" && record.canvas.style.display !== "none") {
          writes.push(() => showCanvases(record, false));
          record.placed = null;
        }
        // Coast: a picture kept where it was drawn waits for the next one (`holdPicture`). Pushed off the
        // screen by something that came in above it, it gets none, and would lie over what stands there now.
        if (record.placed && Number.isNaN(record.placed.box.left)) {
          writes.push(() => showCanvases(record, false));
          record.placed = record.pendingGeometry = null;
        }
        offscreen.push({ id: record.id, screen: record.screen, size: record.size });
        continue;
      }
      // Coast: nothing of it is shown, so there is no canvas to place and nothing to wait for.
      const { unshown } = options;
      if (unshown) {
        if (Number.isNaN(record.opacity)) record.opacity = opacityProduct(record.element, opacities);
        const shapes = shapesOf(record);
        frames.push({
          id: record.id,
          rank: record.rank,
          ...(record.surfaceParent && { within: record.surfaceParent.id }),
        ...sheetOf(record.element),
        ...apartOf(record.element),
          screen: (aheadX || aheadY) && ridesPage(record.element) ? { ...record.screen, x: record.screen.x - aheadX, y: record.screen.y - aheadY } : record.screen,
          size: record.size,
          // At nothing the renderer would leave out what stands on it too.
          opacity: record.opacity * Math.max(LEAST_BODY, unshown()),
          bleed: record.bleed,
          meterBackdrop: false,
          unshown: true,
          labelsInGlass: false,
          ...(shapes !== record.sentShapes && { shapes }),
          ...(surfaceMaterial !== record.sentMaterial && { material: surfaceMaterial }),
        });
        record.sentShapes = shapes;
        record.sentMaterial = surfaceMaterial;
        record.sentOpacity = record.opacity;
        continue;
      }
      if (record.enterFrom === 0) record.enterFrom = sequence + 1;
      // After expansion the old bitmap can still be at the compact icon's position.
      // Leave the native tabs visible until all of this bar's new icons have been sent.
      const labelsInGlass =
        record.options.labelsInGlass &&
        (!record.options.steady || record.labelsFrom > 0 || capture.settled(record.id));
      if (labelsInGlass !== record.labelsShown && !record.labelsFrom) {
        record.labelsFrom = sequence + 1;
        record.labelsPolls = 0;
      }
      if (Number.isNaN(record.opacity)) record.opacity = opacityProduct(record.element, opacities);
      record.placedBleed = record.bleed;
      if (roomy && record.watch.until > now) roomUntil = Math.min(roomUntil, record.watch.until);
      const update: Mutable<SurfaceUpdate> = {
        id: record.id,
        rank: record.rank,
        ...(record.surfaceParent && { within: record.surfaceParent.id }),
        ...sheetOf(record.element),
        ...apartOf(record.element),
        screen: (aheadX || aheadY) && ridesPage(record.element) ? { ...record.screen, x: record.screen.x - aheadX, y: record.screen.y - aheadY } : record.screen,
        size: record.size,
        opacity: record.opacity,
        bleed: record.bleed,
        ...(cast && { cast: cast.bleed }),
        ...(metersBackdrop(record) ? {} : { meterBackdrop: false }),
        ...(record.still && { still: true }),
        ...(riding.has(record) && { rides: true }),
        labelsInGlass,
      };
      // Only what changed crosses to the worker, which keeps the rest.
      const shapes = shapesOf(record);
      if (shapes !== record.sentShapes) update.shapes = record.sentShapes = shapes;
      if (surfaceMaterial !== record.sentMaterial)
        update.material = record.sentMaterial = surfaceMaterial;
      record.sentOpacity = record.opacity;
      frames.push(update);
      const { canvas, element } = record;
      const boxFor = (around: Bleed) =>
        canvasGeometry(record.size, record.border, around, host, record.offset);
      const castBox = cast && boxFor(cast.bleed);
      const box: SurfaceBox = { ...boxFor(record.bleed), cast: castBox };
      const mirrored = record.style ? siblingStyles(record.style, record.size, record.bleed) : null;
      const last = record.placed;
      const sized = last === null || !sameBoxes(last.box, box);
      const misplaced =
        host === "child"
          ? canvas.parentNode !== element || element.firstChild !== canvas
          : canvas.nextSibling !== element;
      if (cast && castBox && cast.canvas.parentNode !== element)
        writes.push(() => {
          writeBox(cast.canvas, castBox);
          record.canvas.after(cast.canvas);
        });
      if (sized || last.host !== host || !sameMirror(last.mirrored, mirrored) || misplaced) {
        const shown = canvas.style.display !== "none";
        const placed = (last !== null || record.turn?.shown === false) && !misplaced && shown;
        const returns = gesture && !shown && !misplaced && record.enterFrom === -1;
        if (returns) {
          if (!record.turn?.shown) record.turn = { shown: true, frame: sequence + 1 };
        } else record.turn = null;
        record.placed = { host, box, mirrored };
        writes.push(() => {
          if (misplaced) {
            placeCanvas(canvas, element, host);
            if (host === "child") resetSiblingStyles(canvas);
          }
          if (mirrored) Object.assign(canvas.style, mirrored);
          if (!returns) showCanvases(record, true);
          // A canvas already showing a frame keeps its box until the frame for the new box is
          // presented; a new or re-shown one takes it at once.
          if ((placed || returns) && sized) {
            const dpr = window.devicePixelRatio || 1;
            const pending = (record.pendingGeometry ??= { boxes: [], polls: 0 });
            if (pending.boxes.length >= 12) pending.boxes.shift();
            pending.boxes.push({
              box,
              frame: sequence,
              pixels: {
                width: Math.min(8192, Math.max(1, Math.ceil(box.width * dpr))),
                height: Math.min(8192, Math.max(1, Math.ceil(box.height * dpr))),
              },
            });
            if (!geometryPoll) geometryPoll = requestAnimationFrame(pollGeometry);
          } else {
            record.pendingGeometry = null;
            writeBoxes(record, box);
          }
        });
      }
    }
    overhang = reached;
    overhangBottom = reachedBottom;
    // Glass that lies still again gives its room back, in a frame of its own.
    window.clearTimeout(roomTimer);
    roomTimer = Number.isFinite(roomUntil)
      ? window.setTimeout(() => scene.requestFrame(), Math.max(1, roomUntil - now + 1))
      : 0;

    sequence += 1;
    client.frame({
      sequence,
      time: now,
      viewport: { ...viewport, page: [pageLeft, pageTop, pageLeft + Math.max(viewport.width, page.scrollWidth), pageTop + Math.max(viewport.height, page.scrollHeight)] },
      scroll: aheadX || aheadY ? scroll.map((value, i) => (i % 3 === 0 ? value : scroll[i - (i % 3)] === VIEWPORT ? value + (i % 3 === 1 ? aheadX : aheadY) : scroll[i - (i % 3)] === FIXED ? value - (i % 3 === 1 ? aheadX : aheadY) : value)) : scroll,
      surfaces: frames,
      offscreen,
    });
    // Layout writes only after everything was read and posted.
    for (const write of writes.splice(0)) write();
    opacities.clear();
    adapted.clear();
    // Highlights still easing towards the light keep frames coming.
    if (lightTurning) moving = true;
    if (drawnWaiters.length && settledNow()) drawnFrame = sequence;
    return true;
  };

  // ------------------------------------------------------------------------------------------
  // Fallback
  // ------------------------------------------------------------------------------------------

  const fallback = (record: SurfaceRecord) => {
    record.element.removeAttribute("data-lg-entered");
    record.element.removeAttribute("data-lg-labels");
    // Surfaces that only show extra shapes (a thumb's lens) have nothing to fall back to.
    if (record.options.body && !record.options.unshown) record.element.setAttribute("data-lg-fallback", "");
  };

  /**
   * Coast: glass is never given up on. Upstream leaves it out for good once anything went wrong, and the browser takes the
   * graphics card away from a page whenever it likes. Everything made for it is let go of and it starts over.
   */
  const returns = createReturns({
    possible: glassPossible,
    start() {
      error = null;
      if (engine) tend();
      else if (fetchEngine) { load = fetchEngine; tend(); }
      dirty = true;
      scene.requestFrame();
    },
  });

  /** Coast: since when glass is there. */
  let stands: number | undefined;
  /** Coast: once for each time it stops, and with what was held then. */
  let told = false;
  function tell(why: "taken" | "refused" | "broken", cause?: unknown) {
    if (told) return;
    told = true;
    tellStop({ why, ...cardsHeld(), stood: stands === undefined ? 0 : performance.now() - stands, cause });
    stands = undefined;
  }

  function fail(message: string, cause?: unknown) {
    if (error || destroyed) return;
    error = message;
    if (!told) tell(glassPossible() ? "broken" : "refused", cause);
    setMissing(true);
    console.warn(`Liquid Glass stopped and will be tried again: ${message}`);
    window.clearTimeout(restTimer);
    restTimer = 0;
    try {
      stopEngine();
    } catch (thrown) {
      // What is broken may not be let go of in one piece.
      client = null;
      console.warn(thrown);
    }
    for (const record of surfaces.values()) fallback(record);
    returns.failed();
    scene.requestFrame();
    releaseDrawn();
  }

  // ------------------------------------------------------------------------------------------
  // Surfaces
  // ------------------------------------------------------------------------------------------

  const addSurface = (
    element: HTMLElement,
    surfaceOptions: SurfaceOptions = {},
  ): GlassSurfaceHandle => {
    const existing = surfaces.get(element);
    if (existing) {
      existing.handle.update(surfaceOptions);
      return existing.handle;
    }
    const id = nextId++;
    // Positioned, so the canvas is placed against it; undone on removal. The computed style is
    // read before the canvas goes in, and not at all when the element is positioned inline:
    // each read can restyle the page, once per surface when many mount together.
    const madeRelative =
      !positionedInline.has(element.style.position) &&
      getComputedStyle(element).position === "static";
    const priorIsolation = element.style.isolation;
    const canvas = createSurfaceCanvas(doc);
    element.prepend(canvas);
    if (madeRelative) element.style.position = "relative";
    if (!priorIsolation) element.style.isolation = "isolate";
    element.setAttribute("data-lg-surface", "");
    element.setAttribute("data-lg-appearance", surfaceOptions.appearance ?? appearance());
    // Until the first reading arrives (a frame or two), the tone is the tint's or the appearance.
    const startTone =
      tintToneOf(surfaceOptions.tint ?? null, element) ?? surfaceOptions.appearance ?? appearance();
    element.setAttribute("data-lg-tone", startTone);

    // The handle reads the record lazily; both are created before anything calls it.
    const handle: GlassSurfaceHandle = {
      id,
      element,
      get size() {
        return record.size;
      },
      get radii() {
        return record.radii;
      },
      get smoothing() {
        return record.options.smoothing;
      },
      get tone() {
        return record.tone;
      },
      onTone(listener) {
        record.toneListeners.add(listener);
        return () => {
          record.toneListeners.delete(listener);
        };
      },
      setShapes(shapes, layer = "") {
        if (shapes.length === 0) record.layers.delete(layer);
        else record.layers.set(layer, shapes);
        if (!client === !!shapes.length) tend();
        record.shapes = null;
        scene.requestFrame();
      },
      update(next) {
        const o = record.options;
        if ("radius" in next) {
          o.radius = next.radius ?? null;
          record.cssRadii = null;
          record.styleDirty = true;
          record.measured = false;
        }
        if ("smoothing" in next) o.smoothing = smoothingOf(next.smoothing);
        if ("material" in next) o.material = next.material ?? null;
        if ("tint" in next) o.tint = next.tint ?? null;
        if ("bleed" in next) o.bleed = next.bleed ?? null;
        if ("overhang" in next) o.overhang = next.overhang ?? 0;
        if ("overhangY" in next) o.overhangY = next.overhangY;
        if ("lensHeight" in next) {
          o.lensHeight = next.lensHeight ?? 0;
          tend();
          motionDirty = true;
        }
        if ("floating" in next) o.floating = next.floating ?? false;
        if ("appearance" in next) {
          o.appearance = next.appearance ?? null;
          element.setAttribute("data-lg-appearance", lookOf(record));
        }
        if ("body" in next && (next.body ?? true) !== o.body) {
          o.body = next.body ?? true;
          motionDirty = true;
          tend();
          element.toggleAttribute(
            "data-lg-fallback",
            o.body && !o.unshown && (!!error || (record.enterFrom !== -1 && previewsFallback(element, true))),
          );
          capture?.invalidate(element);
        }
        if ("adaptive" in next) o.adaptive = next.adaptive ?? null;
        if ("keepsTone" in next) o.keepsTone = !!next.keepsTone;
        if ("optics" in next) {
          const wasTracking = specularOf(record);
          o.optics = next.optics;
          if (wasTracking !== specularOf(record)) syncLight();
        }
        if ("shadowLift" in next) o.shadowLift = next.shadowLift ?? 0;
        if ("steady" in next) o.steady = next.steady ?? false;
        if ("specular" in next) {
          o.specular = next.specular ?? null;
          syncLight();
        }
        if ("labelsInGlass" in next && (next.labelsInGlass ?? false) !== o.labelsInGlass) {
          o.labelsInGlass = next.labelsInGlass ?? false;
          record.labelsFrom = 0;
          // On a folding bar, the last glass frame still contains the expanded icons.
          // Wait for the first native frame before revealing their DOM counterparts.
          if (!o.steady || o.labelsInGlass) {
            record.labelsShown = false;
            element.removeAttribute("data-lg-labels");
          }
          // Keep the native selection color until the first frame with glass labels arrives.
          element.toggleAttribute(
            "data-lg-ink",
            o.labelsInGlass && (touchQuery.matches || o.steady),
          );
          capture?.invalidate(element);
        }
        record.material = null;
        record.shapes = null;
        groupsDirty = true;
        scene.requestFrame();
      },
      remove() {
        if (!surfaces.has(element)) return;
        surfaces.delete(element);
        motionDirty = true;
        syncLight();
        recordsById.delete(id);
        record.toneListeners.clear();
        record.computedStyle = null;
        resizes?.unobserve(element);
        if (!error && !destroyed) client?.detach(id);
        removeCanvases(record);
        if (!priorIsolation) element.style.isolation = "";
        if (madeRelative) element.style.position = "";
        for (const name of [
          "data-lg-surface",
          "data-lg-labels",
          "data-lg-ink",
          "data-lg-entered",
          "data-lg-fallback",
          "data-lg-appearance",
          "data-lg-tone",
          "data-lg-fading",
        ])
          element.removeAttribute(name);
        ranksDirty = true;
        tend();
        if (!destroyed) capture?.invalidate(element);
        scene.requestFrame();
      },
    };
    const record: SurfaceRecord = {
      id,
      element,
      canvas,
      options: {
        radius: surfaceOptions.radius ?? null,
        smoothing: smoothingOf(surfaceOptions.smoothing),
        material: surfaceOptions.material ?? null,
        tint: surfaceOptions.tint ?? null,
        labelsInGlass: surfaceOptions.labelsInGlass ?? false,
        bleed: surfaceOptions.bleed ?? null,
        overhang: surfaceOptions.overhang ?? 0,
        overhangY: surfaceOptions.overhangY,
        lensHeight: surfaceOptions.lensHeight ?? 0,
        floating: surfaceOptions.floating ?? false,
        appearance: surfaceOptions.appearance ?? null,
        body: surfaceOptions.body ?? true,
        adaptive: surfaceOptions.adaptive ?? null,
        keepsTone: !!surfaceOptions.keepsTone,
        shadowLift: surfaceOptions.shadowLift ?? 0,
        unshown: surfaceOptions.unshown,
        optics: surfaceOptions.optics,
        steady: surfaceOptions.steady ?? false,
        specular: surfaceOptions.specular ?? null,
      },
      lightAngle: RESTING_ANGLE,
      specular: null,
      sentMaterial: null,
      sentShapes: null,
      lifted: surfaceOptions.liftable ?? false,
      adapt: {
        ...initialAdapt(surfaceOptions.appearance ?? appearance()),
        tone: startTone,
        labels: startTone === "dark" ? 1 : 0,
      },
      tone: startTone,
      adaptParent: null,
      fading: false,
      toneListeners: new Set(),
      layers: new Map(),
      shapes: null,
      cssRadii: null,
      styleDirty: true,
      surfaceParent: null,
      rides: element.closest<HTMLElement>("[data-lg-rides]"),
      sentOpacity: NaN,
      still: !!element.closest("[data-lg-still], [data-lg-live]")?.hasAttribute("data-lg-still"),
      radii: capsuleRadii({ width: 0, height: 0 }),
      size: { width: 0, height: 0 },
      border: { left: 0, top: 0 },
      screen: { x: 0, y: 0, width: 0, height: 0 },
      opacity: 1,
      visible: false,
      culled: false,
      measured: false,
      material: null,
      materialKey: "",
      materialInputs: {
        kind: null,
        tintAmount: undefined,
        look: null,
        width: Number.NaN,
        height: Number.NaN,
        tint: null,
        floating: false,
        exiting: false,
        flipping: false,
        mix: Number.NaN,
        levels: null,
        tone: null,
        adapts: false,
        labels: Number.NaN,
        shadowLift: Number.NaN,
      },
      tintCache: { raw: null, dynamic: false, rgba: null, tone: null, frame: -1 },
      reach: 0,
      reachY: 0,
      glassReach: 0,
      glassReachY: 0,
      bleed: [0, 0, 0, 0],
      placedBleed: [0, 0, 0, 0],
      room: null,
      cast: null,
      watch: createRoomWatch(),
      turn: null,
      host: "child",
      offset: { left: 0, top: 0 },
      style: null,
      computedStyle: null,
      visibilityChecked: -1,
      placed: null,
      pendingGeometry: null,
      enterFrom: 0,
      enterPolls: 0,
      labelsShown: false,
      labelsFrom: 0,
      labelsPolls: 0,
      rank: 0,
      handle,
    };

    surfaces.set(element, record);
    syncLight();
    recordsById.set(id, record);
    resizes?.observe(element, { box: "border-box" });
    ranksDirty = true;
    motionDirty = true;
    if (error) fallback(record);
    else {
      // The worker can take seconds to start. Keep a legible CSS body until a frame
      // containing this surface is actually presented, including on warm navigation.
      if (previewsFallback(element, record.options.body && !record.options.unshown))
        element.setAttribute("data-lg-fallback", "");
      // Before the engine has loaded, `startEngine` attaches every surface there is.
      client?.attach(id, canvas);
      // Its content now belongs to the surface.
      capture?.invalidate(element);
    }
    scene.requestFrame();
    // Draw a newly mounted surface in a microtask (after sibling effects register its motion
    // shapes) rather than waiting an extra rAF frame before the worker even sees it.
    if (client && capture) scheduleImmediateDraw();
    tend();
    return handle;
  };

  // ------------------------------------------------------------------------------------------
  // The scene
  // ------------------------------------------------------------------------------------------

  const scene: GlassScene = {
    root,
    telemetry,
    get material() {
      return material;
    },
    get appearance() {
      return appearance();
    },
    get reducedMotion() {
      return motionQuery.matches;
    },
    controllers: gesture,
    get away() {
      return missing;
    },
    onAway(listener) {
      awayListeners.add(listener);
      listener(missing);
      return () => awayListeners.delete(listener);
    },
    get error() {
      return error;
    },
    get resting() {
      return !client && !!engine;
    },
    addSurface,
    surfaceOf(element) {
      return element instanceof HTMLElement ? (surfaces.get(element)?.handle ?? null) : null;
    },
    animate(callback, options) {
      animations.set(callback, options?.movesLayout ?? true);
      scene.requestFrame();
      return () => {
        animations.delete(callback);
      };
    },
    // Coast: remembered while the engine runs too, for when it has rested in between.
    addSource(element, paint) {
      if (destroyed || error) return () => {};
      const source = { element, paint, stop: capture ? capture.addSource(element, paint) : null as (() => void) | null };
      pendingSources.add(source);
      return () => {
        pendingSources.delete(source);
        source.stop?.();
      };
    },
    invalidate(element) {
      if (gesture && element instanceof HTMLElement && surfaces.has(element)) measureAll = true;
      capture?.invalidate(element);
      scene.requestFrame();
    },
    requestFrame() {
      if (destroyed) return;
      dirty = true;
      pacer.wake();
    },
    syncScroll(elements) {
      if (!elements.length || destroyed || error || !capture || !client) return;
      for (const element of elements) if (root.contains(element)) capture.noteScroll(element);
      const page = elements.some((element) => element === doc.scrollingElement);
      visibilityEpoch += 1;
      lastScrollAt = performance.now();
      measureAll = true;
      scene.requestFrame();
      // Draw once, after both axes have reached their actual clamped DOM positions.
      syncedPage = "";
      if (options.presentation === "direct" && client.inFlight() < 2) {
        pacer.drawWithPage();
        if (page) syncedPage = pageAt();
      }
    },
    get layoutChanged() {
      return measureAll || layoutMoving || activity.peek();
    },
    frameOf(element) {
      const waiting = surfaces.get(element)?.pendingGeometry;
      return { next: sequence + 1, shown: waiting ? -1 : presentedFrame };
    },
    glide(element, style, plan) {
      if (motionQuery.matches && glide !== inlineGlide) {
        glide.set(element, null, 0);
        inlineGlide.set(element, style, 0);
        return;
      }
      glide.set(element, style, Number.isNaN(motionAt) ? performance.now() : motionAt, plan);
    },
    drawn() {
      if (destroyed || error || scene.resting) return Promise.resolve();
      return new Promise<void>((resolve) => {
        drawnWaiters.push(resolve);
        // Already settled and on screen: nothing more will be drawn, so release now.
        if (sequence > 0 && presentedFrame >= sequence && settledNow()) releaseDrawn();
        else scene.requestFrame();
      });
    },
    configure(next) {
      if (next.material !== undefined) material = next.material;
      if ("tintAmount" in next) tintAmount = next.tintAmount;
      const before = appearance();
      if (next.appearance !== undefined) appearanceOption = next.appearance;
      const turned = appearance() !== before;
      if (next.telemetry !== undefined) telemetry.setEnabled(next.telemetry);
      if (next.adaptive !== undefined) adaptiveOption = next.adaptive;
      if ("adaptiveTint" in next) adaptiveTint = next.adaptiveTint ?? true;
      if ("adaptiveBlur" in next) adaptiveBlur = next.adaptiveBlur ?? true;
      if (next.specular !== undefined) {
        specularOption = next.specular;
        syncLight();
      }
      for (const record of surfaces.values()) {
        record.material = null;
        record.element.setAttribute("data-lg-appearance", lookOf(record));
        // What it read was the page as it was. Until it reads the new one, labels are the new look's.
        if (!turned || record.options.appearance !== null) continue;
        record.adapt = initialAdapt(appearance());
        // Said here and not in a frame: there is none while the engine rests, as when everything is plain, and one leaves out what isn't on the screen yet.
        if (record.tone === appearance()) continue;
        record.tone = appearance();
        record.element.setAttribute("data-lg-tone", record.tone);
        capture?.invalidate(record.element);
        for (const listener of record.toneListeners) listener(record.tone);
      }
      groupsDirty = true;
      if (next.backdrop !== backdropOption && "backdrop" in next) {
        backdropOption = next.backdrop;
        // The backdrop travels with every patch, so the capture starts over with the new one.
        restartCaptureIfBackdropChanged(true);
      }
      scene.requestFrame();
    },
    createDragPad(element, handlers) {
      if (!gesture) return null;
      return createDragPad(element, handlers, {
        addSampler(read) {
          samplers.add(read);
          return () => samplers.delete(read);
        },
        wake: () => pacer.wake(),
        telemetry,
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      window.clearTimeout(roomTimer);
      window.clearTimeout(reserveTimer);
      window.clearTimeout(restTimer);
      window.clearTimeout(shownTimer);
      root.removeAttribute("data-lg-back");
      returns.stop();
      awayListeners.clear();
      cancelGeometryPoll();
      releaseDrawn();
      // Removing the current entry while iterating a Map is safe.
      for (const record of surfaces.values()) record.handle.remove();
      pacer.destroy();
      if (!error) capture?.destroy();
      unsubscribePresented?.();
      unsubscribeBackdrop?.();
      client?.dispose();
      mutations.disconnect();
      ancestors.disconnect();
      resizes?.disconnect();
      activity.destroy();
      abort.abort();
      colorScheme.removeEventListener?.("change", onScheme);
      fresh?.remove();
      rate?.destroy();
      glide.destroy();
      animations.clear();
      samplers.clear();
      pendingSources.clear();
      backdropChain.length = 0;
      adaptGroups.clear();
      writes.length = 0;
      frameOpacities.clear();
      frameAdapted.clear();
      recordsById.clear();
    },
  };

  pacer.wake();
  if (options.presentation === "direct") {
    load = fetchEngine = () => {
      Promise.all([import("../render/direct"), import("../capture")]).then(
        ([render, capturing]) => ready(render.createDirectRenderClient, capturing.createCapture),
        (thrown: unknown) => fail(`The direct glass renderer failed to load: ${String(thrown)}`),
      );
    };
    tend();
  } else if (loadedModules) {
    ready(loadedModules.createRenderClient, loadedModules.createCapture);
  } else {
    Promise.all([import("../render/client"), import("../capture")]).then(
      ([render, captureModule]) => {
        primeEngineModules(render.createRenderClient, captureModule.createCapture);
        ready(render.createRenderClient, captureModule.createCapture);
      },
      (thrown: unknown) =>
        fail(
          `The glass engine failed to load: ${thrown instanceof Error ? thrown.message : String(thrown)}`,
        ),
    );
  }
  return scene;
}

const positionedInline = new Set(["relative", "absolute", "fixed", "sticky"]);

/**
 * What surfaces can show beyond their resting glass, read from their options: a lens over no body
 * is a switch's or slider's thumb, a lens over a body a tab bar's or segmented control's.
 */
export function preparedMotion(
  records: Iterable<{ readonly options: { readonly body: boolean; readonly lensHeight: number } }>,
): PreparedMotion[] {
  let thumb = false;
  let lens = false;
  for (const { options } of records) {
    if (!(options.lensHeight > 0)) continue;
    if (options.body) lens = true;
    else thumb = true;
  }
  const motion: PreparedMotion[] = [];
  if (thumb) motion.push("thumb");
  if (lens) motion.push("lens");
  return motion;
}

function sameFloats(a: Float32Array, b: Float32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}
