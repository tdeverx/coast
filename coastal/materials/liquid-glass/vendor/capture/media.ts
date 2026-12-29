/**
 * Images, videos and canvases: whether the page may read their pixels, how `object-fit` and
 * `object-position` place them, and turning them into bitmaps at the size they are shown.
 *
 * A cross-origin image without CORS taints any canvas it touches, and the worker cannot upload a
 * tainted bitmap, so those are never sent. Same-origin, `data:` and `blob:` sources are readable,
 * Coast: unless their server sends the browser on to another origin, which no address tells (see `bitmapOf`),
 * except an SVG, which the browser marks unreadable when it holds a `foreignObject` (HTML drawn as
 * an image), whatever its origin; it and anything else are probed once by drawing one pixel and
 * reading it back.
 */

import type { Rect } from "../protocol";
import { lengthOf, splitTop } from "./css";
import { snapshot } from "./snapshot";
import { wipe } from "../render/sheet";

const readable = new Map<string, boolean>();
let probeContext: OffscreenCanvasRenderingContext2D | null | undefined;

/**
 * Whether a source's pixels can be read: a one-pixel readback. Drawing something unreadable into
 * the probe taints it for good, and every readback from it would fail after that, so a failed
 * probe is thrown away and the next check starts on a fresh one.
 */
function pixelsReadable(source: CanvasImageSource): boolean {
  probeContext ??= new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  if (!probeContext) return false;
  try {
    probeContext.clearRect(0, 0, 1, 1);
    probeContext.drawImage(source, 0, 0, 1, 1, 0, 0, 1, 1);
    probeContext.getImageData(0, 0, 1, 1);
    return true;
  } catch {
    probeContext = undefined;
    return false;
  }
}

/** Holds its picture itself, so nobody can send the browser elsewhere for it. */
const inPlace = (src: string): boolean => src.startsWith("data:") || src.startsWith("blob:");

const sameOrigin = (src: string): boolean => {
  if (inPlace(src)) return true;
  try {
    return new URL(src, location.href).origin === location.origin;
  } catch {
    return false;
  }
};

/** A URL that names a photo format: whatever its origin, only an SVG can taint once it has CORS. */
const photo = (src: string): boolean => /\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i.test(src);

/** An SVG given inline, which may hold a `foreignObject` and so taint what it's drawn into. */
const inlineSvg = (src: string): boolean => /^data:image\/svg\+xml[;,]/i.test(src);

/**
 * Whether a loaded image's pixels can be read (and so sent to the worker). The answer depends on
 * how it was fetched as well as where from: the same URL is unreadable without CORS and readable
 * with it.
 */
export function imageReadable(image: HTMLImageElement, src: string): boolean {
  const key = `${image.crossOrigin ?? ""}|${src}`;
  const known = readable.get(key);
  if (known !== undefined) return known;
  if (sameOrigin(src) && !inlineSvg(src)) return true;
  // Loaded with CORS, or not at all. The probe decodes the whole picture and waits for the GPU.
  if (image.crossOrigin !== null && photo(src)) return true;
  const ok = pixelsReadable(image);
  remember(key, ok);
  return ok;
}
function remember(key: string, ok: boolean): void {
  if (readable.size > 2048) readable.clear();
  readable.set(key, ok);
}

/** Whether a video's frames can be read: same origin, CORS, or a media stream. */
export function videoReadable(video: HTMLVideoElement): boolean {
  if (video.srcObject) return true;
  const src = video.currentSrc || video.src;
  if (!src) return false;
  return refusedVideos.get(video) !== src && (sameOrigin(src) || video.crossOrigin !== null);
}

/** Coast: the source of which a frame of this video was read. */
const provenVideos = new WeakMap<HTMLVideoElement, string>();
/** Coast: canvases whose own painter says they only ever hold what it drew. */
const ownCanvases = new WeakSet<HTMLCanvasElement>();
/** Coast: nothing from elsewhere is ever drawn in this canvas, so its frames need no check. */
export const vouchFor = (canvas: HTMLCanvasElement): void => void ownCanvases.add(canvas);
/** Coast: canvases that show a film. The glass treats their pictures as those of the film itself. */
const filmCanvases = new WeakSet<Element>();
export const showsFilm = (canvas: HTMLCanvasElement): void => void filmCanvases.add(canvas);
export const isFilm = (element: Element): boolean => element instanceof HTMLVideoElement || filmCanvases.has(element);
const proven = (source: Element) =>
  source instanceof HTMLVideoElement
    ? provenVideos.get(source) === source.currentSrc
    : source instanceof HTMLCanvasElement && ownCanvases.has(source);

