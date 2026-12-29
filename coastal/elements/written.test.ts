import { afterEach, expect, test } from 'bun:test';
import { bareTimed, englishOf, monthFirst, timed, writeAs, written, writtenFrom } from './written';

const at = new Date(2026, 0, 3, 20, 30), early = new Date(2026, 0, 3, 9, 5), later = new Date(2026, 0, 9), day = { day: 'numeric', month: 'long' } as const;
afterEach(() => writeAs());

test('the words are English, the rest is from where the browser is', () => {
  expect(['en-GB', 'en-US', 'de-DE', 'fr', 'nl-NL'].map(englishOf)).toEqual(['en-GB', 'en-US', 'en-DE', 'en-FR', 'en-NL']);
});
test('a day in its own order, and a time on its own clock', () => {
  const all = ['en-GB', 'en-US', 'de-DE'].map((browser) => { writeAs(browser); return [written(at, day), timed(at), timed(early), bareTimed(at), writtenFrom(at, later, day), monthFirst()]; });
  expect(all).toEqual([
    ['3 January', '20:30', '09:05', '20:30', '3 to 9 January', false],
    ['January 3', '8:30\u00a0PM', '9:05\u00a0AM', '8:30', 'January 3 to 9', true],
    ['3 January', '20:30', '09:05', '20:30', '3 to 9 January', false],
  ]);
});
