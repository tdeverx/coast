import { expect, test } from 'bun:test';
import { minBendRadius, samplePage } from '../src/lib/reading/reader/physical/page-geometry';

const width = 2.8, height = 4.25, steps = 100;
const grabs = [{ v: .5, pullY: 0 }, { v: .02, pullY: 0 }, { v: .98, pullY: 0 }, { v: .5, pullY: .5 }, { v: .5, pullY: -.5 }, { v: .02, pullY: .4 }, { v: .98, pullY: -1 }];
const row = (progress: number, v: number, grab: typeof grabs[number]) => Array.from({ length: steps + 1 }, (_, i) => samplePage(i / steps, v, progress, { width, height, curl: .45, restCurl: .36, stiffness: .4, grab }));

function tightest(points: ReturnType<typeof row>) {
  let radius = Infinity;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = points.slice(i - 1, i + 2), d = [b.x - a.x, b.y - a.y, b.z - a.z], e = [c.x - b.x, c.y - b.y, c.z - b.z];
    const length = Math.hypot(...d), cosine = d.reduce((sum, value, axis) => sum + value * e[axis], 0) / length / Math.hypot(...e);
    radius = Math.min(radius, length / Math.max(1e-6, Math.acos(Math.min(1, cosine))));
  }
  return radius;
}

test('a turning page keeps a wide bend from every grab and pull', () => {
  for (const grab of grabs) for (let p = .02; p < 1; p += .02) for (const v of [0, .5, 1])
    expect(tightest(row(p, v, grab))).toBeGreaterThan(width * minBendRadius * .9);
});

test('the free edge lands last instead of sliding flat across the next page', () => {
  for (const grab of grabs) for (let p = .5; p <= .86; p += .02) {
    const points = row(p, grab.v, grab);
    expect(points[steps].z).toBeGreaterThan(Math.max(...points.map(point => point.z)) - width * .001);
  }
});

test('pulling up or down lifts and bends the page while the binding stays fixed', () => {
  const plain = samplePage(1, .02, .25, { width, height, stiffness: .4, grab: { v: .02, pullY: 0 } });
  const pulled = samplePage(1, .02, .25, { width, height, stiffness: .4, grab: { v: .02, pullY: .4 } });
  expect(pulled.z).toBeGreaterThan(plain.z + width * .1);
  for (const grab of grabs) for (const v of [0, .5, 1]) {
    const point = samplePage(0, v, .5, { width, height, stiffness: .4, grab });
    expect(point.x).toBe(0);
    expect(point.y).toBeCloseTo((v - .5) * height);
    expect(point.z).toBeCloseTo(0);
  }
});
