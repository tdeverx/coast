import {expect, test} from 'bun:test';
import {joinOwnTags, ownTags} from '../src/lib/social/own-tags';

const names = (tags: readonly string[]) => ownTags(tags).map(tag => tag.name);
test('tags that run a library say nothing about a title', () => {
  expect(names(['4K', '4K HDR', '1080p', 'Dolby Vision', 'x265', 'WEB-DL', 'radarr', 'requested', '12 - taylor', 'hide from kids', 'Kids only', 'keep',
    'do not delete', 'watched', 'upgrade', '2024-05', '7', ''])).toEqual([]);
});
test('tags about a title stay as they were given, each once', () => {
  expect(names(['queer', 'Queer ', 'Comfort_watch', 'found family', 'new york', 'private detective', 'shared apartment', 'secret access code', 'blocked road',
    'time loop', 'web', 'the source', 'key', 'new year', 'sharecropper'])).toEqual(
    ['queer', 'Comfort watch', 'found family', 'new york', 'private detective', 'shared apartment', 'secret access code', 'blocked road',
      'time loop', 'web', 'the source', 'key', 'new year', 'sharecropper']);
  // Letters of any alphabet are letters. Only signs are left out.
  expect(names(['クィア', 'драма', '★★★', '--'])).toEqual(['クィア', 'драма']);
});
test('a tag the title already has counts once, also under another name', () => {
  const tmdb = (...list: string[]) => list.map((name, i) => ({id: 'tmdb:' + i, name}));
  const join = (own: string[], tags: string[], genres: string[] = []) => joinOwnTags([...tmdb(...tags), ...ownTags(own)], tmdb(...genres)).map(tag => tag.name);
  expect(join(['queer'], ['lgbt', 'paris'])).toEqual(['lgbt', 'paris']);
  expect(join(['queer'], ['gay theme', 'paris'])).toEqual(['queer', 'gay theme', 'paris']);
  expect(join(['Time Loop', 'Horror', 'comfort watch'], ['time loop'], ['Horror'])).toEqual(['comfort watch', 'time loop']);
  expect(join([], ['lgbt', 'gay'])).toEqual(['lgbt', 'gay']);
});
