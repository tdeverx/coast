// Placement and fused callout geometry adapted from unzoid/liquid-glass (MIT, ../vendor/LICENSE).
import type { Radii, Rect, Shape } from '../vendor';
import type { Align, Side } from './state';

const margin = 8;
export function placePanel(anchor: Rect, size: { width: number; height: number }, side: Side,
    align: Align, offset: number, alignOffset: number, mode: 'over' | 'beside', view: { width: number; height: number }) {
  const vertical = side === 'top' || side === 'bottom';
  const start = vertical ? anchor.y : anchor.x;
  const length = vertical ? anchor.height : anchor.width;
  const extent = vertical ? view.height : view.width;
  const want = vertical ? size.height : size.width;
  const forward = mode === 'over' ? start + offset : start + length + offset;
  const backward = mode === 'over' ? start + length - offset : start - offset;
  const roomForward = extent - margin - forward;
  const roomBackward = backward - margin;
  const towardsEnd = side === 'bottom' || side === 'right';
  let forwardChosen = towardsEnd;
  if (towardsEnd && want > roomForward && roomBackward > roomForward) forwardChosen = false;
  if (!towardsEnd && want > roomBackward && roomForward > roomBackward) forwardChosen = true;
  const used = Math.max(0, Math.min(want, extent - 2 * margin));
  const main = Math.min(Math.max(forwardChosen ? forward : backward - used, margin), extent - margin - used);
  const crossStart = vertical ? anchor.x : anchor.y;
  const crossLength = vertical ? anchor.width : anchor.height;
  const crossExtent = vertical ? view.width : view.height;
  const crossSize = Math.min(vertical ? size.width : size.height, crossExtent - 2 * margin);
  const cross = align === 'start' ? crossStart + alignOffset
    : align === 'end' ? crossStart + crossLength - crossSize - alignOffset : crossStart + (crossLength - crossSize) / 2;
  const fitted = Math.min(Math.max(cross, margin), crossExtent - margin - crossSize);
  return vertical
    ? { left: fitted, top: main, side: forwardChosen ? 'bottom' : 'top', maxHeight: used } as const
    : { left: main, top: fitted, side: forwardChosen ? 'right' : 'left', maxHeight: crossSize } as const;
}

export function tipRect(size: { width: number; height: number }, radius: number, target: Rect): Rect | null {
  const x = target.x + target.width / 2, y = target.y + target.height / 2;
  const past = [-y, x - size.width, y - size.height, -x];
  const most = Math.max(...past);
  if (most <= 0) return null;
  const side = past.indexOf(most);
  const along = side % 2 === 0 ? size.width : size.height;
  const at = Math.min(Math.max(side % 2 === 0 ? x : y, radius), along - radius) - 5;
  if (side === 0) return { x: at, y: -11, width: 10, height: 12 };
  if (side === 2) return { x: at, y: size.height - 1, width: 10, height: 12 };
  if (side === 1) return { x: size.width - 1, y: at, width: 12, height: 10 };
  return { x: -11, y: at, width: 12, height: 10 };
}

export function calloutShapes(size: { width: number; height: number }, radii: Radii, tip: Rect | null): Shape[] {
  const body: Shape = {
    role: 'body', rect: { x: 0, y: 0, width: size.width, height: size.height }, radii,
    lift: 0, magnify: 1, alpha: 1, merge: 18, tint: null, light: 0,
  };
  return tip ? [body, { ...body, rect: tip, radii: [5, 5, 5, 5] }] : [body];
}

export function headingInto(
  from: { x: number; y: number },
  to: { x: number; y: number },
  box: DOMRect,
): boolean {
  const left = box.left >= from.x - 4 ? box.left : box.right <= from.x + 4 ? box.right : null;
  if (left === null) return false;
  const towards = left > from.x ? to.x - from.x : from.x - to.x;
  if (towards <= 0) return false;
  const a = { x: left, y: box.top - 8 };
  const b = { x: left, y: box.bottom + 8 };
  const side = (
    p: { x: number; y: number },
    q: { x: number; y: number },
    r: { x: number; y: number },
  ) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = side(from, a, to);
  const d2 = side(a, b, to);
  const d3 = side(b, from, to);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

