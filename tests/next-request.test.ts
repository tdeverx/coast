import { openAreas } from '../src/lib/auth/admin-areas';
import { expect, test } from 'bun:test';
import type { RequestDestination } from '../src/lib/media/requests';
import { canOf } from '../src/next/card/menu/can';
import { seasonsOf, serversFor, sharpOn, startOf, stateOf } from '../src/next/card/menu/request';
import { saidOf } from '../src/next/card/menu/said';

const season = (number: number, more: Partial<{ requested: boolean; mine: boolean; available: boolean }> = {}) => ({ number, requested: false, mine: false, available: false, ...more });
const variant = (seasons = [season(1), season(2)], more: Partial<{ requestable: boolean; quotaRemaining: number }> = {}) => ({ serverId: 1, requestable: true, available: false, requested: false, seasons, ...more });
const home: RequestDestination = { id: 'home', name: 'Home', variants: { standard: variant([season(1, { available: true }), season(2), season(3, { requested: true, mine: true })]), fourK: null } };
const attic: RequestDestination = { id: 'attic', name: 'Attic', variants: { standard: variant([season(1), season(2), season(3)], { requestable: false }), fourK: variant([season(1), season(2), season(3, { requested: true })]) } };

test('a request in 4K only goes where there is 4K', () => {
  expect(serversFor([home, attic], false).map(({ id }) => id)).toEqual(['home', 'attic']);
  expect(serversFor([home, attic], true).map(({ id }) => id)).toEqual(['attic']);
});

test('it begins on a server that can take the seasons meant, and falls back to 4K when only that is open', () => {
  expect(startOf([home, attic], [2], false)).toEqual({ server: 'home', sharp: false });
  expect(startOf([home, attic], [2], true)).toEqual({ server: 'attic', sharp: true });
  expect(startOf([attic], [1], false)).toEqual({ server: 'attic', sharp: true });
  expect(startOf([], [], false)).toEqual({ server: '', sharp: false });
});

test('another server keeps 4K when it was meant, or takes it when that is all it has left', () => {
  expect(sharpOn(home, false)).toBe(false);
  expect(sharpOn(attic, false)).toBe(true);
  expect(sharpOn(home, true)).toBe(true);
});

test('each season says why it cannot be asked for', () => {
  expect(seasonsOf(home, false)).toEqual([{ number: 1, open: false, why: 'In your library' }, { number: 2, open: true, why: undefined }, { number: 3, open: false, why: 'Requested by you' }]);
  expect(seasonsOf(attic, true)[2]).toEqual({ number: 3, open: false, why: 'Requested by someone else' });
  expect(seasonsOf(home, true)).toEqual([]);
});

test('a series needs a season that is open, a film only a server that takes it', () => {
  expect(stateOf(home, false, true, []).ready).toBe(false);
  expect(stateOf(home, false, true, [2]).ready).toBe(true);
  expect(stateOf(home, false, true, [1]).ready).toBe(false);
  expect(stateOf(home, false, false, []).ready).toBe(true);
  expect(stateOf(attic, false, false, [])).toMatchObject({ ready: false, wrong: true });
});

test('what is left to ask for is said, and going over it stops the request', () => {
  const few = { ...home, variants: { standard: variant([season(1), season(2), season(3)], { quotaRemaining: 2 }), fourK: null } };
  expect(stateOf(few, false, true, [1])).toMatchObject({ ready: true, wrong: false, says: '2 requests left.' });
  expect(stateOf(few, false, true, [1, 2, 3])).toMatchObject({ ready: false, wrong: true, says: 'Choose up to 2 seasons. That is what you have left.' });
  const none = { ...home, variants: { standard: variant([season(1)], { quotaRemaining: 0, requestable: false }), fourK: null } };
  expect(stateOf(none, false, true, [1])).toMatchObject({ ready: false, wrong: true, says: 'No requests left for now.' });
});

test('nobody signed in, or only looking, can do nothing', () => {
  expect(Object.values(canOf({})).some(Boolean)).toBe(false);
  expect(Object.values(canOf({ user: { role: 'admin' }, playbackSharing: true }, true)).some(Boolean)).toBe(false);
});

test('what is switched off is not offered, and the rest follows the classic menu', () => {
  const member = canOf({ user: { role: 'user' }, capabilities: { playback: true, social: false, requests: false }, experiments: { planning: true }, experimentalParties: true, playbackSharing: false });
  expect(member).toEqual({ use: true, all: true, keep: true, rate: true, lists: true, trailers: true, play: true, subtitles: true, checkIn: true, social: false, plan: true, parties: true, request: false, report: true, links: false, suggest: false, admin: false, titles: false });
  const admin = canOf({ user: { role: 'admin' }, capabilities: {}, experiments: null, experimentalParties: true, playbackSharing: true });
  expect(admin).toMatchObject({ admin: true, titles: true, plan: false, parties: false, links: true, request: true });
  const closed = { ...openAreas, titles: 'hidden' as const };
  expect(canOf({ user: { role: 'admin', areas: closed } })).toMatchObject({ admin: true, titles: false });
  expect(canOf({ user: { role: 'admin', owner: true, areas: closed } }).titles).toBe(true);
  expect(canOf({ user: { role: 'user', access: { libraryOnly: true } }, capabilities: {} })).toMatchObject({ play: true, request: true, report: false, subtitles: false, all: false, keep: false, rate: false, lists: false, trailers: false });
  const home = { user: { role: 'user', access: { libraryOnly: true } }, capabilities: {}, homeParts: { later: true, ratings: false, lists: true, trailers: true, taste: true, friends: true, discover: false, music: false, reading: false } };
  expect(canOf(home)).toMatchObject({ all: false, keep: true, rate: false, lists: true, trailers: true, suggest: false, report: false });
  expect([canOf({ ...home, capabilities: { personalisation: true } }).suggest, canOf({ ...home, capabilities: { personalisation: true }, homeParts: { ...home.homeParts, taste: false } }).suggest]).toEqual([true, false]);
  expect(Object.values(canOf(home, true)).some(Boolean)).toBe(false);
  const signed = { user: { role: 'user' }, capabilities: { requests: true } };
  expect([canOf(signed).request, canOf({ ...signed, asks: true }).request, canOf({ ...signed, asks: false }).request]).toEqual([true, true, false]);
});

test('what was done is said about the title, unless it has a line of its own', () => {
  expect(saidOf('watched', { title: 'Low Sun', backdrop: 'wide.jpg', poster: 'tall.jpg' })).toEqual({ icon: 'check', title: 'Marked as watched', line: 'Low Sun', art: 'wide.jpg' });
  expect(saidOf('forgot', { title: 'Low Sun', poster: 'tall.jpg' })).toMatchObject({ title: 'Starting over', line: 'Your history stays', art: 'tall.jpg' });
});
