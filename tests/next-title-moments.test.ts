import { describe, expect, test } from 'bun:test';
import { friendsOf } from '../src/next/title/friends';
import type { Detail } from '../src/next/title/pages';
import { afterOf, followingIn, lookNote, momentOf, placeAt, rowsOf, sceneAt, setsOf, type Scene } from '../src/next/title/scenes';
import { allOf, counted, episodeAt, partsOf, reached } from '../src/next/title/seasons';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

type View = Detail['item'];
const view = (more: Partial<View>): View => ({ id: 'a', title: 'A', kind: 'movie', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more });
const picture = (at: number) => `/api/v1/artwork/11111111-1111-1111-1111-111111111111/item/chapter?tag=t${at}&index=${at}`;
const scenes: Scene[] = [{ at: 0, name: 'Fog', picture: picture(0) }, { at: 600, picture: picture(1) }, { at: 1200, name: 'She was the captain', picture: picture(2) }];

describe('a movie before, during and after', () => {
  test('which of the three it is', () => {
    expect(momentOf({})).toBe('new');
    expect(momentOf({ left: 40 })).toBe('halfway');
    expect(momentOf({ left: 40, watched: true })).toBe('seen');
  });
  test('trailers come first before you see it, and friends first after', () => {
    expect(rowsOf.new[0]).toBe('media');
    expect(rowsOf.halfway[0]).toBe('cast');
    expect(rowsOf.seen[0]).toBe('friends');
  });
  test('a scene you have reached says its name and shows its picture', () => {
    expect(sceneAt(scenes, 599)).toBe(0);
    const place = placeAt('Ferry', scenes, 700, 900, 1800);
    expect(place).toMatchObject({ name: 'Scene 2', ahead: false, at: '11:40', rest: '−18:20', whole: picture(1), art: `${picture(1)}&size=card` });
    expect(lookNote(place, 700, scenes)).toBe('12 min in, Scene 2');
  });
  test('what is ahead keeps its name to itself, and only the tiniest copy of its picture is asked for', () => {
    const place = placeAt('Ferry', scenes, 1300, 900, 1800);
    expect(place).toMatchObject({ name: 'Scene 3', ahead: true, line: 'Still ahead of you', whole: `${picture(2)}&size=tiny`, art: `${picture(2)}&size=tiny` });
    expect(JSON.stringify(place)).not.toContain('captain');
    expect(lookNote(place, 1300, scenes)).toBe('22 min in, still ahead of you');
  });
  test('without scenes it goes by its own name and keeps its own picture', () => {
    const place = placeAt('Ferry', [], 300, 900, 1800);
    expect(place).toMatchObject({ name: 'Ferry', ahead: false, art: undefined, whole: undefined });
    expect(lookNote(place, 300, [])).toBe('5 min in');
  });
  test('it stands in its smallest collection, and what comes next is the rest of that', () => {
    const items = (...ids: string[]) => ids.map((id) => view({ id }));
    const all = [{ id: 'big', title: 'All', items: items('a', 'b', 'c', 'd') }, { id: 'one', title: 'One', items: items('b') }, { id: 'set', title: 'Set', items: items('a', 'b', 'c') }];
    expect(setsOf('b', all).map(({ id }) => id)).toEqual(['set', 'big']);
    expect(afterOf('b', setsOf('b', all)[0]?.items).map(({ id }) => id)).toEqual(['c']);
    expect(setsOf('z', all)).toEqual([]);
  });
  test('the open collection begins at the one after it, and at itself when it is the last', () => {
    const items = ['a', 'b', 'c'].map((id) => view({ id }));
    expect(['a', 'b', 'c'].map((id) => followingIn(id, items))).toEqual([1, 2, 2]);
  });
  test('its other collections stand right under the open one', () => {
    for (const rows of Object.values(rowsOf)) expect(rows[rows.indexOf('set') + 1]).toBe('sets');
  });
});

