import { describe, expect, test } from 'bun:test';
import { accounts, named, pages, served, sides, type Does, type Has } from '../src/next/search/doors';
import { matches } from '../src/next/search/found';
import { lines, parts } from '../src/next/settings/backstage/parts';
import { all, yours } from '../src/next/settings/list';
import { titleOf } from '../src/next/settings/yours/tabs';

const everything: Has = { friends: true, lists: true, pins: true, requests: true, reports: true, looks: true, planning: true, screen: true, admin: true, managed: false, media: { experimentalBooks: true, experimentalComics: true, experimentalGaming: true } };
const little: Has = { friends: false, lists: false, pins: false, requests: false, reports: false, looks: false, planning: false, screen: false, admin: false, managed: true, media: {} };
const does = new Proxy({} as Does, { get: () => () => {} });
const ids = (list: { id: string }[]) => list.map(({ id }) => id);
const doors = [...sides(everything, does), ...pages(everything, does), ...served(does)];
const finds = (text: string) => doors.filter(({ name, also }) => matches(`${name} ${also ?? ''}`, text)).map(({ id }) => id);

describe('what else the search opens', () => {
  test('nobody finds what is not for them', () => {
    expect(ids(sides(little, does))).toEqual(['activity', 'settings', 'who', 'leave', 'classic']);
    expect(ids(sides({ ...everything, admin: false }, does))).not.toContain('asking');
    expect(ids(sides({ ...everything, looks: false }, does)).filter((id) => ['told', 'reports'].includes(id))).toEqual(['told']);
    expect(ids(pages(little, does)).filter((id) => ['password', 'email', 'passkeys', 'devices', 'keys', 'home', 'links'].includes(id))).toEqual([]);
    expect(ids(pages(little, does))).not.toContain('card-game');
  });
  test('old and new names reach Pinned directly when this viewer can keep titles', () => {
    for (const text of ['pinned', 'favourites', 'favorites']) expect(finds(text)).toContain('pinned');
    expect(doors.find(one => one.id === 'pinned')?.to).toBe('/library?kind=screen&which=kept&yours=liked&order=added');
    for (const text of ['later', 'watchlist']) expect(finds(text)).toContain('later');
    expect(ids(sides({ ...everything, pins: false }, does))).not.toContain('pinned');
    expect(ids(sides({ ...everything, pins: false }, does))).not.toContain('later');
  });
  test('each leads somewhere, and none is there twice', () => {
    expect(new Set(ids(doors)).size).toBe(doors.length);
    for (const one of doors) expect([one.path, one.to, one.run].filter(Boolean)).toHaveLength(1);
  });
  test('a page in the settings is one that is there, by the name that stands over it', () => {
    for (const { path, note } of pages(everything, does)) if (path?.length) { expect(yours.map(({ id }) => id)).toContain(path[0]!); expect(titleOf([path[0]!])).toBe(note!); }
    for (const id of ['theme', 'grey', 'season', 'mix', 'passkeys', 'devices', 'credits']) { const one = pages(everything, does).find((door) => door.id === id)!; expect(titleOf(one.path!)).toBe(one.name); }
  });
  test('people find it by the words they would use', () => {
    for (const [text, id] of [['notifications', 'activity'], ['log out', 'leave'], ['sign out', 'leave'], ['switch profile', 'who'], ['2fa', 'second'], ['avatar', 'picture'], ['dark', 'theme'], ['playlist', 'list'], ['watch party', 'plan'], ['discord', 'webhooks'], ['jobs', 'tasks'], ['broken', 'told'], ['cache', 'forget']] as const) expect(finds(text)).toContain(id);
  });
  test('only accounts the server knows are there', () => {
    expect(accounts(['trakt']).map(({ name, path }) => [name, path])).toEqual([['Trakt', ['services', 'trakt']]]);
    expect(accounts([])).toEqual([]);
  });
  test('what has a name in Backstage goes by its address there', () => {
    const paths = named({ people: [{ id: 'p', name: 'Harbour' }], automations: [{ id: 'a', name: 'Night', icon: 'moon' }], services: [{ id: 's', name: 'Home', icon: 'server' }], webhooks: [{ id: 'w', name: 'News' }] }).map(({ path }) => path!.join('/'));
    expect(paths).toEqual(['people/person/p', 'automations/a', 'services/s', 'services/webhook-w']);
  });
});

test('every setting and every page of Backstage has a name of its own to be found by', () => {
  for (const { label, path } of all) { expect(label.trim()).not.toBe(''); expect(path.length).toBeGreaterThan(1); }
  expect(new Set(all.map(({ id, path }) => `${path[0]} ${id}`)).size).toBe(all.length);
  expect(new Set([...parts, ...lines].map(({ id }) => id)).size).toBe(parts.length + lines.length);
});
