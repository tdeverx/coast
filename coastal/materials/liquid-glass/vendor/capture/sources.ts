/**
 * Live sources: canvas and video elements whose frames are fed to the worker as they change.
 *
 * Each source owns one bitmap id. A new frame is uploaded under the same id, which the worker
 * writes in place when the size is unchanged (no item update, no repack); a size change
 * recaptures the element so its item's source rect follows. Videos are sampled with
 * `requestVideoFrameCallback` (or every animation frame while playing where that is missing);
 * canvases every animation frame while they are on screen. A frame is only grabbed when the
 * previous one has landed and the element is actually captured.
 */

import type { BitmapStore } from "./bitmaps";
import { bitmapOf, canvasReadable, drawings, frameOnCard, videoReadable } from "./media";
import type { Resource } from "./types";

interface Binding {
  readonly element: HTMLCanvasElement | HTMLVideoElement;
  readonly resource: Resource;
  /** Bitmap size the capture wants, from the element's size on screen. */
  size: { width: number; height: number } | null;
  busy: boolean;
  /** Coast: paints it, and asks for glass if there is something new (see `paint`). */
  paint(): void;
  /** Coast: its picture is wanted at another size. */
  resized(): void;
  /** Coast: takes its picture for the glass that is being drawn, when one is due (see `take`). */
  take(): void;
  stop(): void;
}

export class Sources {
  private readonly bindings = new Map<Element, Binding>();
  private next = 1;

  constructor(
    private readonly store: BitmapStore,
    /** A new frame is queued: the scene should draw. */
    private readonly onFrame: () => void,
    /** The element's capture must be redone (added, removed, resized). */
    private readonly invalidate: (element: Element) => void,
    /** Coast: whether frames can stay on the card (see `frameOnCard`). */
    private readonly onCard = false,
  ) {}

  /** The live resource of an element, telling the source what size to grab at. */
  resourceOf(element: Element, size: { width: number; height: number } | null): Resource | null {
    const binding = this.bindings.get(element);
    if (!binding) return null;
    if (size) {
      // Coast: at another size its picture is taken anew, also of a film that stands still.
      if (binding.size?.width !== size.width || binding.size.height !== size.height) binding.resized();
      binding.size = size;
    }
    return binding.resource;
  }

  /** Coast: brings every canvas up to date whose owner said how, before the scene decides whether there is glass to draw. */
  paint(): void {
    for (const binding of this.bindings.values()) binding.paint();
  }

  /**
   * Coast: the pictures of all canvases as they are now, asked for by the scene as it draws. In a frame callback of their
   * own they came before or after that by chance, and after it the glass showed the picture before.
   */
  take(): void {
    for (const binding of this.bindings.values()) binding.take();
  }

  /** Coast: `paint` draws the canvas if it is not up to date, and says so with `drew`. It is called before each drawing of the glass. */
  add(element: HTMLCanvasElement | HTMLVideoElement, paint?: () => void): () => void {
    const existing = this.bindings.get(element);
    if (existing) return () => this.remove(element, existing);
    const resource = this.store.owned(`source|${this.next++}`);
    let stopped = false;
    let due = false;
    let visible = true;
    /** Coast: how often the canvas was drawn when its picture was last taken. */
    let taken: number | undefined;
    const changed = () => {
      const count = drawings.get(element);
      return count === undefined || count !== taken;
    };
    const ask = () => {
      if (!visible || !wanted() || !changed()) return;
      due = true;
      this.onFrame();
    };
    const cleanups: (() => void)[] = [];
    const binding: Binding = {
      element,
      resource,
      size: null,
      busy: false,
      paint: () => {
        if (!paint || !wanted()) return;
        paint();
        if (drawings.has(element)) ask();
      },
      resized: () => {
        taken = undefined;
      },
      take: () => {
        if (!due) return;
        due = false;
        grab();
      },
      stop: () => {
        stopped = true;
        for (const cleanup of cleanups) cleanup();
      },
    };
    this.bindings.set(element, binding);

    // Only once the element is drawn somewhere (or is waiting for its first frame).
    const wanted = () => !stopped && !binding.busy && (resource.state !== "ready" || resource.refs > 0);
    const landed = (image: ImageBitmap | null) => {
      binding.busy = false;
      if (!image) return;
      if (stopped) {
        image.close();
        return;
      }
      const resized =
        resource.state === "ready" &&
        (resource.width !== image.width || resource.height !== image.height);
      const first = resource.state !== "ready";
      this.store.replace(resource, image);
      if (resized || first) this.invalidate(element);
      this.onFrame();
    };
    const grab = () => {
      if (!wanted()) return;
      const video = element instanceof HTMLVideoElement ? element : null;
      const natural = video
        ? { width: video.videoWidth, height: video.videoHeight }
        : { width: element.width, height: element.height };
      if (!(natural.width > 0 && natural.height > 0)) return;
      if (
        video
          ? !videoReadable(video) || video.readyState < 2
          : !canvasReadable(element as HTMLCanvasElement)
      )
        return;
      const size = binding.size ?? natural;
      binding.busy = true;
      taken = drawings.get(element);
      const kept = this.onCard ? frameOnCard(element, size.width, size.height) : null;
      // Coast: at once, so that it is there for the glass being drawn.
      if (kept) landed(kept);
      else
        bitmapOf(element, size.width, size.height).then(landed, () => {
          binding.busy = false;
        });
    };

    if (element instanceof HTMLVideoElement) {
      if (typeof element.requestVideoFrameCallback === "function") {
        let handle = 0;
        const loop = () => {
          if (stopped) return;
          handle = element.requestVideoFrameCallback(loop);
          grab();
        };
        handle = element.requestVideoFrameCallback(loop);
        cleanups.push(() => element.cancelVideoFrameCallback(handle));
      } else {
        let frame = 0;
        const loop = () => {
          frame = 0;
          if (stopped || element.paused || element.ended) return;
          grab();
          frame = requestAnimationFrame(loop);
        };
        const start = () => {
          if (!frame) frame = requestAnimationFrame(loop);
        };
        element.addEventListener("play", start);
        cleanups.push(() => {
          element.removeEventListener("play", start);
          cancelAnimationFrame(frame);
        });
        start();
      }
      // Paused videos still change frame when seeked or loaded.
      const once = () => grab();
      element.addEventListener("seeked", once);
      element.addEventListener("loadeddata", once);
      cleanups.push(() => {
        element.removeEventListener("seeked", once);
        element.removeEventListener("loadeddata", once);
      });
    } else {
      let frame = 0;
      const loop = () => {
        frame = 0;
        if (stopped || !visible) return;
        ask();
        frame = requestAnimationFrame(loop);
      };
      const observer =
        typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver((entries) => {
              visible = entries.some((entry) => entry.isIntersecting);
              if (visible && !frame) frame = requestAnimationFrame(loop);
            })
          : null;
      observer?.observe(element);
      cleanups.push(() => {
        observer?.disconnect();
        cancelAnimationFrame(frame);
      });
      frame = requestAnimationFrame(loop);
    }
    grab();
    this.invalidate(element);
    return () => this.remove(element, binding);
  }

  private remove(element: Element, binding: Binding): void {
    if (this.bindings.get(element) !== binding) return;
    binding.stop();
    this.bindings.delete(element);
    this.store.drop(binding.resource);
    // Back to a still frame.
    this.invalidate(element);
  }

  dispose(): void {
    for (const binding of this.bindings.values()) binding.stop();
    this.bindings.clear();
  }
}
