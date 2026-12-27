import { expect, test } from 'bun:test';
import { cornerReach, insetRadii, radiiOf } from '../materials/liquid-glass/vendor/capture/css';

/** What `corners.css` works out for a corner, and what the browser then says about it. */
function painted(corner: number, side: number) {
  const ease = Math.min(0.8125, Math.max(0, side / (2 * corner) - 1));
  const k = Math.log2(Math.log(2) / -Math.log(1 - 0.292893 / (1 + ease))), radius = `${corner * (1 + ease)}px`;
  return { borderTopLeftRadius: radius, borderTopRightRadius: radius, borderBottomRightRadius: radius, borderBottomLeftRadius: radius, cornerTopLeftShape: `superellipse(${k})` } as unknown as CSSStyleDeclaration;
}

test('the glass gets the corner the system asked for back out of the CSS', () => {
  for (const [corner, side] of [[20, 180], [20, 60], [12, 44]]) for (const radius of radiiOf(painted(corner, side), 300, side, 1)) expect(radius).toBeCloseTo(-corner, 3);
});
test('what is round stays round', () => {
  for (const radius of radiiOf(painted(999, 44), 300, 44, 1)) expect(radius).toBeCloseTo(22, 3);
});
test('a continuous corner stays one inside a border, and reaches further', () => {
  expect(insetRadii([-20, -20, -20, -20], 4, 4, 4, 4)).toEqual([-16, -16, -16, -16]);
  expect(cornerReach([-20, -20, -20, -20])).toBeCloseTo(36.25);
});