/**
 * Coast: the source of which no frame could be read, so it is not asked again with every frame. Safari on a Mac refuses
 * a video given inline, as `data:`.
 */
const refusedVideos = new WeakMap<HTMLVideoElement, string>();

/** Canvases whose snapshot couldn't be read: tainting is permanent, so they're never sent again. */
const taintedCanvases = new WeakSet<HTMLCanvasElement>();

/**
 * Whether a canvas can be read. It's never asked for a context to find out: asking a canvas that
 * has none yet claims it, for 2D, and a WebGPU or WebGL renderer starting on it a moment later is
 * left without one. Its snapshot is checked instead (`bitmapOf`), and one that couldn't be read
 * is remembered here.
 */
export function canvasReadable(canvas: HTMLCanvasElement): boolean {
  return !taintedCanvases.has(canvas);
}

export interface Placement {
  /** Where the visible part goes, CSS px. */
  readonly dest: Rect;
  /** The visible part of the source, in natural pixels. */
  readonly source: Rect;
  /** The whole object's size on screen, CSS px (for choosing a bitmap size). */
  readonly object: { readonly width: number; readonly height: number };
}

function positionAlong(token: string | undefined, free: number, zoom: number): number {
  if (!token) return free / 2;
  switch (token) {
    case "left":
    case "top":
      return 0;
    case "right":
    case "bottom":
      return free;
    case "center":
      return free / 2;
  }
  const calc = /^calc\(\s*(-?[\d.]+)%\s*([+-])\s*(-?[\d.]+)px\s*\)$/.exec(token);
  if (calc) {
    const offset = Number(calc[3]) * zoom;
    return (Number(calc[1]) / 100) * free + (calc[2] === "-" ? -offset : offset);
  }
  if (token.endsWith("%")) return (Number.parseFloat(token) / 100) * free;
  return (lengthOf(token, free) ?? free / 2) * (token.endsWith("px") ? zoom : 1);
}

/**
 * Place a source of `natural` size in `content` the way `object-fit` and `object-position` do.
 * Natural sizes are image pixels, which CSS treats as CSS px at 1x (then scaled by `zoom`).
 */
export function fitObject(
  fit: string,
  position: string,
  content: Rect,
  natural: { width: number; height: number },
  zoom: number,
): Placement | null {
  const nw = natural.width;
  const nh = natural.height;
  if (!(nw > 0 && nh > 0 && content.width > 0 && content.height > 0)) return null;
  let width = content.width;
  let height = content.height;
  const contain = Math.min(content.width / nw, content.height / nh);
  const cover = Math.max(content.width / nw, content.height / nh);
  switch (fit) {
    case "contain":
      width = nw * contain;
      height = nh * contain;
      break;
    case "cover":
      width = nw * cover;
      height = nh * cover;
      break;
    case "none":
      width = nw * zoom;
      height = nh * zoom;
      break;
    case "scale-down": {
      const s = Math.min(contain, zoom);
      width = nw * s;
      height = nh * s;
      break;
    }
  }
  const [px = "50%", py = "50%"] = splitTop(position, " ");
  const ox = content.x + positionAlong(px, content.width - width, zoom);
  const oy = content.y + positionAlong(py, content.height - height, zoom);
  const x0 = Math.max(content.x, ox);
  const y0 = Math.max(content.y, oy);
  const x1 = Math.min(content.x + content.width, ox + width);
  const y1 = Math.min(content.y + content.height, oy + height);
  if (x1 <= x0 || y1 <= y0) return null;
  const sx = nw / width;
  const sy = nh / height;
  return {
    dest: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
    source: { x: (x0 - ox) * sx, y: (y0 - oy) * sy, width: (x1 - x0) * sx, height: (y1 - y0) * sy },
    object: { width, height },
  };
}

const MAX_SIDE = 4096;

/**
 * Bitmap size for a source shown at `object` CSS px: the natural size, scaled down when it is
 * much larger than the device pixels it covers (no point uploading a 4000 px photo for an avatar).
 */