describe('what friends made of it', () => {
  const of = { total: 3, friends: [{ username: 'June', rating: 4, watched: true }, { username: 'Theo', watched: true }, { username: 'Ines', watched: false, rating: null }] };
  test('their stars, and nobody who only kept it for later', () => expect(friendsOf(of, false).map(({ says }) => says)).toEqual(['June gave it 4', 'Theo has seen it']));
  test('before you saw it yourself the stars stay out of it', () => {
    expect(friendsOf(of, true).map(({ says }) => says)).toEqual(['June has seen it', 'Theo has seen it']);
  });
});

describe('a whole show in one row', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const one = (id: string, seasonNumber: number, episodeNumber: number, more: Partial<View> = {}) => view({ id, kind: 'episode', title: `Name of ${id}`, seasonNumber, episodeNumber, backdrop: `/${id}.webp`, ...more });
  const list = [one('a', 1, 1, { watched: true }), one('b', 1, 2, { watched: true }), one('c', 2, 1, { progress: 600, duration: 2400 }), one('d', 2, 2), one('e', 2, 3, { available: false, releaseDate: '2027-01-08' }), one('f', 2, 4, { available: false, releaseDate: '2027-01-15' }), one('s', 0, 1)];
  const seasons = [0, 1, 2].map((seasonNumber) => ({ mediaId: `s${seasonNumber}`, seasonNumber })), all = allOf(list, seasons, undefined, now), line = counted(all);
  test('a season begins with its number, and only the next one to come has its day', () => {
    expect(all.map(({ season }) => season?.place)).toEqual([1, undefined, 2, undefined, undefined, undefined, '+']);
    expect(all.map(({ day }) => day && [day.place, day.label])).toEqual([undefined, undefined, undefined, undefined, [8, 'January'], undefined, undefined]);
    expect(all[5]!.line).toBe('Episode 4, 15 January 2027');
  });
  test('a season still to begin has one number and its day in the words over it', () => {
    const from = (releaseDate: string) => allOf([one('a', 1, 1, { watched: true }), one('b', 17, 1, { available: false, releaseDate }), one('c', 17, 2, { available: false, releaseDate: '2027-02-28' })], [], undefined, now).map(({ season, day }) => [season?.place, season?.label, day?.place]);
    expect(from('2027-02-21')).toEqual([[1, undefined, undefined], [17, '21 February', undefined], [undefined, undefined, undefined]]);
    expect(from('2026-12-28')[1]).toEqual([17, 'Tomorrow', undefined]);
    // It has begun: the day goes, and stands before the next one to come as it always did.
    expect(from('2026-12-20')).toEqual([[1, undefined, undefined], [17, undefined, undefined], [undefined, undefined, 28]]);
  });
  test('what you have not begun stays sealed', () => expect(all.map(({ sealed }) => sealed)).toEqual([false, false, false, true, true, true, true]));
  test('the line counts episodes without the specials, and lies in the one you are in', () => {
    expect(line).toHaveLength(6);
    expect(reached(line, list[2])).toBe(2.25);
    expect(partsOf(line)).toEqual([{ at: 0, title: 'Season 1' }, { at: 2, title: 'Season 2' }]);
    expect(episodeAt(line, 2.5, true)).toMatchObject({ id: 'c', name: 'Name of c', line: 'Season 2, episode 1', at: '3 of 6', rest: '3 to go' });
  });
  test('on the line an unseen episode says neither its name nor its picture', () => {
    const there = episodeAt(line, 3, true);
    expect(there).toMatchObject({ name: 'Episode 2', line: 'Season 2', art: undefined });
    expect(episodeAt(line, 99, false)).toMatchObject({ rest: 'The last one', line: undefined });
  });
  test('all caught up it is lit up to the last one you saw, also when the server offers to begin again', () => {
    const seen = counted(allOf([one('a', 1, 1, { watched: true }), one('b', 1, 2, { watched: true }), one('e', 1, 3, { releaseDate: '2027-01-08' })], seasons, undefined, now));
    expect(reached(seen, null)).toBe(2);
    expect(reached(seen, seen[0]!.item)).toBe(2);
  });
  test('a show with only specials counts those', () => expect(counted(allOf([one('s', 0, 1)], seasons, undefined, now))).toHaveLength(1));
});
