import { expect, test } from 'bun:test';
import { defaultInteraction, clearLayers, defaultAmounts } from '../../src/lib/seasonal/defaults';
import { featureDefinitions } from '../../src/lib/features';
import { jellyfinPermissionFlags, jellyfinPlaybackFlags, jellyfinPreferenceFlags } from '../../src/lib/auth/jellyfin-preset';
import { policyPages, preferenceFields } from '../../src/lib/settings/sections';
import { jellyfin } from './jellyfin';
import { all, groups, server, Settings, yours } from './list.svelte';
import { connected, logins } from './services';

// Outside of Svelte a value is only a value.
Object.assign(globalThis, { $state: Object.assign((value: unknown) => value, { raw: (value: unknown) => value }) });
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
test('the sidebar keeps the few at hand, under the name of their tab', () => {
  expect(groups.map(({ name, settings }) => [name, settings.map(({ id }) => id)])).toEqual([['Playback', ['next', 'original', 'subtitles']], ['Privacy', ['audience']], ['Notifications', ['notify']], ['Appearance', ['weather', 'strength']]]);
});
test('what needs something is off without it, however far up', () => {
  const settings = new Settings(), rain = all.find(({ id }) => id === 'mix-rain')!;
  expect(settings.off(rain)).toBe(true);
  settings.now.weather = settings.now.mix = true;
  expect(settings.off(rain)).toBe(false);
  settings.now.weather = false;
  expect(settings.off(rain)).toBe(true);
});
test('starting over only touches your own, and can be undone', () => {
  const settings = new Settings();
  settings.now.next = false; settings.now.bitrate = 40;
  settings.over();
  expect([settings.now.next, settings.now.bitrate]).toEqual([true, 40]);
  settings.over();
  expect([settings.now.next, settings.now.bitrate]).toEqual([false, 40]);
});