export function bitmapSize(
  natural: { width: number; height: number },
  object: { width: number; height: number },
  dpr: number,
  vector: boolean,
): { width: number; height: number } {
  const wanted = Math.max(1, object.width * dpr);
  let scale = vector ? wanted / natural.width : Math.min(1, wanted / natural.width);
  scale = Math.min(scale, MAX_SIDE / natural.width, MAX_SIDE / natural.height);
  return {
    width: Math.max(1, Math.round(natural.width * scale)),
    height: Math.max(1, Math.round(natural.height * scale)),
  };
}

const isVectorSrc = (src: string) =>
  /\.svgz?(\?|#|$)/i.test(src) || src.startsWith("data:image/svg");

/** The size an image is drawn from: natural size, or the shown size for SVGs without one. */
export function naturalSize(
  image: HTMLImageElement,
  content: Rect,
): { width: number; height: number; vector: boolean } {
  const src = image.currentSrc || image.src;
  const vector = isVectorSrc(src);
  if (image.naturalWidth > 0 && image.naturalHeight > 0) {
    return { width: image.naturalWidth, height: image.naturalHeight, vector };
  }
  return { width: Math.max(1, content.width), height: Math.max(1, content.height), vector: true };
}

/** Coast: where a frame of a film is drawn to be copied. One for all, as only one frame is copied at a time. */
let frameCanvas: OffscreenCanvas | undefined;

/**
 * Coast: a frame of a film, drawn to a canvas and handed on as that. `createImageBitmap` on a video waits in
 * Safari's engine for the next frame the film shows, up to a whole second when it has just paused or resumed, and
 * the page stands still for it. It also takes several times as long for each frame there. A drawing takes the frame
 * the film has now.
 */
function frameOf(video: HTMLVideoElement, width: number, height: number): ImageBitmap | null {
  try {
    frameCanvas ??= new OffscreenCanvas(width, height);
    if (frameCanvas.width !== width || frameCanvas.height !== height) {
      frameCanvas.width = width;
      frameCanvas.height = height;
    }
    const context = frameCanvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    const bitmap = snapshot(frameCanvas);
    if (proven(video) || pixelsReadable(bitmap)) {
      provenVideos.set(video, video.currentSrc);
      return bitmap;
    }
    bitmap.close();
  } catch {
    // Refused below.
  }
  // What could not be read has spoiled the canvas for every film after it.
  frameCanvas = undefined;
  refusedVideos.set(video, video.currentSrc);
  return null;
}

/** Coast: canvases no frame is in any more. */
const spare: (HTMLCanvasElement & { close(): void })[] = [];

/**
 * Coast: a frame of a film or a canvas in a 2D canvas of its own, which goes to the glass as it is. Firefox
 * copies every `ImageBitmap` into memory and waits for the card to do it, but hands a canvas from one to the other on
 * the card. Null until `bitmapOf` has found that this source can be read. Closing it makes room for another frame.
 */
export function frameOnCard(source: HTMLVideoElement | HTMLCanvasElement, width: number, height: number): ImageBitmap | null {
  if (!proven(source)) return null;
  const canvas = spare.pop() ?? Object.assign(document.createElement("canvas"), {
    close() { if (spare.length < 4 && !spare.includes(canvas)) spare.push(canvas); },
  });
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  wipe(context, 0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

/** Coast: how often each canvas was drawn, for those that say so. */
export const drawings = new WeakMap<Element, number>();
/** Coast: a canvas that says this after every drawing is read again only then, and not with every capture of what is round it. */
export const drew = (canvas: HTMLCanvasElement): void => { drawings.set(canvas, (drawings.get(canvas) ?? 0) + 1); };

/** Decode an element into a premultiplied bitmap of the given size. */
export async function bitmapOf(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  width: number,
  height: number,
): Promise<ImageBitmap | null> {
  // Coast: WebKit copies an image that is loaded but not yet decoded as an empty bitmap, without
  // an error, when the machine is busy. A refused decode is left to the copy below.
  if (source instanceof HTMLImageElement) await source.decode().catch(() => {});
  if (source instanceof HTMLVideoElement) return frameOf(source, width, height);
  try {
    const bitmap = await createImageBitmap(source, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: "high",
      premultiplyAlpha: "premultiply",
    });
    // A canvas or video can hold pixels from another origin: such a bitmap can't go to the worker.
    // Coast: a video is asked once for each source. Asking waits for everything the card has to do,
    // so a trailer that asked with every frame held the page while the hub opened.
    // Coast: a picture from our own address may have come from elsewhere, if the server sent the browser on.
    const src = source instanceof HTMLImageElement ? source.currentSrc || source.src : "";
    const sure = source instanceof HTMLImageElement ? source.crossOrigin !== null || inPlace(src) : proven(source);
    if (sure || pixelsReadable(bitmap)) {
      if (source instanceof HTMLVideoElement) provenVideos.set(source, source.currentSrc);
      return bitmap;
    }
    bitmap.close();
    if (source instanceof HTMLImageElement) {
      const copy = await entryOf(src, true).done;
      // Only now, so that whoever draws it next finds the copy there.
      remember(`|${src}`, false);
      return copy && bitmapOf(copy, width, height);
    }
    if (source instanceof HTMLCanvasElement) taintedCanvases.add(source);
    if (source instanceof HTMLVideoElement) refusedVideos.set(source, source.currentSrc);
    return null;
  } catch {
    // Some engines refuse SVG images here; drawing them through a canvas works everywhere.
    try {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(source, 0, 0, width, height);
      const bitmap = snapshot(canvas);
      if (pixelsReadable(bitmap)) return bitmap;
      bitmap.close();
      return null;
    } catch {
      return null;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Images that are not elements (CSS backgrounds, video posters)
// ---------------------------------------------------------------------------------------------

interface Loaded {
  image: HTMLImageElement | null;
  state: "loading" | "ready" | "failed";
  readonly waiting: Map<Element, (element: Element) => void>;
  /** The picture once it is there and can be read, or null. */
  readonly done: Promise<HTMLImageElement | null>;
}

const LOADED_LIMIT = 512;
const loaded = new Map<string, Loaded>();

/** Coast: always with CORS, also from our own address: the server may send the browser on to another one. */
async function open(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  if (!inPlace(src)) image.crossOrigin = "anonymous";
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
}

/**
 * Coast: past what the browser keeps. A server that only says who may read a picture when it is asked with CORS leaves an
 * answer without that in the browser when the page showed the picture first, and the browser refuses it from there.
 */
async function openAgain(src: string): Promise<HTMLImageElement> {
  const answer = await fetch(src, { cache: "reload", signal: AbortSignal.timeout(AGAIN_MS) });
  if (!answer.ok) throw new Error("No picture");
  const own = URL.createObjectURL(await answer.blob());
  try {
    return await open(own);
  } finally {
    URL.revokeObjectURL(own);
  }
}
const AGAIN_MS = 15000;

/** Coast: `shown` when the page itself shows this picture without CORS, so what the browser keeps of it will be refused. */
function entryOf(url: string, shown = false): Loaded {
  const known = loaded.get(url);
  if (known) return known;
  if (loaded.size >= LOADED_LIMIT) {
    for (const [key, candidate] of loaded) {
      if (candidate.state !== "loading") {
        loaded.delete(key);
        if (loaded.size < LOADED_LIMIT) break;
      }
    }
  }
  const settle = (image: HTMLImageElement | null) => {
    // Decoded but unreadable (an SVG holding HTML): drawn as a placeholder, like a failure.
    const good = image && imageReadable(image, inPlace(image.src) ? image.src : url) ? image : null;
    created.image = good;
    created.state = good ? "ready" : "failed";
    if (good) for (const [waiting, notify] of created.waiting) notify(waiting);
    created.waiting.clear();
    return good;
  };
  const created: Loaded = {
    image: null, state: "loading", waiting: new Map(),
    done: (shown ? openAgain(url) : open(url).catch((refused) => { if (inPlace(url)) throw refused; return openAgain(url); })).catch(() => null).then((image) => settle(image)),
  };
  loaded.set(url, created);
  return created;
}

/**
 * A decoded image for a URL, loaded with CORS so it can be read. Null while loading (the element is
 * invalidated when it arrives) or when it cannot be read.
 */
export function loadImage(
  url: string,
  element: Element,
  onLoad: (element: Element) => void,
): HTMLImageElement | null {
  const entry = entryOf(url);
  if (entry.state === "loading") entry.waiting.set(element, onLoad);
  return entry.image;
}
