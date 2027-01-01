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
/**
 * by hand: the least of the largest part that has to be lettering by that. A glow or a reflection touches its letters, so some of the part they are in always is: 44 in a hundred at least, in 250 logos.
 * With less, the part is a title that lets a lot through, under or over a small line that does not, and was 1 in a hundred. Then `SEEN` of it is enough: more than haze, and less than its faintest letters.
 */
const PART = 0.2, SEEN = [{ solid: 0.4, share: 0.1, least: 3 }]; // by hand: as said above

/** A picture and the part of it with the lettering, in its own pixels. */
export type Solid = { left: number; top: number; width: number; height: number; whole: { width: number; height: number } };

type Lines = { from: number; many: number };
/** From where the first of two begins to where the last ends. */
const joined = (one?: Lines, other?: Lines): Lines | undefined => {
  if (!one || !other) return one ?? other;
  const from = Math.min(one.from, other.from);
  return { from, many: Math.max(one.from + one.many, other.from + other.many) - from };
};
/** The rows of the largest part of a picture, by how much is in it. Parts have an empty row between them. */
function largest(pixels: ArrayLike<number>, width: number, height: number, haze: number): Lines {
  let found = { from: 0, many: 0 }, much = 0, from = 0, here = 0;
  for (let y = 0; y <= height; y++) {
    let some = 0;
    if (y < height) for (let x = 0; x < width; x++) if (pixels[(y * width + x) * PIXEL + THERE]! > haze) some++;
    here += some;
    if (some) continue;
    if (here > much) { much = here; found = { from, many: y - from }; }
    from = y + 1; here = 0;
  }
  return found;
}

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
  const lines = (count: number, across: number, at: (line: number, step: number) => number, ways: typeof ROW): Lines | undefined => {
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
  const inRows = (from: number, many: number, ways: typeof ROW) => { const found = lines(many, width, (y, x) => (from + y) * width + x, ways); return found && { from: from + found.from, many: found.many }; };
  const part = largest(pixels, width, height, most * HAZE), missed = (inRows(part.from, part.many, ROW)?.many ?? 0) < part.many * PART;
  const rows = joined(inRows(0, height, ROW), missed ? inRows(part.from, part.many, SEEN) : undefined);
  const columns = rows && lines(width, rows.many, (x, y) => (rows.from + y) * width + x, missed ? SEEN : COLUMN);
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
