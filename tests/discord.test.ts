import { expect, test } from 'bun:test';
import { activityOf, discordSettings, discordStart, publicArt, sameActivity, type On } from '../src/lib/providers/discord/activity';
import { bodyOf, blank } from '../src/next/settings/backstage/instance';
import { connected, logins } from '../src/next/settings/services';
import { read, start, winners, write, type Login } from '../src/next/settings/yours/service';

const film: On = { category: 'screen', title: 'Dune', of: null, season: null, episode: null, year: 2021, art: '/abc.jpg', paused: false, start: 1000, end: 9_000_000 };

test('a movie, an episode, a song and a book each read right on Discord', () => {
  expect(activityOf(film, '1')).toMatchObject({ type: 3, name: 'Dune', details: '2021', timestamps: { start: '1000', end: '9000000' }, assets: { large_image: 'https://image.tmdb.org/t/p/w500/abc.jpg', large_text: 'Dune' } });
  expect(activityOf({ ...film, title: 'Pilot', of: 'Severance', season: 1, episode: 2 }, '1')).toMatchObject({ type: 3, name: 'Severance', details: 'S1 E2 “Pilot”' });
  const named = (title: string) => activityOf({ ...film, title, of: 'Severance', season: 1, episode: 2 }, '1').details;
  for (const none of ['', 'Episode 2', '2']) expect(named(none)).toBe('S1 E2');
  expect(named('a'.repeat(200))).toMatch(/…”$/);
  expect(named('a'.repeat(200))!.length).toBeLessThanOrEqual(128);
  expect(activityOf({ ...film, category: 'music', title: 'Song', of: 'Band', art: null }, '1')).toMatchObject({ type: 2, name: 'Band', details: 'Song', assets: undefined });
  expect(activityOf({ ...film, category: 'reading', title: 'Low Tide', of: 'Ada Moss', start: null, end: null }, '1')).toMatchObject({ type: 0, name: 'Coast', details: 'Reading Low Tide', state: 'Ada Moss', timestamps: undefined });
});
test('paused has no time, and the way to GitHub is always there', () => {
  expect(activityOf({ ...film, paused: true }, '1')).toMatchObject({ state: 'Paused', timestamps: undefined });
  expect(activityOf(film, '1')).toMatchObject({ buttons: ['Coast on GitHub'], metadata: { button_urls: ['https://github.com/tdeverx/coast'] } });
  expect(activityOf(film, '1', '2')).toMatchObject({ buttons: ['Ask to join', 'Coast on GitHub'], metadata: { button_urls: ['https://discord.com/users/2', 'https://github.com/tdeverx/coast'] } });
});
test('what is too long is cut, and too short is left out', () => {
  expect(activityOf({ ...film, title: 'a'.repeat(200) }, '1').name).toHaveLength(128);
  expect(activityOf({ ...film, title: 'M' }, '1').name).toBe('Coast');
});
test('only pictures everyone can see go out, and never the address of this server', () => {
  expect(publicArt('https://covers.openlibrary.org/b/id/1-L.jpg')).toBe('https://covers.openlibrary.org/b/id/1-L.jpg');
  for (const art of [null, '/api/v1/artwork/1', '/../x.jpg', 'http://image.tmdb.org/a.jpg', 'https://jellyfin.home/a.jpg', 'https://image.tmdb.org.evil.example/a.jpg']) expect(publicArt(art)).toBeUndefined();
});
test('it only goes out again when it says something else, or someone jumped', () => {
  const now = activityOf(film, '1'), at = (by: number) => activityOf({ ...film, start: film.start! + by, end: film.end! + by }, '1');
  expect(sameActivity(JSON.parse(JSON.stringify(now)), at(5000))).toBe(true);
  expect(sameActivity(now, at(60_000))).toBe(false);
  expect(sameActivity(now, activityOf({ ...film, paused: true }, '1'))).toBe(false);
  expect(sameActivity(null, now)).toBe(false);
});

const settings = logins.find(({ id }) => id === 'discord')!.groups.flatMap(({ settings }) => settings), one = (id: string) => settings.find((setting) => setting.id === id)!;
test('every switch in the settings is one Coast keeps, and starts the same', () => {
  const at = { id: 'account', accountGeneration: 'x' }, fields = settings.map((setting) => Object.keys(write(setting, true, {}, at).body)[0]!);
  expect(fields.sort()).toEqual(Object.keys(discordStart).sort());
  for (const setting of settings) {
    const [field] = Object.keys(write(setting, true, {}, at).body);
    expect([setting.start, start(setting), read(setting, discordSettings({}))]).toEqual(Array(3).fill(discordStart[field as keyof typeof discordStart]));
  }
  expect(write(one('discord-signs-in'), true, {}, at)).toMatchObject({ path: 'providers/account/discord', body: { signsIn: true }, proves: true });
  expect([write(one('discord-signs-in'), false, {}, at).proves, write(one('discord-status'), true, {}, at).proves]).toEqual([undefined, undefined]);
});
test('Discord never has a say in what two accounts differ on, and its app goes to Coast with both keys', () => {
  const login: Login = { id: 'd', name: 'Discord', provider: 'discord', configured: true, connection: { id: 'c', accountGeneration: 'x', username: 'someone', status: 'connected', settings: {} } };
  expect(winners([login]).map(({ value }) => value)).toEqual(['manual', 'coast']);
  expect(bodyOf(blank(connected.find(({ id }) => id === 'discord')!), { written: { client: '123', key: 'secret' } })).toMatchObject({ provider: 'discord', clientId: '123', clientSecret: 'secret' });
});
