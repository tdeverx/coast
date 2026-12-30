import { expect, test } from 'bun:test';
import { initialManagedAccess, primaryProfile, type HomeAccessScope, type Profile } from '../src/lib/auth/home-profile';
import { homeJellyfinConfigurationSchema, homeJellyfinPolicySchema } from '../src/lib/auth/jellyfin-preset';
import type { Setting, Value } from '../src/next/settings/kinds';
import { same } from '../src/next/settings/sets';
import { about, bodyOf, changeTo, dayOf, endOf, forget, fresh, handsOver, hoursTo, idle, inAccess, inside, isPin, read, shelves, speedOf, speedTo, startOf, useOptions, usesOf, using, whoOf } from '../src/next/settings/yours/living';
import { names } from '../src/next/settings/yours/names';
import { cameTo, left, mayAsk, says } from '../src/next/settings/yours/sending';
import { built, titleOf } from '../src/next/settings/yours/tabs';
import * as v from 'valibot';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const profile = (more: Partial<Profile> = {}): Profile => ({ id: 'one', name: 'Robin', locked: false, libraries: [], maximumRating: 'none', hideUnrated: false, access: initialManagedAccess(), ...more });
const paused = (one: Profile, more: object): Profile => ({ ...one, access: { ...one.access!, ...more } });
const scope = (off: string[] = []) => ({ features: Object.fromEntries(['screen', 'playback', 'cardLayouts', 'requests', 'newInterface', 'social', 'personalisation', 'music', 'book', 'comic'].map((key) => [key, !off.includes(key)])), expiresAt: null, maxBitrateMbps: 100, allowTranscoding: true }) as HomeAccessScope;
const settings = inside.flatMap(({ settings }) => settings), one = (id: string) => settings.find((setting) => setting.id === id)!;

test('each profile says what it is, and what is wrong first', () => {
  expect([profile({ id: primaryProfile }), profile({ linkedAccount: { username: 'kai' } }), profile()].map(whoOf)).toEqual(['you', 'linked', 'profile']);
  expect(about(profile())).toBeUndefined();
  expect(about(paused(profile({ unavailable: true }), { suspended: true }))).toBe('Paused');
  expect(about(paused(profile(), { suspended: true, adminSuspended: true }))).toBe('Paused by an admin');
  expect(about(paused(profile(), { expiresAt: '2026-01-01T00:00:00Z' }), Date.parse('2026-02-01'))).toBe('Their time is up');
  expect(about(profile({ promotion: 'pending' }))).toBe('Gets their own account');
  expect(['1234', '123', '12345', 'abcd'].map(isPin)).toEqual([true, false, false, false]);
});

test('only what changed of a PIN, a picture and the libraries is sent', () => {
  const before = profile({ locked: true, artwork: { name: 'x', image: '/old' }, libraries: ['a:1'] });
  const plain = bodyOf(before, { ...before, name: 'Sam' });
  expect(plain).toMatchObject({ id: 'one', name: 'Sam', maximumRating: 'none', hideUnrated: false });
  for (const key of ['locked', 'pin', 'artwork', 'libraries']) expect(plain).not.toHaveProperty(key);
  expect(bodyOf(before, { ...before, libraries: [], artwork: undefined }, { locked: true, pin: '1234' })).toMatchObject({ libraries: [], artwork: null, locked: true, pin: '1234' });
  expect(bodyOf(before, before, { locked: false })).toMatchObject({ locked: false });
  expect(fresh(' Sam ', '')).toMatchObject({ name: 'Sam', locked: false, libraries: [] });
  expect(fresh('Sam', '')).not.toHaveProperty('pin');
});

