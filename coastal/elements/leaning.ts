// A wall of posters that leans: where each one stands, and the drawing of it. The glass sets straight whatever leans in the page, so the wall is one drawn picture.
import { greysAt, isMarked } from '../materials/grey';
import { answerClock, type Link } from '../materials/linked.svelte';
import { drew } from '../materials/liquid-glass/vendor/capture/media';

export type Spot = { slot: string; column: number; x: number; y: number; width: number; height: number; of: number };

/** by hand: how far it leans, in turns, and how much larger than what it stands in it is, to fill the corners */
export const LEAN = 0.03, OUT = { across: 0.1, down: 0.3 };
/** by hand: `--shape-poster`, for what is drawn */
export const POSTER = 2 / 3;
/** by hand: columns enough to fill the corners too */
const COLUMNS = 3;
/** by hand: where the first and the others begin, and how far they scroll in a second, all as a share of how high the wall is */
const STARTS = [-0.2, -0.42], PACE = 0.035;

/** Before it leans, seen from its middle. `columns` is how many there are, more for a wall as wide as the page. `went` is how far the columns have scrolled, those beside each other in opposite ways, and without an end. `slot` stays with a poster for as long as it is on the wall. */
export function spotsOf(width: number, height: number, gap: number, many: number, went = 0, columns = COLUMNS): Spot[] {
  if (!many) return [];
  const wide = (width + 2 * OUT.across * height - (columns - 1) * gap) / columns, high = wide / POSTER, step = high + gap, end = height / 2 + OUT.down * height;
  return Array.from({ length: columns }, (_, column) => {
    const first = -end + STARTS[column % 2]! * height + (column % 2 ? went : -went), from = Math.floor((-end - first) / step), to = Math.floor((end - first) / step);
    return Array.from({ length: to - from + 1 }, (_, i): Spot => ({ slot: `${column} ${from + i}`, column, x: -width / 2 - OUT.across * height + column * (wide + gap), y: first + (from + i) * step, width: wide, height: high, of: (((column * 2 + from + i) % many) + many) % many }));
  }).flat();
}

/** Which picture each place has. What is there at first is in order. What scrolls in is any of those that are not on the wall already, so it goes on showing something else. */
export function dealt<One extends { slot: string; column: number; of: number } = Spot>(any: () => number = Math.random) {
  let had = new Map<string, number>();
  return (spots: One[], ready: number[]): One[] => {
    const now = new Map<string, number>(), first = !had.size;
    for (const { slot } of spots) { const of = had.get(slot); if (of !== undefined) now.set(slot, of); }
    for (const { slot, of, column } of spots) {
      if (now.has(slot)) continue;
      const taken = new Set(now.values()), beside = new Set([...now].filter(([one]) => one.startsWith(`${column} `)).map(([, one]) => one));
      const fresh = ready.filter((one) => !taken.has(one)), other = ready.filter((one) => !beside.has(one)), from = fresh.length ? fresh : other.length ? other : ready;
      now.set(slot, first || !from.length ? of : from[Math.floor(any() * from.length)]!);
    }
    had = now;
    return spots.map((spot) => ({ ...spot, of: now.get(spot.slot)! }));
  };
}

/** The one corner, as `tokens/corners.css` has it, for what is drawn. */
export function cornered(pen: CanvasRenderingContext2D, { x, y, width, height }: Pick<Spot, 'x' | 'y' | 'width' | 'height'>, corner: number) {
  // by hand: the numbers of `tokens/corners.css`, and points enough for a smooth line
  const ease = Math.min(0.8125, Math.max(0, Math.min(width, height) / (2 * corner) - 1)), far = corner * (1 + ease), bend = Math.log(2) / -Math.log(1 - 0.292893 / (1 + ease)), STEPS = 12;
  pen.beginPath();
  for (const [cx, cy, sx, sy] of [[x + width - far, y + far, 1, -1], [x + width - far, y + height - far, 1, 1], [x + far, y + height - far, -1, 1], [x + far, y + far, -1, -1]] as const) for (let i = 0; i <= STEPS; i++) {
    // Every other corner is walked the other way round, so the line goes on from one to the next.
    const turn = (i / STEPS) * (Math.PI / 2), [a, b] = sx * sy < 0 ? [Math.sin(turn), Math.cos(turn)] : [Math.cos(turn), Math.sin(turn)];
    pen.lineTo(cx + sx * far * a ** (2 / bend), cy + sy * far * b ** (2 / bend));
  }
  pen.closePath();
}

