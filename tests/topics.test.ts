import {expect, test} from 'bun:test';
import {canonicalTrait, joined, pageTopic, pageTopics, resolveTopics, searchWords, topicName,
  topicPath, topics, wordsFor} from '../src/lib/topics';
import {gameGenres, libraryGenres} from '../src/lib/library';
import {getProviderGenre, providerGenreKey, providerGenres} from '../src/lib/recommendations/row-catalog';

test('each spelling has one destination, one search result and one key, regardless of case', () => {
  const all = new Set<string>();
  for (const {name, trait, words} of topics) {
    for (const word of words) {
      expect(all.has(word)).toBe(false);
      all.add(word);
      const typed = '  ' + word.toUpperCase() + ' ';
      expect(topicPath(typed)).toBe('/genres/' + encodeURIComponent(name));
      expect(pageTopic(typed)?.trait).toBe(trait);
      expect(searchWords(name)).toContain(word);
      expect(canonicalTrait('genre:' + word)).toBe(trait);
      expect(canonicalTrait('tag:' + word)).toBe(trait);
    }
  }
  for (const {words, sides} of joined) for (const word of words) {
    expect(all.has(word)).toBe(false);
    expect(topicPath(word)).toBe(topicPath(sides[0][0]));
    expect(canonicalTrait('genre:' + word)).toBe('genre:' + word);
    expect(searchWords(sides[0][0])).toContain(word);
  }
  expect(canonicalTrait('studio:scifi')).toBe('studio:scifi');
  expect(topicPath('Sci-Fi & Fantasy')).toBe('/genres/Science%20fiction');
});

test('provider ids and filters use one vocabulary without changing provider requests', () => {
  for (const name of [...gameGenres, ...libraryGenres]) expect(pageTopic(name)?.name).toBe(name);
  for (const [key, source] of Object.entries(providerGenres)) expect(pageTopic(key)?.name).toBe(source.label);
  expect(getProviderGenre(providerGenreKey('SCI‑FI', 'show'))?.show).toBe(10765);
  expect(getProviderGenre(providerGenreKey('SciFi', 'movie'))?.movie).toBe(878);
  expect(getProviderGenre(providerGenreKey('Science-fiction', 'book'))?.book).toBe('science fiction');
  expect(getProviderGenre(providerGenreKey('RPG', 'game'))?.game).toBe('Role-playing (RPG)');
  expect(getProviderGenre(providerGenreKey('Platformer', 'game'))?.game).toBe('Platform');
  expect(providerGenreKey('Dark comedy', 'movie')).toBeUndefined();
});

test('narrow titles belong on the wider page only in one direction', () => {
  const pages = (word: string) => pageTopics({genres:[word]}).map(t => t.name);
  expect(pages('Black comedy')).toEqual(['Dark comedy', 'Comedy']);
  expect(pages('Comedy')).toEqual(['Comedy']);
  expect(pages('Synthpop')).toEqual(['Synth-pop', 'Pop']);
  expect(pages('Pop')).toEqual(['Pop']);
  expect(pages('JRPG')).toEqual(['JRPG', 'Role-playing']);
  expect(pages('RPG')).toEqual(['Role-playing']);
  expect(wordsFor('genre:comedy')).toContain('black comedy');
  expect(wordsFor('tag:dark comedy')).not.toContain('comedy');
  expect(topicName('Harbour ballads')).toBe('Harbour ballads');
  const genres = ['Hand / Made', 'Sci-Fi', 'JRPG', 'War & Politics'];
  const input = {manual:true, genres, tags:['unlisted phrase']};
  expect(resolveTopics(input).map(t => t.name)).toEqual(['Hand / Made', 'Science fiction', 'JRPG', 'War & Politics']);
  expect(genres[1]).toBe('Sci-Fi');
});

test('joined labels use only evidence on this title, including both and neither', () => {
  for (const [word, a, b, first, second] of [
    ['Sci-Fi & Fantasy', 'Science fiction', 'Fantasy', 'alien', 'dragon'],
    ['Action & Adventure', 'Action', 'Adventure', 'shootout', 'expedition'],
    ['War & Politics', 'War', 'Politics', 'battlefield', 'election'],
  ]) {
    const split = (...tags:string[]) => resolveTopics({genres:[word],tags})
      .filter(t => t.name===a || t.name===b).map(t => t.name + (t.unsure ? '?' : ''));
    expect(split(first)).toEqual([a]);
    expect(split(second)).toEqual([b]);
    expect(split(first, second)).toEqual([a,b]);
    expect(split()).toEqual([a+'?',b+'?']);
    expect(split('unknown')).toEqual([a+'?',b+'?']);
  }
  expect(pageTopic('Politics')?.trait).toBe('tag:politics');
});

test('queer themes stay apart for a match and have their own pages, and say which one search offers', () => {
  expect(canonicalTrait('tag:queer stories')).toBe('tag:queer');
  expect(topicPath('Queer stories')).toBe('/genres/Queer');
  expect(topicPath('Gay theme')).toBe('/genres/Gay');
  for (const tag of ['LGBTQIA+', 'glbt', 'homosexuality']) expect(resolveTopics({tags:[tag]}).map(t => t.name)).toEqual(['Queer']);
  for (const [tag, name] of [['gay','Gay'], ['lesbian relationship','Lesbian'], ['transgender woman','Transgender'], ['nonbinary','Non-binary'], ["boys' love (bl)","Boys' love"]]) {
    expect(resolveTopics({tags:[tag]}).map(t => t.name)).toEqual([name]);
    expect(pageTopics({tags:[tag]}).map(t => t.name)).toContain('Queer');
    expect(pageTopic(tag)?.searchAs).toBe('Queer');
  }
  expect(pageTopic('Queer')?.searchAs).toBeUndefined();
  for (const tag of ['drag', 'drag racing', 'trans', 'pride', 'homophobia']) expect(resolveTopics({tags:[tag]})).toEqual([]);
});
