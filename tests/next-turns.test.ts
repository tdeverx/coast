import { expect, test } from 'bun:test';
import { thingAt } from '../src/next/places';
import { pageOf, turnOf } from '../src/next/search/turns';

const at = (href: string) => thingAt(new URL(href, 'http://coast'));
const step = (href: string, came?: 'down' | 'left' | 'right') => ({ href, name: '', top: 0, came });
const turn = (from: string, to: string, trail: ReturnType<typeof step>[] = [], came: 'down' | 'left' | 'right' = 'down') => turnOf({ was: at(from), now: at(to), to, trail, came });

test('a page comes up over the one before', () => {
  expect(turn('/for-you', '/media/1')).toEqual({ back: false, side: 'down' });
  expect(turn('/media/1', '/media/2', [step('/for-you')])).toEqual({ back: false, side: 'down' });
  expect(turn('/discover?kind=movie', '/discover?kind=show', [step('/for-you')])).toEqual({ back: false, side: 'down' });
});
test('the other way to see the same comes from its side of the switch', () => {
  expect(turn('/discover?kind=movie', '/library?kind=movie')).toEqual({ back: false, side: 'right' });
  expect(turn('/library?kind=movie', '/discover?kind=movie')).toEqual({ back: false, side: 'left' });
  expect(turn('/for-you', '/planning?view=releases')).toEqual({ back: false, side: 'right' });
  expect(turn('/for-you', '/for-you?view=friends')).toEqual({ back: false, side: 'right' });
  expect(turn('/planning?view=releases', '/for-you?view=friends')).toEqual({ back: false, side: 'left' });
  expect(turn('/planning?view=releases', '/for-you')).toEqual({ back: false, side: 'left' });
  expect(turn('/genres/Drama', '/genres/Drama?view=library')).toEqual({ back: false, side: 'right' });
});
test('going back takes a page away to where it came from', () => {
  expect(turn('/media/1', '/library?kind=movie', [step('/for-you'), step('/library?kind=movie', 'right')])).toEqual({ back: true, side: 'down' });
  expect(turn('/library?kind=movie', '/for-you', [step('/for-you')], 'right')).toEqual({ back: true, side: 'right' });
});
test('a page that was scrolled says how far', () => {
  expect(turn('/media/2', '/media/1', [{ ...step('/media/1'), top: 150 }])).toEqual({ back: true, side: 'down', down: 150 });
});
test('home lies under everything, whatever way led there', () => {
  expect(turn('/media/1', '/for-you', [step('/library?kind=movie')])).toEqual({ back: true, side: 'down' });
});
test('what is sorted or filtered is the same page', () => {
  const page = (href: string) => pageOf(href, at(href), undefined);
  expect(page('/library?kind=movie&genre=Drama')).toBe(page('/library?kind=movie'));
  expect(page('/library?kind=movie')).not.toBe(page('/library?kind=show'));
  expect(page('/library?kind=movie')).not.toBe(page('/discover?kind=movie'));
  expect(page('/media/1')).not.toBe(page('/media/2'));
});
