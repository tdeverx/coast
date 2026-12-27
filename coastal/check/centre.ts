// Where the middle of an icon is for the eye. It works out what `elements/centre.ts` should say, so that table can never fall behind the pictures.

type Point = [number, number];
type Shape = readonly (readonly [string, Readonly<Record<string, unknown>>])[];

/** Every picture is drawn on a square of 24. */
const MIDDLE = 12;
/** Less than this is under a quarter of a px in a normal icon, and nobody sees it. */
const SEEN = 0.3;
/** One px in a normal icon. Any further and it begins to look off to the other side. */
const MOST = 1.2;

/** Points along a path. Hugeicons only draws with M, L, H, V, C and Z, anything else is an error and not a guess. */
function along(d: string): Point[] {
  const points: Point[] = [], parts = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  let at: Point = [0, 0], start = at, command = '', i = 0;
  const next = () => Number(parts[i++]), to = (point: Point) => points.push((at = point));
  while (i < parts.length) {
    if (/[a-zA-Z]/.test(parts[i]!)) command = parts[i++]!;
    if (command === 'M') { to([next(), next()]); start = at; command = 'L'; }
    else if (command === 'L') to([next(), next()]);
    else if (command === 'H') to([next(), at[1]]);
    else if (command === 'V') to([at[0], next()]);
    else if (command === 'C') {
      const [a, b, c, e]: [Point, Point, Point, Point] = [at, [next(), next()], [next(), next()], [next(), next()]];
      for (let t = 1; t <= 16; t++) { const s = t / 16, r = 1 - s; to([0, 1].map((k) => r ** 3 * a[k]! + 3 * r * r * s * b[k]! + 3 * r * s * s * c[k]! + s ** 3 * e[k]!) as Point); }
    } else if (command === 'Z') at = start;
    else throw new Error(`a path with ${command}, which check/centre.ts cannot follow`);
  }
  return points;
}
const round = ([x, y]: Point, r: number, steps = 32): Point[] => Array.from({ length: steps }, (_, i) => [x + r * Math.cos((i / steps) * 2 * Math.PI), y + r * Math.sin((i / steps) * 2 * Math.PI)]);

/** The outline a tight band round the points would have. */
function band(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const found: Point[] = [];
    for (const point of list) {
      while (found.length > 1) { const [a, b] = found.slice(-2) as [Point, Point]; if ((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0) break; found.pop(); }
      found.push(point);
    }
    return found.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
/** The middle of all it covers: where it would balance. */
function weight(outline: Point[]): Point {
  let area = 0, x = 0, y = 0;
  outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]!, piece = a[0] * b[1] - b[0] * a[1]; area += piece; x += (a[0] + b[0]) * piece; y += (a[1] + b[1]) * piece; });
  return [x / (3 * area), y / (3 * area)];
}
/** The middle of the smallest circle round it: where it is as far from the rim on every side. */
function rim(outline: Point[]): Point {
  let [x, y]: Point = [MIDDLE, MIDDLE];
  for (let step = 2; step < 2000; step++) {
    const far = outline.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) > Math.hypot(a[0] - x, a[1] - y) ? b : a));
    x += (far[0] - x) / step; y += (far[1] - y) / step;
  }
  return [x, y];
}

/**
 * How far a picture has to move to look centred in a circle, on its square of 24. An icon moves only where its weight and its gap to the rim
 * both say so, only as far as both do, and never more than one px in a normal icon. One alone goes too far: by weight an arrow leaves the middle, by the rim a tick does.
 */
export function centreOf(shape: Shape, stroke: number): Point {
  const drawn = shape.flatMap(([tag, values]) => {
    if (tag === 'path') return along(String(values.d));
    if (tag === 'circle') {
      const [a, b, c, d, e, f] = (/^matrix\(([^)]+)\)$/.exec(String(values.transform ?? 'matrix(1 0 0 1 0 0)'))?.[1]?.split(/[\s,]+/) ?? []).map(Number) as [number, number, number, number, number, number];
      if (f === undefined) throw new Error(`a circle with ${values.transform}, which check/centre.ts cannot follow`);
      return round([Number(values.cx), Number(values.cy)], Number(values.r)).map(([x, y]): Point => [a * x + c * y + e, b * x + d * y + f]);
    }
    throw new Error(`a ${tag}, which check/centre.ts cannot follow`);
  });
  const outline = band(band(drawn).flatMap((point) => round(point, stroke / 2)));
  const heavy = weight(outline), even = rim(outline);
  return [0, 1].map((k) => {
    const a = MIDDLE - heavy[k]!, b = MIDDLE - even[k]!, least = a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b), MOST) : 0;
    return Math.abs(least) < SEEN ? 0 : Math.round(least * 10) / 10;
  }) as Point;
}

/** The names in `Icon` and the picture each one has, read from its source: `play: PlayIcon`. */
export function iconsIn(text: string): Record<string, string> {
  const list = /const icons = \{([\s\S]*?)\} as const/.exec(text)?.[1] ?? '';
  return Object.fromEntries([...list.matchAll(/(\w+):\s*(\w+Icon)\b/g)].map(([, name, picture]) => [name!, picture!]));
}
