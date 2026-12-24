import type { ClipPolygon, Rect } from '../protocol';
import { MAX_CLIP_POINTS } from '../protocol';

const coordinate = /^([+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?)(%|px)?$/i;

function length(value: string, extent: number, zoom: number): number {
  const token = coordinate.exec(value);
  if (!token) return NaN;
  const n = Number(token[1]);
  if (token[2] === '%') return n * extent / 100;
  if (token[2] === 'px' || n === 0) return n * zoom;
  return NaN;
}

/** Resolve a computed CSS polygon on its default border box. Unsupported expressions fall back. */
export function resolveClipPolygon(value: string, box: Rect, zoom: number) {
  const shape = /^(?:border-box\s+)?polygon\(([^()]*)\)(?:\s+border-box)?$/.exec(value.trim());
  if (!shape) return null;
  const pairs = shape[1]!.split(',').map((pair) => pair.trim());
  const fill = pairs[0] === 'evenodd' || pairs[0] === 'nonzero' ? pairs.shift() : 'nonzero';
  if (pairs.length < 3 || pairs.length > MAX_CLIP_POINTS) return null;
  const points: number[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const pair of pairs) {
    const parts = pair.split(/\s+/);
    if (parts.length !== 2) return null;
    const x = length(parts[0]!, box.width, zoom);
    const y = length(parts[1]!, box.height, zoom);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    points.push(x, y);
  }
  const rect = { x: box.x + minX, y: box.y + minY, width: maxX - minX, height: maxY - minY };
  const polygon: ClipPolygon = {
    evenOdd: fill === 'evenodd',
    points: points.map((n, i) => n - (i % 2 ? minY : minX)),
  };
  return { rect, polygon };
}

type Point = [number, number];

function bounds(box: Rect, points: Point[]) {
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return {
    rect: { x: box.x + x, y: box.y + y, width: Math.max(...xs) - x, height: Math.max(...ys) - y },
    polygon: { evenOdd: false, points: points.flatMap(([px, py]) => [px - x, py - y]) },
  };
}

function position(value: string | undefined, box: Rect, zoom: number): Point | null {
  if (!value) return [box.width / 2, box.height / 2];
  const tokens = value.trim().split(/\s+/);
  const horizontal = (v: string) => v === 'left' || v === 'right';
  const vertical = (v: string) => v === 'top' || v === 'bottom';
  if (tokens.length > 2) {
    const axes: [number | undefined, number | undefined] = [undefined, undefined];
    for (let i = 0; i < tokens.length; i++) {
      const edge = tokens[i]!;
      const axis = horizontal(edge) ? 0 : vertical(edge) ? 1 : -1;
      if (axis === -1 || axes[axis] !== undefined) return null;
      const extent = axis === 0 ? box.width : box.height;
      const next = tokens[i + 1];
      const offset = next && coordinate.test(next) ? length(tokens[++i]!, extent, zoom) : 0;
      axes[axis] = edge === 'right' || edge === 'bottom' ? extent - offset : offset;
    }
    return Number.isFinite(axes[0]) && Number.isFinite(axes[1]) ? axes as Point : null;
  }
  let [x = 'center', y = 'center'] = tokens;
  if (vertical(x) || horizontal(y)) [x, y] = [y, x];
  const result: Point = [
    x === 'left' ? 0 : x === 'right' ? box.width : x === 'center' ? box.width / 2 : length(x, box.width, zoom),
    y === 'top' ? 0 : y === 'bottom' ? box.height : y === 'center' ? box.height / 2 : length(y, box.height, zoom),
  ];
  return result.every(Number.isFinite) ? result : null;
}

function radius(value: string, extent: number, sides: number[], zoom: number) {
  if (value === 'closest-side') return Math.min(...sides);
  if (value === 'farthest-side') return Math.max(...sides);
  return length(value, extent, zoom);
}

function arc(points: Point[], center: Point, rx: number, ry: number, start: number, count: number, step: number) {
  for (let i = 0; i < count; i++) {
    const theta = start + step * i;
    const cosine = Math.cos(theta), sine = Math.sin(theta);
    points.push([center[0] + rx * (Math.abs(cosine) < 1e-14 ? 0 : cosine),
      center[1] + ry * (Math.abs(sine) < 1e-14 ? 0 : sine)]);
  }
}

function quad(tokens: string[], extent: number, zoom: number): [number, number, number, number] | null {
  if (!tokens.length || tokens.length > 4) return null;
  const [a, b = a, c = a, d = b] = tokens.map((v) => length(v, extent, zoom));
  return a !== undefined && [a, b, c, d].every(Number.isFinite) ? [a, b!, c!, d!] : null;
}

function insetShape(value: string, box: Rect, zoom: number) {
  const [offsets, rounded, extra] = value.split(/\s+round\s+/);
  const tokens = offsets!.trim().split(/\s+/);
  const vertical = quad(tokens, box.height, zoom), horizontal = quad(tokens, box.width, zoom);
  if (!vertical || !horizontal || extra !== undefined) return null;
  let [top, , bottom] = vertical, [, right, , left] = horizontal;
  // Opposing offsets over 100% are reduced proportionally, leaving an empty axis.
  if (left + right > box.width) {
    left *= box.width / (left + right);
    right = box.width - left;
  }
  if (top + bottom > box.height) {
    top *= box.height / (top + bottom);
    bottom = box.height - top;
  }
  const x = left, y = top, w = Math.max(0, box.width - (left + right)), h = Math.max(0, box.height - (top + bottom));
  if (rounded === undefined) return bounds(box, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const [widths, heights = widths, excess] = rounded.split('/');
  const rx = quad(widths!.trim().split(/\s+/), w, zoom), ry = quad(heights!.trim().split(/\s+/), h, zoom);
  if (!rx || !ry || excess !== undefined || [...rx, ...ry].some((n) => n < 0)) return null;
  // A zero sum places no restriction on the scaling ratio.
  const limit = (edge: number, sum: number) => sum > 0 ? edge / sum : 1;
  const factor = Math.min(1, limit(w, rx[0] + rx[1]), limit(w, rx[2] + rx[3]),
    limit(h, ry[0] + ry[3]), limit(h, ry[1] + ry[2]));
  const points: Point[] = [];
  for (let i = 0; i < 4; i++) {
    const dx = rx[i]! * factor, dy = ry[i]! * factor;
    const corner: Point = [i === 0 || i === 3 ? x + dx : x + w - dx,
      i < 2 ? y + dy : y + h - dy];
    // Include both ends of each arc so straight edges meet their tangents.
    const count = Math.floor(MAX_CLIP_POINTS / 4);
    arc(points, corner, dx, dy, (i + 2) * Math.PI / 2, count, Math.PI / (2 * (count - 1)));
  }
  return bounds(box, points);
}

/** CSS basic shapes on the border box. URL, path(), calc() and alternate boxes are not captured. */
export function resolveClipShape(value: string, box: Rect, zoom: number) {
  const polygon = resolveClipPolygon(value, box, zoom);
  if (polygon) return polygon;
  const shape = /^(?:border-box\s+)?(circle|ellipse|inset)\(([^()]*)\)(?:\s+border-box)?$/.exec(value.trim());
  if (!shape) return null;
  const [, name, body = ''] = shape;
  if (name === 'inset') return insetShape(body.trim(), box, zoom);
  const parts = body.trim().split(/(?:^|\s+)at\s+/);
  if (parts.length > 2) return null;
  const center = position(parts[1], box, zoom);
  if (!center) return null;
  const [x, y] = center;
  const horizontal = [Math.abs(x), Math.abs(box.width - x)], vertical = [Math.abs(y), Math.abs(box.height - y)];
  const radii = parts[0]?.trim() ? parts[0].trim().split(/\s+/) : [];
  if (radii.length && radii.length !== (name === 'circle' ? 1 : 2)) return null;
  const rx = radius(radii[0] ?? 'closest-side',
    name === 'circle' ? Math.hypot(box.width, box.height) / Math.SQRT2 : box.width,
    name === 'circle' ? [...horizontal, ...vertical] : horizontal, zoom);
  const ry = name === 'circle' ? rx : radius(radii[1] ?? 'closest-side', box.height, vertical, zoom);
  if (![rx, ry].every(Number.isFinite) || rx < 0 || ry < 0) return null;
  const points: Point[] = [];
  arc(points, center, rx, ry, 0, MAX_CLIP_POINTS, 2 * Math.PI / MAX_CLIP_POINTS);
  return bounds(box, points);
}
