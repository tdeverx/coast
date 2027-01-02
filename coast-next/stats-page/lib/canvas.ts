// What both drawings on a canvas need: one as sharp as the screen, the page's own colours, and pictures that have loaded.
export type Colours = { canvas: string; ink: string };
export const colours = (node: Element): Colours => { const all = getComputedStyle(node); return { canvas: all.getPropertyValue('--canvas').trim(), ink: all.getPropertyValue('--ink').trim() }; };
export const sharp = () => Math.min(2, devicePixelRatio || 1);
export const fit = (node: HTMLCanvasElement, w: number, h: number) => { const by = sharp(), W = Math.round(w * by), H = Math.round(h * by); if (node.width !== W || node.height !== H) { node.width = W; node.height = H; } const ink = node.getContext('2d')!; ink.setTransform(by, 0, 0, by, 0, 0); ink.clearRect(0, 0, w, h); return ink; };
const had = new Map<string, Promise<HTMLImageElement>>();
export const loaded = (src: string) => { let one = had.get(src); if (!one) { one = new Promise((done, lost) => { const image = new Image(); image.onload = () => done(image); image.onerror = lost; image.src = src; }); had.set(src, one); } return one; };
