import { expect, test } from 'bun:test';
import type { MediaView } from '../src/lib/ui/types';
import { factSays } from 'coastal';
import { heroOf, upNextOf } from '../src/next/titles';

const view = (more: Partial<MediaView>) => ({ id: 'a', title: 'Low Water', kind: 'episode', showTitle: 'Kestrel Station', seasonNumber: 2, episodeNumber: 1, runtimeMinutes: 47, year: 2026, ...more }) as MediaView;

test('an episode is named by itself, over its series, with where it is in it', () => {
  expect(upNextOf(view({}))).toMatchObject({ name: 'Low Water', path: 'Kestrel Station', facts: ['Season 2', 'Episode 1', '47 min'], note: undefined });
  expect(upNextOf(view({ seasonNumber: 0, runtimeMinutes: undefined })).facts).toEqual(['Specials', 'Episode 1']);
});
test('under the logo of its series it is named once, and the series is not said again', () => {
  const one = upNextOf(view({ logo: '/logo.png' }));
  expect(one).toMatchObject({ name: 'Kestrel Station', logo: '/logo.png', part: 'Low Water', facts: ['Season 2', 'Episode 1', '47 min'] });
  expect(one.path).toBeUndefined();
});
test('a film keeps what the hero says of it anywhere', () => {
  const film = upNextOf(view({ kind: 'movie', title: 'Night Ferry', showTitle: undefined }));
  expect(film.path).toBeUndefined();
  expect(film.facts).toEqual(['Movie', '2026', '47 min']);
});
test('it only says when it starts if it starts by itself', () => {
  expect([undefined, 11.2, 1, 0.4, -1].map((left) => upNextOf(view({}), left).note)).toEqual([undefined, 'Starts in 12 seconds', 'Starts in 1 second', 'Starts now', 'Starts now']);
});

test('what a title is and its genres lead to their pages, for whoever may open those', () => {
  const one = view({ kind: 'movie', genres: ['Science Fiction'] }), says = heroOf(one, {}, true).facts!;
  expect(says[0]).toEqual({ label: 'Movie', href: '/discover?kind=movie' });
  expect(says.at(-1)).toEqual({ label: 'Science fiction', href: '/genres/Science%20fiction' });
  expect(heroOf(one).facts).toEqual(says.map(factSays));
});
