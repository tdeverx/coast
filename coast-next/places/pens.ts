// What every painter here gets, and the few things they all do.
export type Film = { id: string; name: string; line: string; wide: string; tall: string; /** How much of it there was: a day, a week, how someone liked it. Nothing at all is 0. */ much?: number; /** What its line says once a press has done what it asks for. */ then?: string };
export type Loaded = Film & { full?: HTMLImageElement; poster?: HTMLImageElement; soft?: HTMLCanvasElement; tone: [number, number, number] };
export type View = { pen: CanvasRenderingContext2D; w: number; h: number; films: Loaded[]; corner: number; at: number; /** What the sidebar covers at the end. */ end: number };
/** `x` and `y` are where the pointer is, `near` how much someone is there, from 0 to 1. */
export type Hand = { x: number; y: number; near: number; down: boolean };
export type Scene = {
  /** A moment later. Gives back which film counts now. */
  step: (view: View, hand: Hand, dt: number) => number | undefined;
  draw: (view: View, hand: Hand) => void;
  /** Which film is there, for a press. `true` when the press was for the scene itself. */
  press?: (view: View, x: number, y: number) => number | true | undefined;
  drop?: (view: View, moved: boolean) => void;
  /** A press has done what the line of this one asks for. */
  did?: (which: number) => boolean;
  /** What its button does. */
  go?: (view: View) => void;
  /** It still moves although nobody is there. */
  busy?: () => boolean;
};
export const TURN = Math.PI * 2, mix = (a: number, b: number, much: number) => a + (b - a) * much, clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n)), soft = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
export const rgb = ([r, g, b]: number[], alpha = 1, much = 1) => `rgba(${r! * much},${g! * much},${b! * much},${alpha})`;
export const seed = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const cover = (pen: CanvasRenderingContext2D, one: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) => { const much = Math.max(w / one.width, h / one.height), cw = w / much, ch = h / much; pen.drawImage(one, (one.width - cw) / 2, (one.height - ch) / 2, cw, ch, x, y, w, h); };
export const wrap = (n: number, all: number) => ((n % all) + all) % all;
