import { expect, test } from 'bun:test';
import { aboutsOf, saysOf, shortWhere, whereOf, type ReportEntry } from '../src/lib/reports/model';
import { heard, howOf } from '../src/lib/notifications/calm';
import type { NotificationEntry } from '../src/lib/notifications/model';
import { noteOf } from '../src/next/notes/kinds';
import { groupsOf, icons, manyOf, mineSaid, partOf, placeAt, placeOf, rowOf, stageOf, startOf, stepsOf, together, underOf, waitsOf } from '../src/next/reports/words';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date(2026, 5, 10, 18, 0), at = (...time: [number, number, number, number]) => new Date(2026, ...time).toISOString();
const person = (name: string) => ({ id: name, name, avatar: null });
const one = (more: Partial<ReportEntry> = {}) => ({
  id: 'one', item: { id: 'm', title: 'Winterkeep', kind: 'show' }, category: 'screen', about: 'subtitles', sign: 'early-late', season: 4, episode: 4, stage: 'told',
  at: at(5, 10, 14, 2), moved: at(5, 10, 14, 2), mine: true, people: [person('Rowan')], many: 1, ...more,
}) as ReportEntry;

test('every kind of title has something to say about it, with a sign for each', () => {
  for (const category of ['screen', 'book', 'comic', 'music', 'game']) {
    expect(aboutsOf(category).length).toBeGreaterThan(0);
    for (const { id, signs } of aboutsOf(category)) { expect(icons[id]).toBeString(); expect(signs.length).toBeGreaterThan(1); }
  }
  expect(aboutsOf('person')).toEqual([]);
});

test('where it is, short and in full, with the moment behind it', () => {
  expect([{ season: 4, episode: 4 }, { season: 4 }, { season: 0, episode: 3 }, { season: 0 }, {}].map((place) => [whereOf(place), shortWhere(place)])).toEqual([
    ['Season 4, episode 4', 'S4 E4'], ['All of season 4', 'all of season 4'], ['Special 3', 'special 3'], ['All specials', 'all specials'], [undefined, undefined]]);
  expect(partOf({})).toBe('The whole show');
  expect(placeOf(one({ moment: 1452 }))).toBe('Season 4, episode 4, at 24:12');
  expect(placeOf(one({ season: null, episode: null, moment: 1452 }))).toBe('At 24:12');
  expect(placeOf(one({ season: null, episode: null }))).toBeUndefined();
});

test('watching again begins right before the moment, and never before the start', () => {
  expect([undefined, 1452, 4].map(startOf)).toEqual([undefined, 1442, 0]);
});

test('what is wrong is one line, and why it stays is that line once it can’t be fixed', () => {
  expect(saysOf(one())).toBe('Subtitles: too early or too late');
  expect(saysOf(one({ about: 'other', sign: 'wont-play' }))).toBe('It won’t play');
  expect(saysOf(one({ about: 'other', sign: 'own-words' }))).toBe('Something else');
  expect(rowOf(one())).toBe('Subtitles: too early or too late, S4 E4');
  expect(rowOf(one({ stage: 'no', reason: 'It works for me' }))).toBe('It works for me');
});

test('how far it is, with a name where there is one', () => {
  expect((['told', 'looking', 'fixed', 'good', 'no'] as const).map((stage) => stageOf(one({ stage, by: 'Morgan' }), 'Morgan'))).toEqual(['Morgan knows', 'Being looked at', 'Fixed, says Morgan', 'All good again', 'Can’t be fixed']);
  // Whoever looks after it told it: then nobody else knows.
  expect([stageOf(one(), ''), stageOf(one({ stage: 'fixed' }), '')]).toEqual(['Told', 'Fixed']);
  expect(stepsOf(one({ stage: 'fixed', by: 'Morgan', moved: at(5, 10, 16, 0) }), 'Morgan', now).map(({ name, line }) => [name, line])).toEqual([
    ['You told Morgan', 'Today at 14:02'], ['Being looked at', undefined], ['Fixed', 'Morgan says so, today at 16:00'], ['All good again', 'You say when']]);
  expect(stepsOf(one(), '', now)[0]).toMatchObject({ name: 'Told' });
  const places = (['told', 'looking', 'fixed', 'good'] as const).map((stage) => placeAt({ stage }));
  expect(places).toEqual([0.5, 1.5, 2.5, 3.99]);
});

test('how many have it never names whoever you don’t get to see', () => {
  expect(manyOf(one())).toBe('Only you told so far');
  expect(manyOf(one({ mine: false }))).toBe('Only Rowan told so far');
  expect(manyOf(one({ mine: false, people: [] }))).toBe('One person told so far');
  expect(manyOf(one({ many: 3 }))).toBe('3 people have this');
  expect(together(one({ people: ['June', 'Sol', 'Pip'].map(person) }))).toBe('June, Sol and Pip');
  expect([underOf(one({ stage: 'fixed' })), underOf(one({ stage: 'good' })), underOf(one({ stage: 'no', reason: 'It works for me' }))]).toEqual(['Is it right for you too?', 'Thanks for checking', 'It works for me']);
});

test('your own go by what you can do, and what waits keeps the order it came in', () => {
  const all = [one({ id: 'told' }), one({ id: 'fixed', stage: 'fixed' }), one({ id: 'no', stage: 'no' }), one({ id: 'looking', stage: 'looking' }), one({ id: 'good', stage: 'good' })];
  expect(groupsOf(all).map(({ name, all }) => [name, all.map(({ id }) => id)])).toEqual([['Is it right again?', ['fixed']], ['Being looked at', ['looking']], ['Told', ['told']], ['Done', ['no', 'good']]]);
  expect(waitsOf([one({ id: 'many', many: 3 }), one({ id: 'busy', stage: 'looking' }), one({ id: 'few' })]).map(({ name, all }) => [name, all.map(({ id }) => id)])).toEqual([['New', ['many', 'few']], ['Being looked at', ['busy']]]);
  expect([mineSaid(all), mineSaid(all.filter(({ stage }) => stage !== 'fixed')), mineSaid(all.filter(({ stage }) => stage === 'good'))]).toEqual(['Something is fixed', '2 still open', undefined]);
});

test('a note about one opens it, for you beside your own and for whoever answers in Backstage', () => {
  const entry = (kind: string) => ({ id: kind, kind, title: 'Is Winterkeep right again?', body: 'Fixed, have a look', createdAt: at(5, 10, 16, 0), subjectId: 'r1', actor: null, media: null, destination: null, actions: [] }) as unknown as NotificationEntry;
  expect(noteOf(entry('report'), {})).toMatchObject({ side: 'activity', open: '/reports?one=r1', words: { title: 'Is Winterkeep right again?', line: 'Fixed, have a look' }, from: { kind: 'reports' } });
  expect(noteOf(entry('report-told'), {})).toMatchObject({ side: 'backstage', open: '/reports?answer=r1' });
});

test('until someone says something else, reports are as quiet as requests', () => {
  const quiet = { notices: { how: { requests: 'keep' as const } } };
  expect([howOf(quiet, 'reports'), heard(quiet, 'report'), heard({}, 'report-told')]).toEqual(['keep', 'keep', 'say']);
  expect(howOf({ notices: { how: { requests: 'keep', reports: 'say' } } }, 'reports')).toBe('say');
});
