import { expect, test } from 'bun:test';
import { resolveClipShape } from '../src/lib/ui/materials/liquid-glass/vendor/capture/polygon';

const box = { x: 100, y: 50, width: 160, height: 80 };

test('circle uses its actual CSS radius and resolves offset keywords', () => {
  const circle = resolveClipShape('circle(10px at right 20px bottom 10px)', box, 2);
  expect(circle?.rect).toEqual({ x: 200, y: 90, width: 40, height: 40 });
  const r = Math.hypot(box.width, box.height) / Math.SQRT2 * 0.5;
  expect(Math.round(resolveClipShape('circle(50%)', box, 1)!.rect.width * 1e6))
    .toBe(Math.round(2 * r * 1e6));
  expect(resolveClipShape('circle(at top right)', box, 1)?.rect)
    .toEqual({ x: 260, y: 50, width: 0, height: 0 });
});

test('ellipse percentage radii are relative to their own axis', () => {
  const ellipse = resolveClipShape('ellipse(25% 50% at 25% 75%) border-box', box, 1);
  expect(ellipse?.rect).toEqual({ x: 100, y: 70, width: 80, height: 80 });
  expect(ellipse?.polygon.points.length).toBe(128);
  expect(ellipse?.polygon.points.slice(0, 2)).toEqual([80, 40]);
});

test('rounded inset uses the inset rectangle and preserves the straight edge tangents', () => {
  const rounded = resolveClipShape('inset(10px 20px round 10% / 50%)', box, 1);
  expect(rounded?.rect).toEqual({ x: 120, y: 60, width: 120, height: 60 });
  expect(rounded?.polygon.points.slice(0, 2)).toEqual([0, 30]);
  expect(rounded?.polygon.points.slice(30, 32)).toEqual([12, 0]);
  expect(resolveClipShape('inset(60% 0 60%)', box, 1)?.rect)
    .toEqual({ x: 100, y: 90, width: 160, height: 0 });
});

test('clip resolver preserves polygon winding and rejects unsupported cases', () => {
  expect(resolveClipShape('polygon(evenodd, 0 0, 100% 0, 50% 100%)', box, 1)?.polygon)
    .toEqual({ evenOdd: true, points: [0, 0, 160, 0, 80, 80] });
  for (const value of [ 'path("M0 0")', 'url(#clip)', 'content-box circle()', 'circle(calc(50% - 5px))' ]) {
    expect(resolveClipShape(value, box, 1)).toBeNull();
  }
});
