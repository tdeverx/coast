import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { projectionSchema } from '../src/lib/collection/projection.server';
import { initialTraktSync, traktPreferences, traktSyncSchema } from '../src/lib/providers/trakt/access';
import type { Setting, Value } from '../src/next/settings/kinds';
import { logins } from '../src/next/settings/services';
import { collected, collectionOf, differs, entries, entryOf, goes, inCollection, placeOf, previewed, read, start, synced, syncOf, waits, winners, write, type Kept, type Login } from '../src/next/settings/yours/service';
import { does, rules, until, works, type Key } from '../src/next/settings/yours/words';
import { groups } from '../src/next/settings/yours/credits';

const settings = logins.flatMap(({ groups }) => groups.flatMap(({ settings }) => settings)), one = (id: string) => settings.find((setting) => setting.id === id)!;
const at = { id: 'account', accountGeneration: 'generation' };
const other = (setting: Setting, now: Value): Value => (setting.kind === 'choice' ? setting.options.find(({ value }) => value !== now)!.value : !now);
const login = (id: string, provider: string, connection?: Partial<NonNullable<Login['connection']>>, name = provider): Login => ({ id, name, provider, configured: true, connection: connection ? { id: `${id}-account`, accountGeneration: 'one', username: 'someone', status: 'connected', settings: {}, ...connection } : null });

test('every setting of an account elsewhere reads what it just saved', () => {
  for (const setting of settings) {
    const first = start(setting), next = other(setting, first), kept: Kept = setting.keeps[0]!.startsWith('trakt.') ? { traktSync: initialTraktSync() } : {};
    expect([setting.id, typeof first]).toEqual([setting.id, typeof setting.start]);
    const after = inCollection(setting) ? { collectionProjection: collected(setting, next, collectionOf(kept)) } : write(setting, next, kept, at).kept;
    expect([setting.id, read(setting, after)]).toEqual([setting.id, next]);
    // And no other one changes with it.
    for (const rest of settings) if (rest !== setting && rest.keeps[0]!.split('.')[0] === setting.keeps[0]!.split('.')[0]) expect([setting.id, rest.id, read(rest, after)]).toEqual([setting.id, rest.id, read(rest, kept)]);
  }
});
test('Jellyfin and Steam get what the classic forms send', () => {
  const sent = (id: string, value: Value, kept: Kept = {}) => { const { path, body, asks } = write(one(id), value, kept, at); return [path, body, asks]; };
  expect(sent('jellyfin-in', false)).toEqual(['providers/account/playback-import', { enabled: false }, undefined]);
  expect(sent('jellyfin-gone', true)).toEqual(['providers/account/watch-removals', { enabled: true, accountGeneration: 'generation' }, undefined]);
  expect(sent('jellyfin-live', false)).toEqual(['providers/account/live-read', { enabled: false }, undefined]);
  expect(sent('steam-live', false)).toEqual(['providers/account/live-read', { enabled: false }, undefined]);
  // The three of Steam go together, with the other two as they are.
  expect(sent('steam-time', false, { importAchievements: false, liveRead: false })).toEqual(['providers/account/steam-imports', { importOwned: true, importPlaytime: false, importAchievements: false }, undefined]);
  // Filling in what Jellyfin misses asks once for each account.
  expect(sent('jellyfin-out', true)).toEqual(['providers/account/reconciliation', { enabled: true, accountGeneration: 'generation' }, true]);
  expect(sent('jellyfin-out', true, { historyApproved: true })[2]).toBeUndefined();
  expect(sent('jellyfin-out', false, { reconcileTracking: true, historyApproved: true })[2]).toBeUndefined();
});
test('Trakt gets both directions as a whole, in the shape Coast takes', () => {
  const kept = { traktSync: initialTraktSync() }, live = write(one('trakt-live'), 'both', kept, at);
  expect(live.path).toBe('providers/account/sync');
  expect(v.parse(traktSyncSchema, live.body.traktSync)).toEqual({ import: { ...initialTraktSync().import, live: true }, export: { ...initialTraktSync().export, scrobble: true } });
  expect(live.body.accountGeneration).toBe('generation');
  expect(synced(one('trakt-recommendations'), false, kept)).toEqual({ ...syncOf(kept), import: { ...syncOf(kept).import, recommendations: false } });
  // An older link keeps what it had, now said one by one.
  const older = { traktAccess: { import: true, export: true }, sync: { ratings: true }, liveRead: false }, next = write(one('trakt-ratings'), 'in', older, at).kept;
  expect(traktPreferences(next)).toEqual({ ...traktPreferences(older), export: { ...traktPreferences(older).export, ratings: false } });
  expect(['sync', 'traktAccess', 'liveRead'].filter((key) => key in next)).toEqual([]);
});
test('history only goes to Trakt after someone saw what that does', () => {
  const kept = { traktSync: initialTraktSync() }, history = one('trakt-history');
  expect(write(history, 'both', kept, at).asks).toBe(true);
  expect(write(history, 'in', kept, at).asks).toBeUndefined();
  // Asked for while connecting: shown as asked for, and anything saved until then asks too, as in the classic interface.
  const pending = { ...kept, historyPending: true };
  expect([read(history, pending), waits('trakt', pending), write(one('trakt-ratings'), 'off', pending, at).asks]).toEqual(['both', true, true]);
  const sent = { traktSync: syncOf(pending), historyApproved: true };
  expect([waits('trakt', sent), write(one('trakt-ratings'), 'off', sent, at).asks]).toEqual([false, undefined]);
  // Off forgets the yes, as Coast does.
  expect(write(history, 'both', write(history, 'off', sent, at).kept, at).asks).toBe(true);
  expect(waits('jellyfin', { reconcileTracking: true })).toBe(false);
  expect(previewed('trakt', { id: '', destination: '', eligible: 1200, existing: 1, undated: 0, conflicts: 2, waiting: 0 })).toBe('Coast looks through 1,200 plays from everywhere you watched. 1 play is there already. Turn on several plays in Trakt first, or a new watch can replace an older one. 2 titles differ and wait for you. What you do from now on goes there by itself.');
});
test('a collection on Trakt is set up in the shape Coast takes', () => {
  const now = collectionOf({ collectionProjection: { enabled: true } });
  expect(now).toEqual(v.parse(projectionSchema, { enabled: true }));
  expect(v.parse(projectionSchema, collected(one('trakt-servers'), 'fixed', now))).toEqual({ ...now, scope: 'fixed' });
  expect(collected(one('trakt-from'), 'server', now).source).toBe('server');
});

