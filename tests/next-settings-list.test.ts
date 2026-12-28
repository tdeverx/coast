import { expect, test } from 'bun:test';
import { defaultInteraction, clearLayers, defaultAmounts } from '../src/lib/seasonal/defaults';
import { featureDefinitions } from '../src/lib/features';
import { jellyfinPermissionFlags, jellyfinPlaybackFlags, jellyfinPreferenceFlags } from '../src/lib/auth/jellyfin-preset';
import { policyPages, preferenceFields } from '../src/lib/settings/sections';
import { jellyfin } from '../src/next/settings/jellyfin';
import { all, parts, server, yours } from '../src/next/settings/list';
import { connected, logins } from '../src/next/settings/services';
import type { Setting, Value } from '../src/next/settings/kinds';
import { merged, options, read, start, there, write, type Account } from '../src/next/settings/mine';
import { says } from '../src/next/settings/says';
import { needs } from '../src/next/settings/sets';
import { defaultSeasonalPreferences } from '../src/lib/seasonal/preferences';
import type { UserSettings } from '../src/lib/server/db/schema';
import { greyAreaAt, greyAreas, isGreyIn } from '../src/lib/media/grey-areas';

const keeps = new Set(all.flatMap(({ keeps }) => keeps));
const has = (key: string) => [...keeps].some((one) => one === key || one.startsWith(`${key}.`));
/** What Coast has today and the new UI has no setting for, and why. */
const gone: Record<string, string> = {
  liquidGlass: 'the kit is made of it, and draws itself without where the browser cannot',
  'features.richToasts': 'every note is one of the kit’s, always with its picture',
  'features.browseSidebar': 'there is no sidebar on the left any more, the search goes everywhere',
  'features.rowReflections': 'the glass of the new UI always takes what lies under it',
  'features.newInterface': 'it is the switch to the new UI itself: People hands it out and /classic turns it off',
  'features.homeProfiles': 'whether someone has them, and how many, is a right of their group',
};

test('everything someone sets today is somewhere, or said to be gone', () => {
  const now = [...Object.values(preferenceFields).flat().filter((key) => key !== 'features'), ...featureDefinitions.map(([key]) => `features.${key}`), ...Object.keys({ ...defaultInteraction, ...clearLayers, ...defaultAmounts }).map((key) => `seasonalEffects.mix.${key}`)];
  expect(now.filter((key) => !has(key) && !gone[key])).toEqual([]);
  expect(Object.keys(gone).filter((key) => has(key) || !now.includes(key))).toEqual([]);
});
test('everything set for the server today is somewhere', () => {
  expect(Object.values(policyPages).flatMap(({ fields }) => fields as readonly string[]).filter((key) => !has(key))).toEqual([]);
  const flags = new Set(jellyfin.flatMap(({ settings }) => settings).flatMap(({ keeps }) => keeps));
  expect([...Object.keys({ ...jellyfinPlaybackFlags, ...jellyfinPermissionFlags }).map((key) => `policy.${key}`), ...Object.keys(jellyfinPreferenceFlags).map((key) => `configuration.${key}`)].filter((key) => !flags.has(key))).toEqual([]);
});
test('every setting and every group has a name of its own, and stands once', () => {
  const twice = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
  expect(twice(all.map(({ id }) => id))).toEqual([]);
  expect(twice([...[...yours, ...server, ...logins, ...connected].flatMap(({ groups }) => groups), ...jellyfin].map(({ id }) => id))).toEqual([]);
  const ids = new Set(all.map(({ id }) => id));
  expect(all.filter(({ needs }) => needs && !ids.has(needs))).toEqual([]);
  expect(all.filter(({ label }) => !label)).toEqual([]);
});
test('what starts chosen is there to choose', () => {
  for (const one of [...all, ...jellyfin.flatMap(({ settings }) => settings)]) {
    const start = one.kind === 'choice' ? [one.start] : one.kind === 'several' ? one.start : [];
    if ('options' in one) expect([one.id, start.filter((value) => !one.options.some((option) => option.value === value))]).toEqual([one.id, []]);
  }
});
test('every tab has one row in the settings', () => {
  expect(parts.flatMap(({ tabs }) => tabs).sort()).toEqual(yours.map(({ id }) => id).sort());
});
test('a row says what is set in it, and nothing that is not known or not there', () => {
  const now = (values: Record<string, Value>) => (id: string) => values[id];
  expect(says({ now: now({ audience: 'private', next: false }), theme: 'Mist', twice: false, connected: 0 })).toEqual({ security: 'Second step off', privacy: 'Only you', appearance: 'Mist', playback: 'Autoplay off', services: 'None' });
  expect(says({ now: now({ audience: 'friends', next: true }), twice: true, connected: 2 })).toEqual({ security: 'Second step on', privacy: 'Friends', appearance: 'Your own', playback: 'Autoplay on', services: '2 connected' });
  expect(says({ now: now({}), theme: 'Mist' })).toEqual({ security: undefined, privacy: undefined, appearance: 'Mist', playback: undefined, services: undefined });
});

