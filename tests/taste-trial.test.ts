import { expect, test } from 'bun:test';
import { fitTrial, scoreTrial, starsToMatch, trialTitle, withStatements, type TrialTitle } from '../src/lib/social/taste-trial';

let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const feature = (id: number) => ({ id: String(id), name: String(id) });
const titles = Array.from({ length: 60 }, () => trialTitle({
  genres: [feature(Math.floor(random() * 5)), feature(5 + Math.floor(random() * 5))], cast: Array.from({ length: 4 }, () => feature(Math.floor(random() * 40))),
  directors: [feature(Math.floor(random() * 15))],
}, { score: 5 + 4 * random(), votes: Math.round(5000 * random()) }));

/** Solves m x = b the plain way. */
function eliminate(m: number[][], b: number[]) {
  const a = m.map((row, i) => [...row, b[i]]), n = b.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const times = a[j][i] / a[i][i];
    for (let k = i; k <= n; k++) a[j][k] -= times * a[i][k];
  }
  const x = Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) x[i] = (a[i][n] - x.reduce((sum, v, j) => j > i ? sum + v * a[i][j] : sum, 0)) / a[i][i];
  return x;
}

test('the quick way to read ratings gives what solving them outright gives', () => {
  const stars = titles.map(() => 1 + Math.round(8 * random()) / 2);
  const alike = (a: TrialTitle, b: TrialTitle) => .2088 + a.traits.reduce((sum, [key, v]) => sum + v * (b.traits.find(([other]) => other === key)?.[1] ?? 0), 0);
  const x = eliminate(titles.map((a, i) => titles.map((b, j) => alike(a, b) + (i === j ? .4681 : 0))), stars.map(v => v - 3.546));
  const model = fitTrial(titles, stars);
  for (const title of titles.slice(0, 10)) {
    const plain = 3.546 + titles.reduce((sum, other, i) => sum + x[i] * alike(title, other), 0);
    const own = title.traits.reduce((sum, [key, v]) => sum + v * (model.own.weights.get(key) ?? 0), model.own.base);
    expect(own).toBeCloseTo(plain, 4);
  }
});

test('it tells someone who agrees with everyone from someone who thinks the opposite', () => {
  const agrees = fitTrial(titles, titles.map(t => Math.min(5, Math.max(.5, 3.4 + t.audience)))), against = fitTrial(titles, titles.map(t => Math.min(5, Math.max(.5, 3.4 - t.audience))));
  expect(agrees.kinds[0]).toBeGreaterThan(.8);
  expect(against.kinds[2]).toBeGreaterThan(.8);
  expect(agrees.audience).toBeGreaterThan(.3);
  expect(against.audience).toBeLessThan(0);
});

test('a low opinion of others never hides what their own ratings speak for', () => {
  const loved = { genres: [feature(1)], directors: [feature(1)] };
  const model = fitTrial(Array.from({ length: 12 }, () => trialTitle(loved, { score: 8, votes: 5000 })), Array<number>(12).fill(5));
  expect(scoreTrial(model, trialTitle(loved, { score: 2, votes: 5000 }), 0)).toBeGreaterThanOrEqual(50 * .75);
  expect(scoreTrial(model, trialTitle(loved, { score: 2, votes: 5000 }), 60)).toBeGreaterThanOrEqual(50);
  expect(scoreTrial(model, trialTitle({}), 10, { exception: 88 })).toBeGreaterThanOrEqual(88);
});

test('with few ratings today counts for less, and what someone said moves both the same way', () => {
  const model = fitTrial(titles.slice(0, 5), [5, 4, 4, 5, 4]), title = trialTitle({});
  const spread = (growing: boolean) => scoreTrial(model, title, 100, { growing }) - scoreTrial(model, title, 60, { growing });
  expect(spread(true)).toBeLessThan(spread(false));
  expect(withStatements(60, 50, 50)).toBe(60);
  expect(withStatements(60, 50, 75)).toBe(80);
  expect(withStatements(60, 50, 25)).toBe(30);
  expect([1, 3, 4, 5].map(starsToMatch)).toEqual([10, 50, 80, 100]);
});
