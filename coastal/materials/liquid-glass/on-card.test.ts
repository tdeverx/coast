import { afterEach, beforeEach, expect, test } from 'bun:test';

/** Firefox: what the glass takes from a canvas has to stay a canvas, or the page waits for the graphics card with every picture. */
class Canvas {
  sizes = 0; drawn: unknown[][] = []; cleared = 0; dots = 0; mode = 'source-over';
  #width = 300; #height = 150;
  get width() { return this.#width; } set width(px) { this.#width = px; this.sizes += 1; }
  get height() { return this.#height; } set height(px) { this.#height = px; this.sizes += 1; }
  getContext() { return this.#context; }
  #context = ((canvas: Canvas) => ({
    drawImage: (...how: unknown[]) => canvas.drawn.push(how), clearRect: () => { canvas.cleared += 1; }, fillRect: () => { canvas.dots += 1; },
    set globalCompositeOperation(mode: string) { canvas.mode = mode; },
  }))(this);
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

/** After ten pictures Firefox takes a canvas off the card if nearly all it does is take in new ones. */
test('every canvas a picture goes through does more than take in pictures, and is never replaced with copy', async () => {
  const { createSheet } = await import('./vendor/render/sheet');
  const { frameOnCard, vouchFor } = await import('./vendor/capture/media');
  const glass = new Canvas() as unknown as HTMLCanvasElement;
  const take = createSheet(glass);
  take();
  vouchFor(glass);
  for (const canvas of [take(), frameOnCard(glass, 10, 10)] as unknown as Canvas[])
    expect([canvas.cleared, canvas.dots, canvas.mode]).toEqual([canvas.drawn.length, 4 * canvas.drawn.length, 'source-over']);
});

test('a canvas too small for the card gets room to the left and over the top, and no more than it needs', async () => {
  const { cardRoom } = await import('./vendor/scene/scene');
  for (const dpr of [1, 1.5, 2]) for (const [width, height] of [[52, 52], [44, 24], [20, 20], [300, 20]] as const) {
    const [top, right, bottom, left] = cardRoom([1, 1, 1, 1], { width, height }, dpr);
    const px = (more: number) => (width + right + left - more) * dpr * (height + top + bottom - more) * dpr;
    expect(px(0)).toBeGreaterThanOrEqual(128 * 128);
    if (left > 1) expect(px(1)).toBeLessThan(128 * 128);
    expect([right, bottom]).toEqual([1, 1]);
  }
  const room = [4, 4, 4, 4] as const;
  expect(cardRoom(room, { width: 300, height: 200 }, 1)).toBe(room);
});

test('Firefox and Safari on a Mac show from an element, and a phone does not', async () => {
  const { showsFromElement } = await import('./vendor/scene/ios/detect');
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
  const as = (navigator: object) => { Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true }); return showsFromElement(); };
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
  try {
    expect(as({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0', vendor: '' })).toBe(true);
    expect(as({ userAgent: mac, vendor: 'Apple Computer, Inc.', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(true);
    // An iPad says that it is a Mac.
    expect(as({ userAgent: mac, vendor: 'Apple Computer, Inc.', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(false);
    expect(as({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1', vendor: 'Apple Computer, Inc.', platform: 'iPhone', maxTouchPoints: 5 })).toBe(false);
    expect(as({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', vendor: 'Google Inc.', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
  } finally { Object.defineProperty(globalThis, 'navigator', was); }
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
