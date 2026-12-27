import { expect, test } from 'bun:test';
import { lookIn, sized } from '../src/next/player/said';

test('a look that was kept comes back, and whatever is not one is how subtitles come', () => {
  expect(lookIn(JSON.stringify({ size: 130, tint: 'amber', on: 'dark' }))).toEqual({ size: 130, tint: 'amber', on: 'dark' });
  for (const words of [null, '', 'null', '[]', '{"size":"big","tint":"nothing","on":7}']) expect(lookIn(words)).toEqual({ size: 100, tint: 'light', on: 'none' });
  expect(lookIn('{"size":900}').size).toBe(200);
});
test('the size someone picked before still counts until they pick a look', () => {
  expect(lookIn(null, 150).size).toBe(150);
  expect(lookIn('{"size":80}', 150).size).toBe(80);
});
test('smaller and larger go a step at a time and stop at the ends', () => {
  const start = lookIn(null);
  expect(sized(start, 1).size).toBe(110);
  expect(sized({ ...start, size: 50 }, -1).size).toBe(50);
  expect(sized({ ...start, size: 200 }, 1).size).toBe(200);
});
