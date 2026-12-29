import { allocateViewers, partyShare } from '../src/lib/sharing/allocation';
import { minimumSharedBitrate } from '../src/lib/sharing/policy';
import { expect, test } from 'bun:test';
import { reactions } from '../coastal/elements/chat';
import { feltSigns } from '../src/lib/sharing/guest-policy';
import { nextSharePage, opensShare } from '../src/lib/sharing/policy';
import { nextPath } from '../src/lib/interface';
import { crowdOf, detailOf, idOf, shownOf, troubleOf, untilOf, whenOf, type Card } from '../src/next/share/shown';
import { noteOf } from '../src/next/notes/kinds';
import { peopleOf, reviewsOf, scoresOf } from '../src/next/title/about';

const card = { id: 's', kind: 'movie', title: 'Night Ferry', overview: 'A boat.', year: 2025, minutes: 126, season: null, episode: null, genres: ['Drama'], poster: 'p', backdrop: 'b', cover: 'c', by: undefined, about: undefined, logo: undefined, showTitle: undefined, certificate: '12', hasTrailer: false, serverTime: '2026-12-27T20:00:00Z', expiresAt: '2026-12-27T23:00:00Z' } as unknown as Card;

test('a guest answers with the signs of the kit', () => { expect<string[]>([...feltSigns]).toEqual(reactions.map(({ sign }) => sign)); });
test('the page of a link plays through the link, and no shell takes it', () => {
  expect(opensShare('/share') && opensShare(nextSharePage)).toBe(true);
  expect(opensShare('/for-you') || opensShare('/share/abc')).toBe(false);
  expect(nextPath(nextSharePage)).toBeUndefined();
});
test('the page of a movie gets what the link gives away, and nobody twice', () => {
  const detail = detailOf(card, [{ name: 'Ada Vale', character: 'Mira', portrait: undefined }]);
  expect(detail.item).toMatchObject({ id: 's', title: 'Night Ferry', available: true, progress: 0, watched: false, rating: null });
  const people = peopleOf(detail, [{ id: idOf('Ada Vale'), name: 'Ada Vale', character: 'Director' }]);
  expect(people.map(({ name, as }) => [name, as])).toEqual([['Ada Vale', 'Director']]);
});
test('what a link shows of others leads nowhere', () => {
  const said = { source: 'TMDB' as const, page: 1, pages: 1, rating: 7.1, votes: 3, url: '', facts: [], crew: [], reviews: [{ id: '1', author: 'TMDB reviewer', text: 'Good.', url: '' }] } as unknown as Parameters<typeof scoresOf>[0];
  expect(scoresOf(said)[0]!.href).toBeUndefined();
  expect(reviewsOf(said)[0]!.href).toBeUndefined();
});
test('what has no page of its own stands before a wall of its cover', () => {
  const episode = shownOf({ ...card, kind: 'episode', title: 'Dead Air', showTitle: 'Kestrel Station', season: 2, episode: 5 } as Card, 'Open until 21:00');
  expect(episode).toMatchObject({ path: 'Kestrel Station', note: 'Open until 21:00', facts: ['Season 2, episode 5', '2025', '2 hr 6 min', '12'] });
  expect(new Set(episode.wall)).toEqual(new Set(['c']));
  expect(shownOf({ ...card, kind: 'track', by: 'June Alder', overview: null } as Card)).toMatchObject({ path: 'June Alder', facts: ['Song', '2025', '2 hr 6 min', '12'] });
});
test('every answer of the server has its sky', () => { expect([410, 404, 401, 429, 500, undefined].map((status) => troubleOf(status))).toEqual(['closed', 'wrong', 'wrong', 'full', 'failed', 'failed']); expect(troubleOf(410, 'removed')).toBe('out'); });
test('a time is said as people say it', () => {
  const now = new Date(2026, 11, 27, 12), at = (day: number, hours: number) => new Date(2026, 11, day, hours).toISOString();
  expect([at(27, 21), at(27, 14), at(28, 9)].map((one) => whenOf(one, now).day)).toEqual(['Tonight', 'Today', 'Tomorrow']);
  expect(untilOf(at(28, 9), now)).toEndWith('tomorrow');
});
test('two guests of one name both have a place', () => {
  const one = { host: false, you: false, coming: true, here: true };
  const people = crowdOf([{ ...one, id: 'host', name: 'Rowan', host: true }, { ...one, id: 'a', name: 'Sam', here: false }, { ...one, id: 'b', name: 'Sam', you: true }], { name: 'Sam', art: 'mine' });
  expect(people.map(({ name, line }) => [name, line])).toEqual([['Rowan', 'Has the controls'], ['Sam', 'Is coming'], ['Sam 2', 'You’re in']]);
  expect(people[2]!.art).toBe('mine');
});
test('what a guest sends is a note with their face', () => {
  const told = noteOf({ id: 'n', kind: 'shared-link', title: 'June gave it 4 stars', body: 'So good', createdAt: '', readAt: null, actor: { username: 'June', avatar: 'face', status: 'offline' }, destination: '/media/w', media: null } as unknown as Parameters<typeof noteOf>[0]);
  expect(told).toMatchObject({ side: 'activity', open: '/media/w', words: { title: 'June gave it 4 stars', line: 'So good', faces: [{ name: 'June', art: 'face' }] } });
});

test('whoever presses play first in a party leaves room for the others', () => {
  const budget = 20_000_000, link = { target: 'website' as const, desired_bitrate: null };
  const share = partyShare(budget, 3), host = { ...link, id: 'host' }, first = allocateViewers(budget, [], host, share).get('host')!;
  const second = allocateViewers(budget, [{ ...host, desired_bitrate: first }], { ...link, id: 'one' }, share).get('one')!;
  expect(allocateViewers(budget, [{ ...host, desired_bitrate: first }, { ...link, id: 'one', desired_bitrate: second }], { ...link, id: 'two' }, share).get('two')).toBeGreaterThan(5_000_000);
  expect(partyShare(1_000_000, 20)).toBe(minimumSharedBitrate);
});
