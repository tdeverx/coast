// Where the lettering of a logo is. Round it there may be a glow, rays, dust or a reflection: those are drawn too, but nothing is measured by them.

/** by hand: the four numbers a pixel has, the last of them how much of it is there, and as many steps as that has */
const PIXEL = 4, THERE = 3, STEPS = 256;
/** by hand: less of a pixel than this is only haze. A share of how solid the logo is where it is most, like every share here, so one that is faint all over is measured like any other */
const HAZE = 0.2;
/** by hand: how solid it is where it is most, leaving out the few pixels that are more so than the rest */
const MOST = 0.95;
/**
 * by hand: how solid a pixel of lettering is, how much of what is in a line has to be that for the line to be lettering, and how many pixels at least. Measured on 40 logos:
 * a reflection or dust has 26 in a hundred at the most, and the least of the small lines over a title 54.
 * From side to side the height is known already, so there the thin foot of a letter is enough, or a few pixels of a thin outline in a glow. Of 100 parts the glow beside a letter has 46 at the most, and an outline at least 65.
 */
const ROW = [{ solid: 0.8, share: 0.4, least: 3 }], COLUMN = [{ solid: 0.8, share: 0.1, least: 2 }, { solid: 0.6, share: 0, least: 3 }]; // by hand: as said above

/** A picture and the part of it with the lettering, in its own pixels. */
export type Solid = { left: number; top: number; width: number; height: number; whole: { width: number; height: number } };

/** Finds the lettering in the pixels of a logo. All of it where there is none to find. */
export function solidIn(pixels: ArrayLike<number>, width: number, height: number): Solid {
  const whole = { width, height }, all = { left: 0, top: 0, width, height, whole }, many = new Uint32Array(STEPS);
  let top = 0;
  for (let i = THERE; i < pixels.length; i += PIXEL) { const there = pixels[i]!; many[there]!++; if (there > top) top = there; }
  let left = 0;
  for (let step = Math.floor(top * HAZE) + 1; step < STEPS; step++) left += many[step]!;
  if (!left) return all;
  let most = top;
  for (let over = many[top]!; most > 0 && over < left * (1 - MOST); over += many[most]!) most--;
  /** The first and the last line that is lettering, from one side to the other. */
  const lines = (count: number, across: number, at: (line: number, step: number) => number, ways: typeof ROW) => {
    const is = (line: number) => ways.some(({ solid: from, share, least }) => {
      let some = 0, solid = 0;
      for (let step = 0; step < across; step++) { const there = pixels[at(line, step) * PIXEL + THERE]!; if (there > most * HAZE) some++; if (there >= most * from) solid++; }
      return solid >= least && solid >= some * share;
    });
    let first = 0, last = count - 1;
    while (first < count && !is(first)) first++;
    while (last > first && !is(last)) last--;
    return first < count ? { from: first, many: last - first + 1 } : undefined;
  };
  const rows = lines(height, width, (y, x) => y * width + x, ROW);
  const columns = rows && lines(width, rows.many, (x, y) => (rows.from + y) * width + x, COLUMN);
  return rows && columns ? { left: columns.from, top: rows.from, width: columns.many, height: rows.many, whole } : all;
}

/** by hand: fine enough for the thinnest letters, and read in a moment */
const FINE = 800;
const known = new Map<string, Solid>();
/** What is known of a logo that was measured before, so it has its size before it is there. */
export const solidKnown = (src: string) => known.get(src);
/** The lettering of a picture that has loaded. All of it where the picture may not be read. */
export function solidOf(picture: HTMLImageElement): Solid {
  const src = picture.getAttribute('src') ?? '', had = known.get(src);
  if (had) return had;
  const whole = { width: picture.naturalWidth, height: picture.naturalHeight };
  let solid: Solid = { left: 0, top: 0, ...whole, whole };
  const by = Math.min(1, FINE / Math.max(whole.width, whole.height, 1)), width = Math.max(1, Math.round(whole.width * by)), height = Math.max(1, Math.round(whole.height * by));
  try {
    const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(picture, 0, 0, width, height);
    const found = solidIn(pen.getImageData(0, 0, width, height).data, width, height), across = whole.width / width, down = whole.height / height;
    solid = { left: found.left * across, top: found.top * down, width: found.width * across, height: found.height * down, whole };
  } catch { /* It may not be read, then all of it counts. */ }
  // One that is written out in its own address is made on the page, and would be kept for good.
  if (!src.startsWith('data:')) known.set(src, solid);
  return solid;
}