export type Look = { gap: number; corner: number; sharp: number; /** How far what is not there is in black and white, from 0 to 1. */ greys?: number };
export type Frame = { pen: CanvasRenderingContext2D; part: string; width: number; height: number; went: number; picture: (of: number) => HTMLImageElement | undefined; look: Look };
/** What is drawn. `first` is where its posters begin among the pictures, `pace` how far it goes in a second. `spots` says what is on it now, and `paint` draws that on each of its canvases. */
export type Drawing<One extends { slot: string; column: number; of: number } = any> = { pace: (height: number) => number; first: number; spots: (width: number, height: number, went: number, many: number, look: Look) => One[]; paint: (frame: Frame, spots: One[]) => void };

/** A picture that fills its place, with the one corner. */
export function pin(pen: CanvasRenderingContext2D, spot: Pick<Spot, 'x' | 'y' | 'width' | 'height'>, corner: number, picture: HTMLImageElement, dark = 0, greys = 0) {
  const { naturalWidth: from, naturalHeight: high } = picture, fills = Math.max(spot.width / from, spot.height / high), cut = { width: spot.width / fills, height: spot.height / fills };
  pen.save();
  if (corner) { cornered(pen, spot, corner); pen.clip(); }
  pen.drawImage(picture, (from - cut.width) / 2, (high - cut.height) / 2, cut.width, cut.height, spot.x, spot.y, spot.width, spot.height);
  // Of something that is not there. Safari has no filter for what is drawn, so its colour is taken off in one more step.
  if (greys && isMarked(picture.src)) { pen.globalAlpha = greys; pen.globalCompositeOperation = 'saturation'; pen.fillRect(spot.x, spot.y, spot.width, spot.height); pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 1; }
  if (dark) { pen.globalAlpha = dark; pen.fillRect(spot.x, spot.y, spot.width, spot.height); }
  pen.restore();
}

/** A drawing on its canvases. `over` draws what stands on all of it, like a name. Its pictures can come later and there can be more of them, and the ones it has stay where they are. `colours` is how much of them is there of what is pointed at. A switch that is thrown fades on `--motion`, like a picture in the page. */
export function drawnOn<One extends { slot: string; column: number; of: number }>(link: Link, canvases: HTMLCanvasElement[], look: Look, { pace, first, spots, paint }: Drawing<One>, colours = () => 0, over?: (frame: Frame) => void) {
  const main = canvases[0]!, deal = dealt<One>(), pictures: (HTMLImageElement | undefined)[] = [];
  const fade = answerClock();
  let went = 0, many = 0, greys: boolean | undefined, turns = false, drawn = false, stop = () => {};
  /** Whether it is in black and white now. The first time that is so at once, and later it gets there. */
  const colour = () => {
    const next = greysAt(main);
    if (next === greys) return;
    if (greys === undefined) fade.set(Number(next)); else fade.to(Number(next), main);
    greys = next;
    if (turns || fade.value === Number(next)) return;
    turns = true;
    // While it scrolls it is drawn anyway, and once for every picture of the screen is enough.
    stop = link.glide((dt) => { turns = fade.step(Math.min(dt, 0.1)); if (!drawn || !turns) draw(); drawn = false; return turns; }); // by hand: after a pause it does not jump
  };
  const draw = () => {
    const { clientWidth: wide, clientHeight: tall } = main;
    if (!wide || !tall) return;
    colour();
    const now = deal(spots(wide, tall, went, many, look), [...pictures.keys()].filter((at) => at >= first && pictures[at]).map((at) => at - first));
    for (const canvas of canvases) {
      const { clientWidth: width, clientHeight: height } = canvas, pen = canvas.getContext('2d', { willReadFrequently: false });
      if (!pen || !width || !height) continue;
      const w = Math.round(width * look.sharp), h = Math.round(height * look.sharp);
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h);
      pen.scale(w / width, h / height); pen.translate(width / 2, height / 2);
      pen.imageSmoothingQuality = 'high';
      const frame: Frame = { pen, part: canvas.dataset.part ?? '', width, height, went, look: { ...look, greys: fade.value * (1 - Math.min(1, colours())) }, picture: (of) => pictures[of] };
      pen.save(); paint(frame, now); pen.restore();
      over?.(frame);
      drew(canvas);
    }
  };
  return {
    draw,
    /** How many it begins with, before any has loaded. */
    begin: (all: number) => { many = Math.max(0, all - first); },
    /** One has loaded. Beyond those it began with, it waits for its turn to come in. */
    has: (at: number, picture: HTMLImageElement) => { pictures[at] = picture; if (at < many + first) draw(); },
    /** A moment further, at a share of its pace, and drawn. */
    on: (dt: number, share: number) => { went += dt * share * pace(main.clientHeight); draw(); drawn = true; },
    /** It is gone. */
    end: () => stop(),
  };
}

