import { expect, test } from 'bun:test';
import { resolveLinearMask } from './vendor/capture/linear-mask';

const box = { x: 10, y: 100, width: 200, height: 50 };
const style = (more: Partial<CSSStyleDeclaration>) => ({
  maskImage: 'linear-gradient(rgba(0, 0, 0, 0) 100px, rgb(0, 0, 0) 200px)', maskMode: 'match-source', maskOrigin: 'border-box', maskClip: 'border-box', maskComposite: 'add',
  maskSize: '400px 400px', maskPosition: '-100px -150px', maskRepeat: 'no-repeat', ...more,
}) as CSSStyleDeclaration;

test('A mask that is not clipped goes on past the box, and starts at the same place in it', () => {
  const inside = resolveLinearMask(style({}), box, 1)!, past = resolveLinearMask(style({ maskClip: 'no-clip' }), box, 1)!;
  expect(inside.rect).toEqual(box);
  expect(past.rect).toEqual({ x: -90, y: -50, width: 400, height: 400 });
  expect(past.mask.stops).toEqual(inside.mask.stops);
  // How far along the curve a line of the page is, counted from the start of each.
  const along = ({ rect, mask }: typeof past, y: number) => mask.axis[1] * (y - rect.y) + mask.axis[2];
  for (const y of [100, 125, 150]) { expect(along(past, y)).toBeCloseTo((y + 50) / 400, 5); expect(along(inside, y)).toBeCloseTo((y + 50) / 400, 5); }
});
