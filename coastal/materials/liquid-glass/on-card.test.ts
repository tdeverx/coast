import { afterEach, beforeEach, expect, test } from 'bun:test';

/** Firefox: what the glass takes from a canvas has to stay a canvas, or the page waits for the graphics card with every picture. */
class Canvas {
  sizes = 0; drawn: unknown[][] = [];
  #width = 300; #height = 150;
  get width() { return this.#width; } set width(px) { this.#width = px; this.sizes += 1; }
  get height() { return this.#height; } set height(px) { this.#height = px; this.sizes += 1; }
  getContext() { return { drawImage: (...how: unknown[]) => this.drawn.push(how) }; }
}
const names = ['document', 'HTMLCanvasElement', 'HTMLVideoElement', 'HTMLImageElement'] as const;
const before = Object.fromEntries(names.map((name) => [name, (globalThis as Record<string, unknown>)[name]]));
beforeEach(() => { Object.assign(globalThis, { document: { createElement: () => new Canvas() }, HTMLCanvasElement: Canvas, HTMLVideoElement: class {}, HTMLImageElement: class {} }); });
afterEach(() => { Object.assign(globalThis, before); });

test('every picture is drawn once on one sheet, which only changes size when the glass does', async () => {
  const { createSheet } = await import('./vendor/render/sheet');
  const glass = Object.assign(new Canvas(), { width: 512, height: 256 });
  const take = createSheet(glass as unknown as HTMLCanvasElement);
  const sheet = take() as unknown as Canvas;
  expect([sheet.width, sheet.height, sheet.sizes, sheet.drawn.length]).toEqual([512, 256, 2, 1]);
  (sheet as unknown as ImageBitmap).close();
  expect(take() as unknown).toBe(sheet);
  expect([sheet.sizes, sheet.drawn.length]).toEqual([2, 2]);
});

test('a frame keeps its canvas until it is let go of', async () => {
  const { frameOnCard, vouchFor } = await import('./vendor/capture/media');
  const sky = new Canvas() as unknown as HTMLCanvasElement;
  // Whether it can be read is for `bitmapOf` to find out first.
  expect(frameOnCard(sky, 10, 10)).toBeNull();
  vouchFor(sky);
  const one = frameOnCard(sky, 10, 10)!, two = frameOnCard(sky, 10, 10)!;
  expect(two).not.toBe(one);
  one.close(); one.close();
  expect(frameOnCard(sky, 10, 10)).toBe(one);
  expect(frameOnCard(sky, 10, 10)).not.toBe(one);
});

test('only Firefox is Gecko', async () => {
  const { isGecko } = await import('./vendor/scene/ios/detect');
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
  const as = (userAgent: string) => { Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true }); return isGecko(); };
  try {
    expect(as('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0')).toBe(true);
    expect(as('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15')).toBe(false);
    expect(as('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36')).toBe(false);
  } finally { Object.defineProperty(globalThis, 'navigator', was); }
});