/** by hand: each poster about as wide as a card this many times over the height of the wall */
const PAGE = 0.36;

/** A poster as it is on a wall, cut out and as large as it is drawn. A wall that scrolls draws a dozen of them with every picture, and making each small and round again every time is most of that work. */
const cut = { colour: new WeakMap<HTMLImageElement, { as: string; canvas: HTMLCanvasElement }>(), grey: new WeakMap<HTMLImageElement, { as: string; canvas: HTMLCanvasElement }>() };
function ready(picture: HTMLImageElement, { width, height }: Pick<Spot, 'width' | 'height'>, { corner, sharp }: Look, dark: number, kind: keyof typeof cut) {
  const as = [width, height, corner, sharp, dark].join(' '), had = cut[kind].get(picture);
  if (had?.as === as) return had.canvas;
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(width * sharp), height: Math.ceil(height * sharp) }), pen = canvas.getContext('2d')!;
  pen.scale(canvas.width / width, canvas.height / height); pen.imageSmoothingQuality = 'high';
  pin(pen, { x: 0, y: 0, width, height }, corner, picture, dark, Number(kind === 'grey'));
  cut[kind].set(picture, { as, canvas });
  return canvas;
}
/** A poster in its place. While its colours come or go it is there in both, one over the other, and after that only the one that is seen is kept. */
function put(pen: CanvasRenderingContext2D, picture: HTMLImageElement, spot: Spot, look: Look, dark: number) {
  const greys = isMarked(picture.src) ? look.greys ?? 0 : 0, kinds = greys === 0 ? ['colour'] as const : greys === 1 ? ['grey'] as const : ['colour', 'grey'] as const;
  for (const kind of kinds) {
    if (kind === 'grey') pen.globalAlpha = greys;
    pen.drawImage(ready(picture, spot, look, dark, kind), spot.x, spot.y, spot.width, spot.height);
  }
  pen.globalAlpha = 1;
  if (kinds.length === 1) cut[kinds[0] === 'grey' ? 'colour' : 'grey'].delete(picture);
}

const walls = (columns: (width: number, height: number) => number, dark = 0): Drawing<Spot> => ({
  pace: (height) => PACE * height, first: 0,
  spots: (width, height, went, many, { gap }) => spotsOf(width, height, gap, many, went, columns(width, height)),
  paint: ({ pen, look, picture }, spots) => {
    pen.rotate(LEAN * 2 * Math.PI);
    for (const spot of spots) { const one = picture(spot.of); if (one) put(pen, one, spot, look, dark); }
  },
});
/** As a card. */
export const wall = walls(() => COLUMNS);
/** As wide as the page, for what stands behind words. by hand: a little darker, as posters are light and full of words themselves */
export const page = walls((width, height) => Math.max(COLUMNS, Math.round(width / (height * PAGE))), 0.3);