test('what they may use is allowed and turned on together, and never more than yours', () => {
  const access = initialManagedAccess(), rest = ['later', 'ratings', 'lists', 'trailers', 'taste', 'friends'];
  expect(usesOf(access, scope())).toEqual(['screen', 'playback', ...rest]);
  expect(usesOf(access, scope(['playback']))).toEqual(['screen', ...rest]);
  const next = using(['screen', 'requests'], scope())(profile()).access!;
  expect(next.permissions).toEqual({ playback: false, requests: true });
  expect(next.preferences).toEqual({ playback: false, requests: true });
  expect(usesOf(next, scope())).toEqual(['screen', 'requests']);
  expect(next.parts).toEqual({ later: false, ratings: false, lists: false, trailers: false, taste: false, friends: false });
  expect(using(['screen', 'playback', ...rest.slice(1), 'discover'], scope())(profile()).access!.parts).toEqual({ later: false, discover: true });
  // Music and reading are off at first, say what the age limit doesn't do, and aren't there to give without having them.
  expect(using(['screen', 'playback', ...rest, 'music'], scope())(profile()).access!.parts).toEqual({ music: true });
  const line = (value: string, off: string[] = []) => { const one = useOptions(scope(off)).find((option) => option.value === value)!; return [one.disabled, one.line]; };
  expect([line('music'), line('reading'), line('reading', ['book'])]).toEqual([[false, 'The age limit doesn’t hold songs back'], [false, 'The age limit doesn’t hold books or comics back'], [false, 'The age limit doesn’t hold books or comics back']]);
  expect([line('music', ['music']), line('reading', ['book', 'comic'])]).toEqual([[true, 'You can’t use this yourself'], [true, 'You can’t use this yourself']]);
  expect(usesOf(access, scope(['social']))).not.toContain('friends');
  expect(usesOf(access, scope(['personalisation']))).not.toContain('taste');
  expect(useOptions(scope(['newInterface'])).map(({ value }) => value)).toEqual(['screen', 'playback', 'cardLayouts', 'requests']);
  expect(useOptions(scope(['requests'])).filter(({ disabled }) => disabled).map(({ value }) => value)).toEqual(['requests']);
});

test('libraries come from one server, and a lost one can still be taken away', () => {
  const all = [{ id: 'a:1', name: 'Films', ownerHasAccess: true }, { id: 'b:1', name: 'Series', ownerHasAccess: true }, { id: 'a:3', name: 'Hidden', ownerHasAccess: false }];
  expect(shelves(all, []).map(({ disabled }) => disabled)).toEqual([false, false]);
  expect(shelves(all, ['a:1']).map(({ disabled }) => disabled)).toEqual([false, true]);
  expect(shelves(all, ['a:9']).at(-1)).toMatchObject({ value: 'a:9', disabled: false });
});

test('days, speed and hours are kept as Coast keeps them', () => {
  expect(dayOf(endOf('2026-12-31', null))).toBe('2026-12-31');
  expect(endOf('', null)).toBeNull();
  expect(endOf('2026-12-31', '2026-12-31T10:00:00.000Z')).toBe('2026-12-31T10:00:00.000Z');
  expect([speedTo('12.5'), speedTo(''), speedTo('0')]).toEqual([12_500_000, undefined, undefined]);
  expect([speedOf(12_500_000), speedOf()]).toEqual(['12.5', '']);
  const window = { DayOfWeek: 'Weekday' as const, StartHour: 8, EndHour: 20 };
  expect(hoursTo([window], 'Europe/London')(profile()).access).toMatchObject({ jellyfin: { AccessSchedules: [window] }, jellyfinTimeZone: 'Europe/London' });
  expect(hoursTo([], 'Europe/London')(profile()).access!.jellyfin.AccessSchedules).toBeUndefined();
});

const other = (setting: Setting, now: Value): Value => {
  switch (setting.kind) {
    case 'switch': return !now;
    case 'choice': return setting.options.find(({ value }) => value !== now)!.value;
    case 'several': return [setting.options[0]!.value];
    case 'words': return setting.id === 'EnabledChannels' || setting.id === 'BlockedChannels' ? '0123456789abcdef0123456789abcdef' : 'one, two';
    default: return 3;
  }
};
test('everything in Jellyfin reads what it just saved, in a shape Coast takes', () => {
  expect(settings.length).toBeGreaterThan(20);
  for (const gone of ['EnableContentDeletion', 'EnablePublicSharing', 'EnableMediaPlayback', 'EnableLocalPassword', 'EnableRemoteControlOfOtherUsers', 'MaxParentalSubRating']) expect(one(gone)).toBeUndefined();
  for (const setting of settings) {
    const first = read(setting, profile()), next = other(setting, first), after = changeTo(setting, next)(profile());
    expect([setting.id, first]).toEqual([setting.id, startOf(setting)]);
    expect([setting.id, same(read(setting, after), next)]).toEqual([setting.id, true]);
    expect([setting.id, v.safeParse(homeJellyfinPolicySchema, after.access!.jellyfin).success, v.safeParse(homeJellyfinConfigurationSchema, after.access!.jellyfinConfiguration).success]).toEqual([setting.id, true, true]);
    expect([setting.id, read(setting, forget(setting)(after))]).toEqual([setting.id, first]);
  }
});

