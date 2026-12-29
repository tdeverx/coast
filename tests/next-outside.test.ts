import { expect, test } from 'bun:test';
import type { MediaInsights, Review } from '#lib/media/details.js';
import type { Word } from '#lib/social/words.js';
import { existsSync } from 'node:fs';
import { there } from '../src/next/page/sheet';
import { together } from '../src/next/together/model';
import { friendsGave } from '../src/next/together/words';
import { outsideOf, outsideScores, plain, steamSaid, steamScores } from '../src/next/title/outside';

const review = (id: string, more: Partial<Review> = {}): Review => ({ id, author: 'mara', text: 'Lovely.', url: `https://example.com/${id}`, ...more }) as Review;
const from = (source: 'TMDB' | 'Trakt', reviews: Review[], more = {}) => ({ source, reviews, url: 'https://example.com', ...more }) as MediaInsights;

test('words lose what only means something where they were written', () => {
  expect(plain('**Great** <b>fun</b>, [h1]really[/h1] [read on](https://example.com)')).toBe('Great fun, really read on');
  expect(plain('One\r\n\n\n\nTwo')).toBe('One\n\nTwo');
});

test('each place takes its turn, and empty words are left out', () => {
  const all = outsideOf(from('TMDB', [review('1'), review('2'), review('3', { text: ' ' })]), null, from('Trakt', [review('1', { rating: 9 })]));
  expect(all.map(({ id }) => id)).toEqual(['TMDB-1', 'Trakt-1', 'TMDB-2']);
  expect(all[1]).toMatchObject({ stars: 4.5, from: { name: 'mara on Trakt' } });
});

test('what gives something away stays where it was written', () => {
  const [one] = outsideOf(from('Trakt', [review('1', { spoiler: true, text: 'They were dead all along' })]));
  expect(one!.hidden).toBe(true);
  expect(JSON.stringify(one)).not.toContain('dead');
});

test('a score is on the scale of its place, and its pictures are there', () => {
  const all = [...outsideScores(from('TMDB', [], { rating: 7.94, votes: 1200 }), from('Trakt', [], { rating: 8.31 }), from('TMDB', [])), ...steamScores({ items: [], summary: { positive: 94, negative: 6, total: 100 } } as never)];
  expect(all.map(({ score }) => score)).toEqual(['7.9', '83%', '94%']);
  for (const { art, from } of all) for (const file of [art, from.art]) expect(existsSync(`static${file}`)).toBe(true);
  expect(steamScores()).toEqual([]);
});

test('Steam says whether it is recommended, and nobody by name', () => {
  expect(steamSaid({ items: [review('1', { recommendation: false })] } as never)[0]).toMatchObject({ from: { name: 'Someone on Steam' }, verdict: { label: 'Not recommended', good: false } });
});

test('friends have a number together from two on', () => {
  const gave = (...stars: (number | null)[]) => friendsGave(stars.map((one) => ({ stars: one }) as Word));
  expect(gave(4)).toBeUndefined();
  expect(gave(4, null, 4.5, 5)).toEqual({ score: '4.5', line: '3 ratings' });
});

test('the row is there when someone said something or you may', () => {
  const row = (more = {}) => together('reviews', { as: 'quotes', of: 'reviews', title: {} as never, own: false, words: [], ...more });
  expect(there(row())).toBe(false);
  expect(there(row({ own: true }))).toBe(true);
  expect(there(row({ scores: [{ from: { name: 'Steam' }, score: '94%' }] }))).toBe(true);
});
