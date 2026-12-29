import { afterEach, beforeEach, expect, test } from 'bun:test';

/** A film cuts from black to white. Glass that shows the picture before that is seen to come late. */
class Canvas {
  width = 100; height = 100; shows = '';
  getContext() { return { drawImage: (from: Canvas) => { this.shows = from.shows; }, clearRect() {}, fillRect() {} }; }
}
const names = ['document', 'HTMLCanvasElement', 'HTMLVideoElement', 'requestAnimationFrame', 'cancelAnimationFrame', 'IntersectionObserver'] as const;
const before = Object.fromEntries(names.map((name) => [name, (globalThis as Record<string, unknown>)[name]]));
let waiting: (() => void)[] = [];
const picture = () => { const now = waiting; waiting = []; for (const run of now) run(); };
beforeEach(() => {
  waiting = [];
  Object.assign(globalThis, { document: { createElement: () => new Canvas() }, HTMLCanvasElement: Canvas, HTMLVideoElement: class {}, IntersectionObserver: undefined, requestAnimationFrame: (run: () => void) => waiting.push(run), cancelAnimationFrame() {} });
});
afterEach(() => { Object.assign(globalThis, before); });

async function filmed() {
  const { Sources } = await import('./vendor/capture/sources'), { drew, vouchFor } = await import('./vendor/capture/media');
  const canvas = new Canvas(), taken: string[] = [];
  let film = 'black', asked = 0;
  vouchFor(canvas as unknown as HTMLCanvasElement);
  const resource = { state: 'pending', refs: 1, width: 0, height: 0 };
  const store = { owned: () => resource, drop() {}, replace(_: unknown, image: Canvas) { Object.assign(resource, { state: 'ready', width: image.width, height: image.height }); taken.push(image.shows); } };
  const sources = new Sources(store as never, () => { asked += 1; }, () => {}, true);
  const stop = sources.add(canvas as unknown as HTMLCanvasElement, () => { if (canvas.shows === film) return; canvas.shows = film; drew(canvas as unknown as HTMLCanvasElement); });
  return { sources, stop, taken, resource, cut: (to: string) => { film = to; }, get asked() { return asked; } };
}

test('glass that is drawn shows the film as it is in that same picture', async () => {
  const film = await filmed();
  const draw = () => { film.sources.paint(); film.sources.take(); };
  // The glass first, as when it was moving before the film came, and then the canvas's own turn.
  draw(); picture();
  expect(film.taken.at(-1)).toBe('black');
  film.cut('white');
  draw(); picture();
  expect(film.taken.at(-1)).toBe('white');
  film.cut('black');
  picture(); draw();
  expect(film.taken.at(-1)).toBe('black');
});

test('it asks for glass only when there is a new picture, and some glass over it', async () => {
  const film = await filmed();
  const draw = () => { film.sources.paint(); film.sources.take(); };
  draw(); picture(); draw();
  const { asked } = film, { length } = film.taken;
  draw(); picture(); draw();
  expect([film.asked, film.taken.length]).toEqual([asked, length]);
  film.resource.refs = 0;
  film.cut('white');
  draw(); picture();
  expect([film.asked, film.taken.length]).toEqual([asked, length]);
  film.stop();
});