const account = (settings: UserSettings = {}, more: Partial<Account> = {}): Account => ({ settings, policy: { allowNotificationSilencing: true, subtitleLanguages: ['en'], subtitlesAlways: false, featurePermissions: Object.fromEntries(featureDefinitions.map(([key]) => [key, true])) }, device: {}, managed: false, ...more });
const one = (id: string) => all.find((setting) => setting.id === id)!;
/** What Coast would hold after a change, the way it takes one in. */
const after = (id: string, value: Value, settings: UserSettings = {}) => merged(settings, write(one(id), value, account(settings)).patch ?? {});

test('what needs something is off without it, however far up', () => {
  const sets = (settings: UserSettings) => ({ value: (setting: Setting) => read(setting, account(settings)) }), mine = all.filter(({ path }) => path[0] === 'you'), rain = one('mix-rain');
  expect(needs(sets({}), mine, rain)).toBe(true);
  expect(needs(sets(after('mix', true)), mine, rain)).toBe(false);
  expect(needs(sets(after('weather', false, after('mix', true))), mine, rain)).toBe(true);
});
test('every setting of your own reads what it just saved, and starts as Coast starts', () => {
  const mine = all.filter(({ path, in: tab }) => path[0] === 'you' && path[1] !== 'services' && tab)
    // What is in it is all there is to choose, so there has to be something first. It has a test of its own.
    .filter(({ id }) => id !== 'fewer');
  for (const setting of mine) {
    const first = start(setting, account());
    // What Coast starts as is what the classic settings start as, whatever the drawing said.
    expect([setting.id, typeof first]).toEqual([setting.id, typeof setting.start]);
    const next: Value = setting.kind === 'switch' ? !first : setting.kind === 'choice' ? (options(setting, account()) ?? setting.options).find(({ value }) => value !== first && value !== 'custom')!.value
      : setting.kind === 'several' ? (first as string[]).length ? [] : [setting.options[0].value] : setting.kind === 'slider' ? 40 : setting.kind === 'number' ? setting.min + 1 : 'words';
    const saved = write(setting, next, account());
    if (saved.device) { expect([setting.id, read(setting, account({}, { device: saved.device }))]).toEqual([setting.id, next]); continue; }
    const kept = merged({}, saved.patch!);
    if (setting.id === 'mix-preset') { expect(read(setting, account(kept))).toBe(next); continue; }
    expect([setting.id, read(setting, account(kept))]).toEqual([setting.id, next]);
  }
});
test('there is no progressive blur for anybody until they pick one from here on', () => {
  const blur = one('progressive'), on = (device: Record<string, string>) => read(blur, account({}, { device }));
  expect([start(blur, account()), blur.start]).toEqual(['none', 'none']);
  // What a device kept before that counts once no more, whatever it was.
  for (const before of ['auto', 'on', 'off', 'none']) expect(on({ progressive: before })).toBe('none');
  for (const { value } of options(blur, account()) ?? (blur as { options: { value: string }[] }).options)
    expect(on({ progressive: 'on', ...write(blur, value, account()).device })).toBe(value);
});
test('settings that Coast keeps in another shape save the shape the classic interface saves', () => {
  expect(write(one('subtitles'), 'ask', account()).patch).toEqual({ subtitlePrompt: true });
  expect(write(one('subtitles'), 'always', account()).patch).toEqual({ subtitlePrompt: false, subtitlesAlways: true });
  expect(read(one('subtitles'), account({}, { policy: { ...account().policy, subtitlesAlways: true } }))).toBe('always');
  expect(write(one('notes-stay'), 'server', account({ notificationLevel: 'persistent' })).patch).toEqual({ notificationLevel: null });
  expect(read(one('notes-stay'), account({ notificationLevel: 'silent' }))).toBe('server');
  // The classic interface has a switch for some kinds, so what is off here is off there.
  expect(write(one('hear-reactions'), 'off', account()).patch).toEqual({ notices: { how: { reactions: 'off' } }, socialNotifications: { reaction: false } });
  expect(write(one('hear-requests'), 'keep', account()).patch).toEqual({ notices: { how: { requests: 'keep' } } });
  expect(read(one('hear-tips'), account({ social: { notifications: { recommendation: false } } }))).toBe('off');
  expect(read(one('hear'), account(after('hear-tips', 'off')))).toBe('custom');
  expect(read(one('hear'), account(after('hear', 'calm', after('hear-tips', 'off'))))).toBe('calm');
  expect(write(one('hear-invites'), false, account()).patch).toEqual({ socialNotifications: { 'synced-invite': false } });
  // Who sees what goes as a whole, so nothing that was set is lost by setting another part.
  const social = { audience: 'public' as const, sections: { ratings: 'private' as const }, categories: { music: 'friends' as const } };
  expect(write(one('sees-activity'), 'friends', account({ social })).patch).toEqual({ social: { audience: 'public', sections: { ratings: 'private', activity: 'friends' }, categories: { music: 'friends' } } });
  expect(write(one('sees-ratings'), 'same', account({ social })).patch!.social).toMatchObject({ sections: { ratings: undefined } });
  expect(read(one('seen-media'), account({ social: { ...social, categories: { game: 'private' } } }))).toEqual(['screen', 'music', 'book', 'comic']);
  expect((write(one('seen-media'), ['music'], account({ social })).patch!.social as { categories: object }).categories).toEqual({ screen: 'private', music: 'friends', game: 'private', book: 'private', comic: 'private' });
  // What is said in a party is kept unless someone says no, and saying so loses nothing else.
  expect(read(one('keep-chat'), account())).toBe(true);
  expect(write(one('keep-chat'), false, account({ social })).patch).toEqual({ social: { ...social, keepPartyMessages: false } });
  // A feature is only sent when it changes, and one the account may not have is never sent.
  expect(write(one('media'), ['screen', 'music', 'game', 'book'], account()).patch).toEqual({ features: { comic: false } });
  expect(write(one('media'), ['screen'], account({}, { policy: { ...account().policy, featurePermissions: { screen: true, music: true } } })).patch).toEqual({ features: { music: false } });
  expect(there(one('parties'), account({}, { policy: { ...account().policy, featurePermissions: {} } }))).toBe(false);
  // Seasons: off is a mode, a theme is chosen by not being left out, and a layer with colours starts them over.
  expect(read(one('weather'), account())).toBe(false);
  expect(after('weather', true).seasonalEffects!.mode).toBe('automatic');
  expect(after('weather', true, after('mix', true)).seasonalEffects!.mode).toBe('custom');
  const themes = all.find((setting) => setting.id.startsWith('themes-'))! as Extract<Setting, { kind: 'several' }>, [left, ...kept] = themes.options.map(({ value }) => value);
  expect(after(themes.id, kept).seasonalEffects!.disabledThemes).toEqual([left]);
  expect(after('mix-material', 'leaves', { seasonalEffects: { ...defaultSeasonalPreferences(), mix: { ...defaultSeasonalPreferences().mix, materialPalette: 'autumn' } } }).seasonalEffects!.mix).toMatchObject({ material: 'leaves', materialPalette: 'auto' });
  expect(after('joins-screen', ['rating']).collection!.screen).toEqual({ watchlist: false, favourite: false, rating: true, list: false, queue: false, active: false, history: false, dropped: false });
  expect(after('joins-screen', ['rating']).collection!.music.watchlist).toBe(true);
});
test('whoever is heard less of can be taken off again', () => {
  const fewer = [{ kind: 'tips' as const, id: 'a', name: 'Theo' }, { kind: 'reactions' as const, id: 'a', name: 'Theo' }], settings: UserSettings = { notices: { how: { sync: 'keep' }, fewer } };
  expect(there(one('fewer'), account())).toBe(false);
  expect(there(one('fewer'), account(settings))).toBe(true);
  expect(options(one('fewer'), account(settings))).toEqual([{ value: 'tips a', label: 'Theo', line: 'What Theo recommends' }, { value: 'reactions a', label: 'Theo', line: 'What Theo reacts to' }]);
  expect(after('fewer', ['tips a'], settings).notices).toEqual({ how: { sync: 'keep' }, fewer: [fewer[0]!] });
});
test('a profile in a home has fewer, and keeps the two that are its own to give', () => {
  const managed = account({}, { managed: true }), shown = all.filter(({ path }) => path[0] === 'you').filter((setting) => there(setting, managed));
  expect(shown.filter(({ own, id }) => own && !['wishes', 'odd-page'].includes(id))).toEqual([]);
  expect(shown.some(({ id }) => id === 'wishes') && shown.some(({ id }) => id === 'odd-page')).toBe(true);
});

