// The name of a network, a studio or a world as it is drawn: its logo, or else its name in letters. It is part of the drawing it stands on, so the glass over that sees it too.
import type { Frame } from './leaning';
import { solidOf } from './solid';

/** A logo, or a name to write in this font. */
export type Sign = { logo?: HTMLImageElement; name: string; font: string; spacing?: string };
type Rgb = [red: number, green: number, blue: number];
/** by hand: the six pieces of the colour wheel, and the four numbers a pixel has */
const PIECES = 6, PIXEL = 4;
/** A colour to paint with, and how much of it. by hand: as bright as a pixel gets */
const paint = (colour: Rgb, much = 1) => `color(srgb ${colour.map((part) => part / 255).join(' ')} / ${much})`;
const WHITE: Rgb = [255, 255, 255], BLACK: Rgb = [0, 0, 0]; // by hand: as said above
/** What a logo is made of. `colour`: the one it is known by, if it has one. `plain`: it is of one colour, so nothing is lost when it is drawn in another. `carved`: it has light letters in something darker. */
export type Made = { colour?: Rgb; plain: boolean; carved: boolean };

const lightness = ([red, green, blue]: Rgb) => (red * 0.299 + green * 0.587 + blue * 0.114) / 255; // by hand: how light an eye finds each colour
const strength = ([red, green, blue]: Rgb) => (Math.max(red, green, blue) - Math.min(red, green, blue)) / 255; // by hand: as bright as a pixel gets
const hue = ([red, green, blue]: Rgb) => { const most = Math.max(red, green, blue), wide = most - Math.min(red, green, blue) || 1; return ((most === red ? (green - blue) / wide + PIECES : most === green ? (blue - red) / wide + PIECES / 3 : (red - green) / wide + (2 * PIECES) / 3) % PIECES) / PIECES; }; // by hand: thirds of the wheel, for red, green and blue
/** by hand: how many hues are told apart, and from where on something is a colour, light, much of the whole, or strong enough for a whole ball */
const HUES = 18, COLOUR = 0.25, LIGHT = 0.85, SOME = 0.08, MOST = 0.85, LETTERS = 0.15, STRONG = 0.55;

/** Reads what a logo is made of from its pixels. */
export function madeOf(pixels: ArrayLike<number>): Made {
  const hues = Array.from({ length: HUES }, () => ({ many: 0, sum: [0, 0, 0] as Rgb }));
  let all = 0, light = 0;
  for (let i = 0; i < pixels.length; i += PIXEL) {
    if (pixels[i + 3]! < 128) continue; // by hand: half there
    const one: Rgb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    all++;
    if (strength(one) > COLOUR) { const own = hues[Math.floor(hue(one) * HUES) % HUES]!; own.many++; one.forEach((part, at) => { own.sum[at]! += part; }); } else if (lightness(one) > LIGHT) light++;
  }
  const top = hues.reduce((best, one) => (one.many > best.many ? one : best)), coloured = hues.reduce((sum, { many }) => sum + many, 0);
  const colour = all && top.many / all >= SOME ? top.sum.map((part) => part / top.many) as Rgb : undefined;
  const dark = all - light - coloured, parts = [top.many, light, dark].map((many) => many / (all || 1));
  return { colour, plain: Math.max(...parts) >= MOST, carved: light / (all || 1) >= LETTERS && light / (all || 1) < 1 - LETTERS };
}
/** The colour a picture is known by, deep enough to stand behind a name. The more of a colour something in it is, the more it says, and one that is nearly grey gets a little more of it. Without any it is a quiet grey. */
export function colourIn(pixels: ArrayLike<number>): Rgb {
  const hues = Array.from({ length: HUES }, () => ({ much: 0, sum: [0, 0, 0] as Rgb }));
  for (let i = 0; i < pixels.length; i += PIXEL) {
    const one: Rgb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!], much = strength(one) ** 2;
    // Each speaks for the hues beside it too, so one colour with a line of hues through it is not two.
    if (much) for (const beside of [-1, 0, 1]) { const own = hues[(Math.floor(hue(one) * HUES) + beside + HUES) % HUES]!; own.much += much; one.forEach((part, at) => { own.sum[at]! += part * much; }); }
  }
  const top = hues.reduce((best, one) => (one.much > best.much ? one : best)), found = top.sum.map((part) => part / top.much) as Rgb;
  if (!(top.much / (pixels.length / PIXEL) > 0.0004)) return [84, 88, 96]; // by hand: a picture in black and white, and the grey for it
  const most = Math.max(...found), rich = Math.max(1, 0.55 / (1 - Math.min(...found) / most)), colour = found.map((part) => Math.max(0, most - (most - part) * rich)) as Rgb; // by hand: enough of a colour to be called one
  const light = lightness(colour), by = light > 0.42 ? 0.42 / light : light < 0.22 ? 0.22 / Math.max(light, 0.02) : 1; // by hand: neither glaring nor lost on a black page
  return colour.map((part) => Math.min(255, part * by)) as Rgb; // by hand: as bright as a pixel gets
}
/** by hand: small enough to read at once, and large enough for thin letters */
const SMALL = 96;
/** Its pixels, small. Nothing where the picture may not be read. */
export function pixelsOf(picture: HTMLImageElement) {
  const by = SMALL / Math.max(picture.naturalWidth, picture.naturalHeight, 1), width = Math.max(1, Math.round(picture.naturalWidth * by)), height = Math.max(1, Math.round(picture.naturalHeight * by));
  const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(picture, 0, 0, width, height);
  try { return pen.getImageData(0, 0, width, height).data; } catch { return undefined; }
}

