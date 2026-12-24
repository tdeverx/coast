import { expect, test } from 'bun:test';
import { clock, saying } from './note';

test('time left reads like a clock', () => {
  expect([252, 60, 59, 0].map(clock)).toEqual(['4:12', '1:00', '0:59', '0:00']);
});
test('a count or a picture that changes is not a new thing to say', () => {
  const note = { id: 'party', title: 'Joss saved you a seat', left: 9 };
  expect(saying({ ...note, left: 8 })).toBe(saying(note));
  expect(saying({ ...note, title: 'You’re in' })).not.toBe(saying(note));
});