test('your accounts stand in one order, and a second server has a page of its own', () => {
  const all = entries([login('t', 'trakt'), login('x', 'tmdb'), login('g', 'igdb'), login('j1', 'jellyfin'), login('j2', 'jellyfin', {}), login('c', 'comic-vine'), login('s', 'seerr')]);
  expect(all.map(({ id, login }) => [id, login.id])).toEqual([['jellyfin', 'j2'], ['j1', 'j1'], ['trakt', 't'], ['seerr', 's'], ['comicvine', 'c']]);
  expect([entryOf(all, 'j2')?.id, entryOf(all, 'trakt')?.login.id, entryOf(all, 'steam'), entryOf(all, undefined)]).toEqual(['jellyfin', 't', undefined, undefined]);
});
test('whose word counts is yours, Coast’s, or that of an account that is connected', () => {
  const all = [login('t', 'trakt', { username: null }, 'Trakt'), login('j', 'jellyfin', {}, 'Living room'), login('s', 'steam', { status: 'disconnected' }), login('x', 'tmdb', {})];
  expect(winners(all)).toEqual([{ value: 'manual', label: 'Ask you' }, { value: 'coast', label: 'Coast' }, { value: 'j-account', label: 'Living room', line: 'someone' }, { value: 't-account', label: 'Trakt', line: undefined }]);
  expect(winners(all, 't-account')).toHaveLength(4);
  expect(winners(all, 's-account').at(-1)).toMatchObject({ value: 's-account', label: 'An account that is gone' });
});
test('what two do not agree on says both sides, and leads to the title', () => {
  const same = { id: '1', mediaId: '2', kind: 'movie', title: 'Dune', source: 'trakt', action: 'ratings', reason: 'Because', positionSeconds: null };
  expect(differs({ ...same, localValue: { value: 4 }, remoteValue: { value: null } })).toBe('Rating. Coast: 4. Trakt: nothing');
  expect(differs({ ...same, action: 'progress', localValue: { positionSeconds: 61 }, remoteValue: { positionSeconds: 5 } })).toBe('Playback progress. Coast: 1m 1s. Trakt: 0m 5s');
  expect(differs({ ...same, action: 'list', localValue: { name: 'A' }, remoteValue: { name: 'B' }, localItemCount: 1, remoteItemCount: 3 })).toBe('List. Coast: A, 1 title. Trakt: B, 3 titles');
  expect(differs({ ...same, action: 'progress', positionSeconds: 120 })).toBe('Playback progress. Trakt: 2m. Because');
  expect([placeOf(same), placeOf({ mediaId: '2', kind: 'album' }), placeOf({ mediaId: '2', kind: 'game' }), placeOf({ mediaId: '' })]).toEqual(['/media/2', '/music/work/2', '/games/2', '/lists']);
});
test('disconnecting says what goes with it', () => {
  expect(goes()).toBe('What came from it stays in Coast. Nothing new comes in or goes out.');
  const titles = ['Dune', 'Arrival', 'Heat', 'Alien'].map((title) => ({ title }));
  expect(goes({ id: '', accounts: [{ removals: titles, unresolved: [], uncertain: true }] })).toContain('Dune, Arrival and 2 more. They stay there until you take them off. Coast is not sure');
});

test('only keys that still work are shown, with what they may and until when', () => {
  const now = new Date('2026-12-25T12:00:00'), key = (id: string, expiresAt: string, revokedAt: string | null = null): Key => ({ id, name: id, scopes: ['library:read'], expiresAt, revokedAt });
  expect(works([key('on', '2027-01-25T12:00:00'), key('over', '2026-12-24T12:00:00'), key('taken', '2027-01-25T12:00:00', '2026-12-24T12:00:00')], now.getTime()).map(({ id }) => id)).toEqual(['on']);
  expect(does(key('on', '2027-01-25T12:00:00'))).toStartWith('1 of 11 things, until ');
  expect(until('2026-12-25T20:15:00', { now })).not.toContain('December');
  expect(until('2026-12-26T02:15:00', { now })).toContain('26');
});
test('a new password is held to the rules Coast has', () => {
  expect(rules('short').map(({ met }) => met)).toEqual([false, false, true, false]);
  expect(rules('Long enough!').every(({ met }) => met)).toBe(true);
});
test('everyone thanked is there once, with somewhere to go', () => {
  const all = groups.flatMap(({ from }) => from);
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
  expect(all.filter(({ href }) => !href.startsWith('https://'))).toEqual([]);
  // What the classic interface says about TMDB has to be said here too.
  expect(groups.some(({ message }) => message?.includes('not endorsed or certified by TMDB'))).toBe(true);
});
