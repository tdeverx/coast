import { expect, test } from 'bun:test';
import { keysOf, MOST, movedIn, roundIn, withoutIn } from '../src/next/player/queue';

test('only what is still to come is moved or taken out, so what plays stays what plays', () => {
  const queue = ['a', 'b', 'c', 'd', 'e'], said = (next?: string[]) => next?.join('');
  expect([said(movedIn(queue, 1, 4, -1)), said(movedIn(queue, 1, 4, -9)), said(movedIn(queue, 1, 2, 1)), said(movedIn(queue, 1, 2, 9))]).toEqual(['abced', 'abecd', 'abdce', 'abdec']);
  expect([movedIn(queue, 1, 2, -1), movedIn(queue, 1, 1, 1), movedIn(queue, 1, 0, 3), movedIn(queue, 1, 9, -1), movedIn(queue, 1, -1, 1)]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  expect([said(withoutIn(queue, 1, 3)), withoutIn(queue, 1, 1), withoutIn(queue, 1, 0), withoutIn(queue, 1, 9)]).toEqual(['abce', undefined, undefined, undefined]);
  expect(said(movedIn(queue, -1, 3, -9))).toBe('dabce');
  expect(queue.join('')).toBe('abcde');
});

test('the same song twice is two of them, and a party gets as much as it takes', () => {
  expect(keysOf(['a', 'b', 'a', 'a'])).toEqual(['a', 'b', 'a 1', 'a 2']);
  const long = Array.from({ length: 500 }, (_, i) => i);
  for (const at of [0, 10, 250, 499]) { const { list, now } = roundIn(long, at); expect(list).toHaveLength(MOST); expect(list[now]).toBe(at); }
  expect(roundIn([1, 2], 1)).toEqual({ list: [1, 2], now: 1 });
});