test('what falls follows the season and the themes someone left on', async () => {
  const { falls } = await import('../src/next/falls');
  const { defaultSeasonalPreferences } = await import('../src/lib/seasonal/defaults');
  const season = { ...defaultSeasonalPreferences(), mode: 'automatic' as const };
  expect(falls(season, 11)).toBe('snow');
  expect(falls(season, 3)).toBe('rain');
  expect(falls(season, 7)).toBeUndefined();
  // Winter turned off: December stays dry.
  expect(falls({ ...season, disabledThemes: ['winter'] }, 11)).toBeUndefined();
  // Their own mix says it whatever the month.
  expect(falls({ ...season, mode: 'custom', mix: { ...season.mix, rain: 'hail' } }, 7)).toBe('snow');
  expect(falls({ ...season, mode: 'custom', mix: { ...season.mix, rain: 'off' } }, 11)).toBeUndefined();
});

test('every part that can be in black and white has its own switch, on until someone says otherwise', () => {
  expect(all.filter(({ id }) => id.startsWith('grey-')).map(({ id }) => id.slice(5))).toEqual([...greyAreas]);
  const less = after('grey-search', false, after('grey-upcoming', false));
  expect(less.monochromeExcept).toEqual(['upcoming', 'search']);
  expect(greyAreas.filter((area) => isGreyIn(area, less))).toEqual(['for-you', 'library', 'titles', 'side']);
  expect(after('grey-upcoming', true, less).monochromeExcept).toEqual(['search']);
  expect(greyAreas.some((area) => isGreyIn(area, after('missing', false)))).toBe(false); expect(greyAreas.every((area) => isGreyIn(area, {}))).toBe(true);
  // Switched off as a whole, there is nothing to say part by part.
  expect(needs({ value: (setting: Setting) => read(setting, account(after('missing', false))) }, all.filter(({ path }) => path[0] === 'you'), one('grey-search'))).toBe(true);
});
test('a page belongs to one part, and what is opened from it is a title', () => {
  expect(['/for-you', '/planning', '/lists', '/library', '/genres/Drama', '/media/1', '/worlds/1', '/people/1'].map(greyAreaAt)).toEqual(['for-you', 'upcoming', 'library', 'library', 'library', 'titles', 'titles', 'titles']);
});
test('what is a page of its own over a tab is found by that name, and led to', () => {
  expect(one('missing')).toMatchObject({ in: 'Black and white', path: ['you', 'appearance', 'grey'] }); expect(one('grey-side').path).toEqual(['you', 'appearance', 'grey']);
});
