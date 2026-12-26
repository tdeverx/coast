import { wipe } from "./sheet";

/** What a worker does with a picture: wait for the card, and send the bytes. */
const READER = `let context;
onmessage = ({ data: { id, bitmap } }) => {
  context ??= new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  context.globalCompositeOperation = "copy";
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  postMessage({ id, bytes: context.getImageData(0, 0, 64, 2).data });
};`;

/** As few device px as Firefox keeps a canvas on the card for (see `wipe`). */
const SIDE = 128;

/** What the first picture holds, to see whether it comes back: a browser set to resist fingerprinting gives others. */
const KNOWN = [32, 160, 224] as const;

/**
 * Coast: reads a few pixels of the glass's canvas without the page waiting for them. Firefox has no such way in WebGL:
 * reading a buffer there waits for all the card was given to do, also when the buffer has long been ready, and while a
 * page scrolls there is always more. So a canvas on the card takes the pixels, and a worker waits for them.
 */
export class Aside {
  private readonly worker: Worker;
  private readonly context: CanvasRenderingContext2D;
  private readonly landed = new Map<number, Uint8ClampedArray>();
  private next = 0;
  /** Whether what was sent first came back as it was. Until then, or if it never does, there is only the way that waits. */
  ready = false;

  /** Null where there can be no worker. */
  static open(): Aside | null {
    try {
      return new Aside();
    } catch {
      return null;
    }
  }

  private constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = SIDE;
    canvas.height = SIDE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("A 2D canvas is not available");
    this.context = context;
    const address = URL.createObjectURL(new Blob([READER], { type: "text/javascript" }));
    this.worker = new Worker(address);
    this.worker.onerror = () => {
      this.ready = false;
    };
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; bytes: Uint8ClampedArray }>) => {
      if (data.id !== 0) {
        this.landed.set(data.id, data.bytes);
        return;
      }
      URL.revokeObjectURL(address);
      this.ready = KNOWN.every((value, index) => Math.abs((data.bytes[index] ?? 0) - value) <= 2);
    };
    context.fillStyle = `rgb(${KNOWN.join()})`;
    context.fillRect(0, 0, SIDE, SIDE);
    this.send();
  }

  /** Read the lowest two rows of `from`, `width` px of them, as they are now. Returns what to ask for them with. */
  read(from: HTMLCanvasElement, width: number): number {
    wipe(this.context, 0, 0, SIDE, SIDE);
    this.context.drawImage(from, 0, from.height - 2, width, 2, 0, 0, width, 2);
    return this.send();
  }

  /** The pixels of `id`, the upper row first, once they are there. */
  take(id: number): Uint8ClampedArray | undefined {
    const bytes = this.landed.get(id);
    this.landed.delete(id);
    return bytes;
  }

  close(): void {
    this.ready = false;
    this.worker.terminate();
    this.landed.clear();
  }

  private send(): number {
    const id = this.next;
    this.next += 1;
    void createImageBitmap(this.context.canvas).then(
      (bitmap) => this.worker.postMessage({ id, bitmap }, [bitmap]),
      () => {
        this.ready = false;
      },
    );
    return id;
  }
}