/** How large a logo is in this much room. A long one is as wide as fits, and one as high as it is wide does not weigh more than that. */
export function roomFor(wide: number, high: number, width: number, height: number) {
  const by = Math.min(width / wide, height / high, Math.sqrt((width * height * 0.5) / (wide * high))); // by hand: half of the room
  return { width: wide * by, height: high * by };
}
/** A name in as many lines as it needs, as large as fits. */
function write(pen: CanvasRenderingContext2D, { name, font, spacing }: Sign, width: number, height: number, most: number) {
  pen.font = font; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
  if (spacing && 'letterSpacing' in pen) pen.letterSpacing = spacing;
  const size = parseFloat(/([\d.]+)px/.exec(pen.font)?.[1] ?? '20'), words = name.split(/\s+/); // by hand: as large as a title, should it not say
  let best = { by: 0, lines: [name] };
  for (let many = 1; many <= Math.min(3, words.length); many++) { // by hand: more lines are too small to read
    const lines: string[] = [], share = pen.measureText(name).width / many;
    for (const word of words) { const last = lines.at(-1); if (last !== undefined && (lines.length === many || pen.measureText(`${last} ${word}`).width <= share * 1.15)) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word); } // by hand: a line may be a little longer than its share
    const by = Math.min(most, width / Math.max(...lines.map((line) => pen.measureText(line).width)), height / (lines.length * size * 1.05)); // by hand: lines close to each other
    if (by > best.by) best = { by, lines };
  }
  pen.scale(best.by, best.by);
  best.lines.forEach((line, i) => pen.fillText(line, 0, (i - (best.lines.length - 1) / 2) * size * 1.05 + size * 0.36)); // by hand: as said above, and half as high as a capital
}

type Paper = { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D };
const paper = (width: number, height: number, sharp: number): Paper => {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width * sharp), height: Math.round(height * sharp) }), pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.scale(sharp, sharp); pen.translate(width / 2, height / 2);
  return { canvas, pen };
};
const again = ({ canvas, pen }: Paper, act: (all: Uint8ClampedArray) => void) => { try { const all = pen.getImageData(0, 0, canvas.width, canvas.height); act(all.data); pen.putImageData(all, 0, 0); } catch { /* it may not be read, then it stays as it came */ } };