test('what starts off for a profile starts off here, and languages are said as Jellyfin does', () => {
  expect(['EnableContentDownloading', 'EnableLiveTvAccess', 'IsHidden', 'SyncPlayAccess'].map((id) => read(one(id), profile()))).toEqual([false, false, true, 'None']);
  const spoken = changeTo(one('AudioLanguagePreference'), 'de')(profile());
  expect(spoken.access!.jellyfinConfiguration!.AudioLanguagePreference).toBe('ger');
  expect(read(one('AudioLanguagePreference'), inAccess(() => ({ jellyfinConfiguration: { AudioLanguagePreference: 'nld' } }))(profile()))).toBe('nl');
  expect(idle(one('EnabledDevices'), profile())).toBe(true);
  expect(idle(one('EnabledDevices'), changeTo(one('EnableAllDevices'), false)(profile()))).toBe(false);
  expect(idle(one('EnableLiveTvManagement'), changeTo(one('EnableLiveTvAccess'), true)(profile()))).toBe(false);
});

test('a page about you or your home is called after who or what it is about', () => {
  names.set('one', 'Robin');
  expect([['profile', 'one'], ['profile', 'one', 'jellyfin'], ['profile', 'two'], ['profile', 'picture'], ['profile', 'one', 'picture', 'dp'], ['about', 'credits'], ['profile'], ['library', 'taste'], ['library', 'taste', 'studios']].map(titleOf)).toEqual(['Robin', 'Jellyfin', 'Your home', 'Picture', 'Disney+', 'Credits', 'Profile', 'Your taste', 'Studios']);
  expect([['security'], ['security', 'devices'], ['about']].map(titleOf)).toEqual(['Security', 'Devices', 'About']);
});
test('a profile that never signs in has no Security', () => {
  expect([built('security'), built('security', true), built('profile', true), built('look', true)]).toEqual([true, false, true, undefined]);
  names.clear();
});

test('invites say how many are left, and when you may ask', () => {
  const grant = (remaining: number) => ({ quota: 3, remaining, preset: 'Family' });
  expect([left({ grant: grant(2), request: null }), left({ grant: grant(0), request: 'approved' }), left({ grant: null, request: null })]).toEqual([2, 1, 0]);
  expect(says({ grant: grant(2), request: null })).toBe('You can invite 2 more.');
  expect([mayAsk({ grant: grant(0), request: null }), mayAsk({ grant: grant(0), request: 'pending' }), mayAsk({ grant: grant(1), request: null }), mayAsk({ grant: null, request: 'denied' })]).toEqual([true, false, false, true]);
  const sent = { id: 'one', label: 'Kai', presetName: null, expiresAt: '2026-12-31T12:00:00Z' }, now = new Date('2026-12-25T12:00:00Z');
  expect((['active', 'claimed', 'expired', 'revoked'] as const).map((status) => cameTo({ ...sent, status }, now))).toEqual(['Until 31 December', 'Used', 'Ran out', 'Taken back']);
});

test('handing over a home says everything it does before anyone says yes', () => {
  const preview = { from: 'Ana', to: 'Theo', until: null, profiles: [{ name: 'Kid', libraries: 2, kept: 1 }, { name: 'Pip', libraries: 0, kept: 0 }], linked: 1, stays: true, locked: false };
  expect(handsOver(preview, true)).toBe('Theo looks after Kid, Pip and 1 person with an account from then on. You stay in it as a profile, and keep your account. Kid loses the libraries Theo doesn’t have. Set a PIN first if not everyone there may open your account. Shared screens have to sign in again. Nothing changes until Theo says yes, within a week.');
  expect(handsOver(preview, false)).toBe('You look after Kid, Pip and 1 person with an account from then on. Ana stays in it. Kid loses the libraries you don’t have. Shared screens have to sign in again.');
  const leaving = (leaves: 'server' | 'step' | 'pin') => handsOver({ ...preview, profiles: [], linked: 0, stays: false, leaves }, true);
  expect(leaving('pin')).toContain('an admin needs a PIN to be in someone else’s home. Set one first to stay. You keep your account.');
  expect(leaving('server')).toContain('whoever owns the server can’t be in someone else’s home');
  expect(leaving('step')).toContain('someone with a second step can’t be opened on a shared screen');
  expect(handsOver({ ...preview, profiles: [], linked: 0, stays: false }, false)).toBe('You look after the home from then on. Ana leaves it. Shared screens have to sign in again.');
});
