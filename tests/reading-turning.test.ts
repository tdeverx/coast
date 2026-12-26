import { expect, test } from 'bun:test';
import { turnOfKey, turnOfPress } from '../src/lib/reading/reader/turning';

test('the arrow keys turn a page and no other key does', () => {
  expect(turnOfKey('ArrowLeft')).toBe('previous');
  expect(turnOfKey('ArrowRight')).toBe('next');
  for (const key of ['ArrowUp', 'ArrowDown', ' ', 'Enter', 'a', 'Escape']) expect(turnOfKey(key)).toBeUndefined();
});

test('a press on a side or a swipe turns a page, a press in the middle or a drag down does not', () => {
  const width = 900;
  expect(turnOfPress({ from: 100, to: 102, down: 1, width })).toBe('previous');
  expect(turnOfPress({ from: 800, to: 799, down: 0, width })).toBe('next');
  expect(turnOfPress({ from: 450, to: 450, down: 0, width })).toBeUndefined();
  expect(turnOfPress({ from: 600, to: 500, down: 10, width })).toBe('next');
  expect(turnOfPress({ from: 200, to: 320, down: -20, width })).toBe('previous');
  // Marking words or scrolling moves too far for a press and not sideways enough for a swipe.
  expect(turnOfPress({ from: 100, to: 125, down: 2, width })).toBeUndefined();
  expect(turnOfPress({ from: 100, to: 150, down: 90, width })).toBeUndefined();
  expect(turnOfPress({ from: 100, to: 100, down: 0, width: 0 })).toBeUndefined();
});