/** The sign on its own. `ink`: all of it in this colour, instead of its own. */
function shapeOf(sign: Sign, made: Made | undefined, width: number, height: number, sharp: number, most: number, ink?: Rgb, carve = false) {
  const sheet = paper(width, height, sharp), { pen } = sheet;
  if (!sign.logo) { pen.fillStyle = paint(ink ?? WHITE); pen.save(); write(pen, sign, width, height, most); pen.restore(); return sheet.canvas; }
  // Its lettering is in the middle, and what glows round it still ends inside the sheet.
  const { left, top, width: wide, height: high, whole } = solidOf(sign.logo), x = left + wide / 2, y = top + high / 2;
  const by = Math.min(roomFor(wide, high, width, height).width / wide, width / 2 / Math.max(x, whole.width - x), height / 2 / Math.max(y, whole.height - y));
  pen.imageSmoothingQuality = 'high'; pen.drawImage(sign.logo, -x * by, -y * by, whole.width * by, whole.height * by);
  if (ink) { pen.globalCompositeOperation = 'source-in'; pen.fillStyle = paint(ink); pen.fillRect(-width / 2, -height / 2, width, height); }
  // Light letters in something darker stay letters: what is light is left out of the window.
  else if (carve && made?.carved) again(sheet, (all) => { for (let i = 0; i < all.length; i += PIXEL) all[i + 3] = all[i + 3]! * (1 - Math.min(1, Math.max(0, (lightness([all[i]!, all[i + 1]!, all[i + 2]!]) - 0.5) / 0.35))); }); // by hand: from half light on it begins to go
  return sheet.canvas;
}
const read = (sign: Sign) => { const pixels = sign.logo && pixelsOf(sign.logo); return pixels && madeOf(pixels); };
type Over = (frame: Pick<Frame, 'pen' | 'width' | 'height' | 'look'>, much: number) => void;

/**
 * Where to go through a sign: well inside one of its letters, and as near to its middle as there is such a place. From -0.5 to 0.5, both ways.
 * `holes`: how much of each cell is open, `across` of them in a line.
 */
export function wayThrough(holes: ArrayLike<number>, across: number): { x: number; y: number } {
  const down = holes.length / across, far = Array.from(holes, (much) => (much > 0.5 ? Infinity : 0)), at = (x: number, y: number) => (x < 0 || y < 0 || x >= across || y >= down ? 0 : far[y * across + x]!); // by hand: half open
  // How far each open cell is from the nearest edge: once from the top left, and once back.
  for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) far[y * across + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1);
  for (let y = down - 1; y >= 0; y--) for (let x = across - 1; x >= 0; x--) far[y * across + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1);
  const most = Math.max(...far);
  let best = { x: 0, y: 0 }, least = Infinity;
  if (most > 0) for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
    if (at(x, y) < most * 0.7) continue; // by hand: nearly as much room as there is anywhere
    const spot = { x: (x + 0.5) / across - 0.5, y: (y + 0.5) / down - 0.5 }, off = Math.hypot(spot.x, spot.y);
    if (off < least) { least = off; best = spot; }
  }
  return best;
}
/** by hand: how far in it goes, until no letter is left in sight, and how fine it is looked at for a way through */
const IN = 40, FINE = 160;
/** by hand: how much of a wall its name may take */
const WALL = { width: 0.72, height: 0.5 };
/** A sheet over a wall, with the sign cut out of it: what is behind shows through. `much` is how much of it there is: with less of it one comes nearer and nearer, until one is through a letter. */
export function window(sign: Sign, sheet: string, ink: string): Over {
  const made = read(sign);
  let had: { of: string; canvas: HTMLCanvasElement; through: { x: number; y: number } } | undefined;
  return ({ pen, width, height, look }, much) => {
    if (much <= 0) return;
    const of = `${width} ${height} ${look.sharp}`;
    if (had?.of !== of) {
      const all = paper(width, height, look.sharp), room = { width: width * WALL.width, height: height * WALL.height };
      all.pen.fillStyle = sheet; all.pen.fillRect(-width / 2, -height / 2, width, height);
      all.pen.globalCompositeOperation = 'destination-out';
      all.pen.drawImage(shapeOf(sign, made, room.width, room.height, look.sharp, height / 90 * 2, undefined, true), -room.width / 2, -room.height / 2, room.width, room.height); // by hand: a short name is no more than twice as large as a title
      const small = Object.assign(document.createElement('canvas'), { width: FINE, height: Math.round((FINE * height) / width) }), eye = small.getContext('2d', { willReadFrequently: true })!;
      eye.drawImage(all.canvas, 0, 0, small.width, small.height);
      let through = { x: 0, y: 0 };
      // The logo may not let itself be read, then it goes through the middle.
      try { const { data } = eye.getImageData(0, 0, small.width, small.height), full = data[PIXEL - 1]! || 1; through = wayThrough(Array.from({ length: data.length / PIXEL }, (_, i) => 1 - data[(i + 1) * PIXEL - 1]! / full), small.width); } catch { /* as said above */ }
      had = { of, canvas: all.canvas, through };
    }
    pen.save();
    pen.globalAlpha = 0.3 * much; pen.fillStyle = ink; pen.fillRect(-width / 2, -height / 2, width, height); // by hand: as in Cutout
    const x = had.through.x * width, y = had.through.y * height, near = 1 + (1 - much) ** 2 * IN;
    pen.translate(x, y); pen.scale(near, near); pen.translate(-x, -y);
    if (near > 1) pen.imageSmoothingQuality = 'low';
    pen.globalAlpha = 0.82 * Math.min(1, much * 2); pen.drawImage(had.canvas, -width / 2, -height / 2, width, height); // by hand: dark enough for the name to be read, and the wall still seen
    pen.restore();
  };
}

