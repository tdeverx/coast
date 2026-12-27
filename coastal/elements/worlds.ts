// Three ways to draw a world with its titles going round it: as a planet, round its name, and as wheels that turn past each other.
import { pin, type Drawing } from './leaning';
const TURN = 2 * Math.PI, POSTER = 2 / 3; // by hand: `--shape-poster`
type Round = { slot: string; column: number; of: number; angle: number };

/** So many on one round, evenly. What passes the far side comes back as another. */
const round = (places: number, went: number, many: number): Round[] => Array.from({ length: many ? places : 0 }, (_, i) => {
  const angle = i / places + went, times = Math.floor(angle + 0.25); // by hand: the far side is a quarter before where it begins
  return { slot: `${i} ${times}`, column: i, of: i % many, angle: angle * TURN };
});
/** Nearest is 1, farthest 0. */
const nearness = ({ angle }: Round) => (Math.sin(angle) + 1) / 2;

/** by hand: how far out its titles go, how large they are, the far ones less, and how many places there are */
const OUT = 0.63, TITLE = 0.32, FAR = 0.48, PLACES = 7;
/** An orbit of its own for every planet: how much it leans, either way, how flat it lies, which way round it goes and where it begins. by hand: from almost level to as steep as fits, and always flat enough for the far ones to pass behind the planet */
const orbit = (any: () => number = Math.random) => ({ leans: (any() < 0.5 ? -1 : 1) * (0.08 + 0.32 * any()), flat: 0.06 + 0.06 * any(), way: any() < 0.5 ? -1 : 1, begins: any() });

/** The world's picture round a ball. Each pixel of the ball knows once and for all where it looks, so a turn is only another place to begin. */
function ball() {
  const WIDE = 2048, HIGH = 512; // by hand: a wide picture and its mirror, so it meets itself
  let size = 0, from: Int32Array, light: Float32Array, edge: Uint8ClampedArray, of: HTMLImageElement | undefined, paper: Uint8ClampedArray | undefined, out: ImageData, own: HTMLCanvasElement;
  const learn = (px: number) => {
    size = px; from = new Int32Array(px * px); light = new Float32Array(px * px); edge = new Uint8ClampedArray(px * px); out = new ImageData(px, px);
    own ??= document.createElement('canvas'); own.width = own.height = px;
    for (let i = 0; i < px * px; i++) {
      const x = (((i % px) + 0.5) / px) * 2 - 1, y = ((Math.floor(i / px) + 0.5) / px) * 2 - 1, far = Math.hypot(x, y);
      edge[i] = Math.max(0, Math.min(1, ((1 - far) * px) / 2 + 0.5)) * 255; // by hand: as bright as a pixel gets
      if (!edge[i]) continue;
      const z = Math.sqrt(Math.max(0, 1 - far * far)), across = Math.atan2(x, z) / Math.PI, down = Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5;
      from[i] = Math.min(HIGH - 1, Math.floor(down * HIGH)) * WIDE + (((Math.floor((across / 1.78) * (WIDE / 2)) % WIDE) + WIDE) % WIDE); // by hand: a wide picture once from pole to pole
      light[i] = Math.min(1.12, 0.12 + 1.1 * Math.max(0, -0.42 * x - 0.4 * y + 0.81 * z)); // by hand: lit from above, on the left
    }
  };
  const read = (picture: HTMLImageElement) => {
    of = picture; paper = undefined;
    const sheet = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }), pen = sheet.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(picture, 0, 0, WIDE / 2, HIGH); pen.translate(WIDE, 0); pen.scale(-1, 1); pen.drawImage(picture, 0, 0, WIDE / 2, HIGH);
    try { paper = pen.getImageData(0, 0, WIDE, HIGH).data; } catch { /* it may not be read, then the world is a flat round */ }
  };
  return (pen: CanvasRenderingContext2D, picture: HTMLImageElement, wide: number, sharp: number, went: number) => {
    if (of !== picture) read(picture);
    const px = Math.round(wide * sharp);
    if (!paper) { pen.save(); pen.beginPath(); pen.arc(0, 0, wide / 2, 0, TURN); pen.clip(); pin(pen, { x: -wide / 2, y: -wide / 2, width: wide, height: wide }, 0, picture); pen.restore(); return; }
    if (px !== size) learn(px);
    const { data } = out, begin = WIDE / 4 + Math.floor((((went % 1) + 1) % 1) * WIDE); // by hand: red, green, blue and how much of it
    for (let i = 0; i < edge.length; i++) {
      if (!edge[i]) continue;
      const at = from[i]!, row = at & ~(WIDE - 1), looks = (row | ((at + begin) & (WIDE - 1))) * 4, lit = light[i]!, to = i * 4; // by hand: red, green, blue and how much of it
      data[to] = paper[looks]! * lit; data[to + 1] = paper[looks + 1]! * lit; data[to + 2] = paper[looks + 2]! * lit; data[to + 3] = edge[i]!; // by hand: the colours of one pixel
    }
    own.getContext('2d')!.putImageData(out, 0, 0);
    pen.drawImage(own, -wide / 2, -wide / 2, wide, wide);
  };
}

