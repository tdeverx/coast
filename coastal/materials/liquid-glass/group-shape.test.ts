import { expect, test } from 'bun:test';
import { shapeWithin } from './surface-context';
import type { Shape } from './vendor';

const size = { width: 72, height: 44 };
const body = { role: 'body', rect: { x: 0, y: 0, ...size }, radii: [22, 22, 22, 22] } as unknown as Shape;

test('at rest a member is drawn as it is laid out', () => {
  expect(shapeWithin(body, { x: 10, y: 0, ...size }, size)).toMatchObject({ rect: { x: 10, y: 0, ...size }, radii: [22, 22, 22, 22] });
});

test('pressed and pulled, the glass fills exactly what the button fills', () => {
  const box = { x: -8, y: -4.9, width: 101.3, height: 45.6 };
  const { rect, radii } = shapeWithin(body, box, size);
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(rect[key]).toBeCloseTo(box[key]);
  for (const radius of radii) expect(radius).toBeCloseTo(22.8);
});