/** What a ball and the sign on it are painted with. A logo gives the ball its colour when that is a strong one. Gold and other pale ones are only what letters are made of, so then the picture gives it. `ink`: the sign is drawn in that, as it would be lost in its own. */
export function coloursOf(made: Made | undefined, picture: ArrayLike<number> | undefined): { colour: Rgb; ink?: Rgb } {
  const own = made?.colour, strong = own && strength(own) >= STRONG, colour = strong ? own : colourIn(picture ?? []);
  const reads = own && !strong && lightness(own) - lightness(colour) > 0.25; // by hand: apart enough to be read
  return { colour, ink: !made || (made.plain && !reads) ? (lightness(colour) > 0.6 ? BLACK : WHITE) : undefined }; // by hand: from here on black reads better than white
}
/** A ball in the colour of a world, lit from above on the left, with its sign inside. */
export function ball(sign: Sign, picture: HTMLImageElement | undefined): (frame: Pick<Frame, 'pen' | 'width' | 'height' | 'look'>) => void {
  const made = read(sign), { colour, ink } = coloursOf(made, picture && pixelsOf(picture));
  let had: { of: string; canvas: HTMLCanvasElement } | undefined;
  return ({ pen, width, height, look }) => {
    const of = `${width} ${look.sharp}`, inside = { width: width * 0.62, height: height * 0.46 }, r = width / 2; // by hand: as much as fits in a round
    if (had?.of !== of) had = { of, canvas: shapeOf(sign, made, inside.width, inside.height, look.sharp, width / 90, ink) }; // by hand: a short name is not larger than a title on a ball this small
    pen.save();
    pen.beginPath(); pen.arc(0, 0, r, 0, 2 * Math.PI); pen.clip();
    pen.fillStyle = paint(colour); pen.fillRect(-r, -r, width, width);
    pen.drawImage(had.canvas, -inside.width / 2, -inside.height / 2, inside.width, inside.height);
    // The light comes last, so the sign is on the ball and not before it. by hand: where it comes from and how dark the far side is
    const light = pen.createRadialGradient(-0.36 * r, -0.4 * r, 0, -0.18 * r, -0.2 * r, 1.25 * r);
    for (const [at, shade] of [[0, paint(WHITE, 0.2)], [0.45, paint(WHITE, 0)], [0.6, paint(BLACK, 0.08)], [1, paint(BLACK, 0.62)]] as const) light.addColorStop(at, shade); // by hand: as said above
    pen.fillStyle = light; pen.fillRect(-r, -r, width, width);
    pen.restore();
  };
}