/** A planet that turns, its titles round it, behind it and before it. On three canvases, so the glass comes over the planet alone. */
export const planet = (): Drawing<Round> => {
  const turns = ball(), { leans, flat, way, begins } = orbit(), cos = Math.cos(leans), sin = Math.sin(leans);
  return {
    pace: () => 0.05, first: 1, // by hand: once round in 20 seconds
    spots: (_, __, went, many) => round(PLACES, way * went + begins, many),
    paint: ({ pen, part, width, height, went, picture, look }, spots) => {
      if (part === 'world') { const art = picture(0); if (art) turns(pen, art, width, look.sharp, -way * went * 0.5); return; }
      for (const one of [...spots].sort((a, b) => nearness(a) - nearness(b))) {
        const near = nearness(one), art = picture(one.of + 1);
        if (!art || (near >= 0.5) !== (part === 'before')) continue;
        const high = height * TITLE * (FAR + (1 - FAR) * near), along = Math.cos(one.angle) * height * OUT, off = Math.sin(one.angle) * height * flat;
        pin(pen, { x: along * cos - off * sin - (high * POSTER) / 2, y: along * sin + off * cos - high / 2, width: high * POSTER, height: high }, (look.corner / 1.6) * (FAR + (1 - FAR) * near), art, (1 - near) * 0.6); // by hand: smaller posters have smaller corners
      }
    },
  };
};

/** Its picture as wide as the card, its name in the middle, and its titles round that in depth. by hand: all the shares */
export const circle: Drawing<Round> = {
  pace: () => 0.06, first: 1, // by hand: once round in about 17 seconds
  spots: (_, __, went, many) => round(7, went, many), // by hand: enough to be a round
  paint: ({ pen, width, height, picture, look }, spots) => {
    const back = picture(0);
    if (back) pin(pen, { x: -width / 2, y: -height / 2, width, height }, 0, back, 0.5);
    const size = height * 0.17, titles = [...spots].sort((a, b) => nearness(a) - nearness(b)), half = titles.length / 2; // by hand: the name, against the card
    titles.forEach((one, i) => {
      if (i === Math.floor(half)) named();
      const near = nearness(one), art = picture(one.of + 1), much = 0.5 + 0.5 * near, high = height * 0.54 * much; // by hand: as large as fits past the name
      if (art) pin(pen, { x: Math.cos(one.angle) * width * 0.41 - (high * POSTER) / 2, y: Math.sin(one.angle) * height * 0.48 - high / 2, width: high * POSTER, height: high }, look.corner * much, art, (1 - near) * 0.55); // by hand: the round is almost as wide as the card, and higher, so it goes past the name
    });
    function named() {
      pen.save(); pen.font = look.font.replace(/[\d.]+px(\s*\/\s*[\d.a-z]+)?/, `${size}px`); pen.fillStyle = look.ink; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      const wide = pen.measureText(look.name).width, fits = Math.min(1, (width * 0.62) / (wide || 1)); // by hand: the longest name keeps free of the sides
      pen.scale(fits, fits); pen.fillText(look.name, 0, 0); pen.restore();
    }
  },
};

type Tooth = Round & { ring: number };
/** Wheels round one point under the card, each past the next, with a poster in every place. by hand: where that point is and how large they are */
const POINT = 1.2, HIGH = 0.56, INNER = 0.92;
export const wheels: Drawing<Tooth> = {
  pace: () => 0.16, first: 1, // by hand: as fast as a wall
  spots: (width, height, went, many, { gap }) => [0, 1, 2].flatMap((ring) => {
    if (!many) return [];
    const high = height * HIGH, middle = height * INNER + ring * (high + gap), step = (high * POSTER + gap) / (middle - high / 2), reach = Math.asin(Math.min(1, width / 2 / (middle - high / 2))) + step;
    const on = ((ring % 2 ? went : -went) * height) / middle + ring * step * 0.4, from = Math.ceil((-reach - on) / step), to = Math.floor((reach - on) / step); // by hand: so the posters of two wheels are not in line
    return Array.from({ length: to - from + 1 }, (_, i): Tooth => ({ slot: `${ring} ${from + i}`, column: ring, ring, of: (((ring * 2 + from + i) % many) + many) % many, angle: on + (from + i) * step }));
  }),
  paint: ({ pen, height, picture, look }, spots) => {
    const high = height * HIGH;
    pen.translate(0, height * POINT);
    for (const { ring, angle, of } of spots) {
      const art = picture(of + 1);
      if (!art) continue;
      pen.save(); pen.rotate(angle);
      pin(pen, { x: (-high * POSTER) / 2, y: -(height * INNER + ring * (high + look.gap)) - high / 2, width: high * POSTER, height: high }, look.corner, art);
      pen.restore();
    }
  },
};
