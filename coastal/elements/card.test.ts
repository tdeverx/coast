import { expect, test } from 'bun:test';
import { closer, moved, placed, poles } from './card';

const badge = (id: string) => ({ id, label: id });

test('a corner shows the first badge in its list that has something to say', () => {
  const where = { 'bottom-left': ['rating', 'match'], 'top-left': ['left'] };
  expect(placed([badge('match'), badge('rating')], where)).toEqual({ 'bottom-left': badge('rating') });
  expect(placed([badge('match'), badge('left')], where)).toEqual({ 'bottom-left': badge('match'), 'top-left': badge('left') });
  expect(placed([], where)).toEqual({});
});
test('a badge is shown once, and one without a corner is not shown', () => {
  expect(placed([badge('match'), badge('saved')], { 'top-left': ['match'], 'bottom-left': ['match'] })).toEqual({ 'top-left': badge('match') });
});
test('a badge that is picked for one corner leaves the other', () => {
  const before = { 'top-left': ['left', 'behind'], 'bottom-left': ['rating'] };
  expect(moved(before, 'bottom-left', ['rating', 'left'])).toEqual({ 'top-left': ['behind'], 'top-right': [], 'bottom-left': ['rating', 'left'], 'bottom-right': [] });
  expect(before['top-left']).toEqual(['left', 'behind']);
});
test('a circle has one place on top and one in its foot, and the left one goes first', () => {
  const where = poles({ 'top-left': ['left'], 'top-right': ['saved'], 'bottom-right': ['friends'] });
  expect(placed([badge('saved'), badge('friends')], where)).toEqual({ 'top-left': badge('saved'), 'bottom-left': badge('friends') });
  expect(placed([badge('saved'), badge('left')], where)).toEqual({ 'top-left': badge('left') });
});

test('two badges drop words only as far as they have to, and get them back', () => {
  expect(closer([90], 0, 100)).toBe(0);
  expect(closer([140], 0, 100)).toBe(1);
  expect(closer([140, 140], 1, 100)).toBe(2);
  expect(closer([140, 140, 80], 2, 100)).toBe(2);
  expect(closer([140, 140, 80], 2, 150)).toBe(1);
  expect(closer([140, 140, 120, 110], 3, 100)).toBe(3);
});
