import { expect, test } from 'bun:test';
import { defaultBackupPolicy } from '../src/lib/backups/model';
import { metadataSourceSchema } from '../src/lib/catalogue/metadata/resolve';
import { configSchema, defaultConfig } from '../src/lib/server/config';
import { policyPages } from '../src/lib/settings/sections';
import { bodyOf, blank, options as offered, read as readOf, warns, write as writeOf, type Instance } from '../src/next/settings/backstage/instance';
import { held, kept, merged, options, read, start, write, type Config } from '../src/next/settings/backstage/policy';
import { server } from '../src/next/settings/installation';
import { connected } from '../src/next/settings/services';
import type { Setting, Value } from '../src/next/settings/kinds';
import * as v from 'valibot';

const every = server.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings), one = (id: string) => every.find((setting) => setting.id === id)!;
const fresh = (system: Partial<Config['system']> = {}): Config => ({ system: { ...defaultConfig, ...system }, analytics: { enabled: false, retentionDays: 90 }, backups: { available: true, policy: { ...defaultBackupPolicy, recipient: 'cert', time: '04:10' }, state: 'idle', attemptedAt: null, error: null, latest: null } });
const after = (id: string, value: Value, config = fresh()) => merged(config, write(one(id), value, config));

test('every setting of the server reads what it just saved, and starts as Coast starts', () => {
  for (const setting of every) {
    const config = fresh(), first = read(setting, config);
    expect([setting.id, first]).toEqual([setting.id, start(setting)]);
    const next: Value = setting.kind === 'switch' ? !first : setting.kind === 'choice' ? setting.options.find(({ value }) => value !== first)!.value : setting.kind === 'several' ? ['fr', 'en']
      : setting.kind === 'number' ? setting.min + 1 : setting.id === 'ports' ? '443, 9000' : 'one.example, two.example';
    const saved = write(setting, next, config);
    expect([setting.id, read(setting, merged(config, saved))]).toEqual([setting.id, next]);
    if (saved.to === 'system') expect([setting.id, v.safeParse(v.partial(configSchema), saved.patch).success, Object.keys(saved.patch)]).toEqual([setting.id, true, [setting.keeps[0].split('.')[0]]]);
  }
});
test('no number goes further than Coast takes it', () => {
  for (const setting of every) if (setting.kind === 'number' && write(setting, 1, fresh()).to === 'system') for (const [value, good] of [[setting.min, true], [setting.max, true], [setting.min - 1, false], [setting.max + 1, false]] as const)
    expect([setting.id, value, v.safeParse(v.partial(configSchema), write(setting, value, fresh()).patch).success]).toEqual([setting.id, value, good]);
});
test('every setting of the installation is among what the server sends the page', () => {
  const sent = new Set([...Object.values(policyPages).flatMap(({ fields }) => fields as readonly string[]), 'developerMode', 'diagnosticLevel', 'diagnosticMaxSizeMiB', 'diagnosticMaxAgeDays']);
  expect(every.filter((setting) => write(setting, start(setting), fresh()).to === 'system' && !sent.has(setting.keeps[0].split('.')[0])).map(({ id }) => id)).toEqual([]);
});
test('everything on the classic pages goes where they save it', () => {
  const to = (key: string) => every.filter(({ keeps }) => keeps[0] === key || keeps[0].startsWith(`${key}.`)).map((setting) => write(setting, start(setting), fresh()).to);
  for (const key of [...Object.values(policyPages).flatMap(({ fields }) => fields as readonly string[]), 'developerMode', 'diagnosticLevel', 'diagnosticMaxSizeMiB', 'diagnosticMaxAgeDays']) expect([key, [...new Set(to(key))]]).toEqual([key, ['system']]);
  expect([...to('analytics'), ...to('backups')]).toEqual(['analytics', 'analytics', 'backups']);
  expect(kept).toEqual({ system: { path: 'settings/system', method: 'POST' }, analytics: { path: 'analytics/policy', method: 'PATCH' }, backups: { path: 'admin/backups', method: 'PATCH' } });
});
test('what Coast keeps in another shape is saved in the shape the classic interface saves', () => {
  // One choice for all becomes one for each, and an order is a list.
  expect(write(one('facts-artwork'), 'trakt,tmdb,jellyfin', fresh({ metadataSource: 'tmdb-only' }))).toEqual({ to: 'system', patch: { metadataSource: { details: 'tmdb-only', artwork: ['trakt', 'tmdb', 'jellyfin'], release: 'tmdb-only' } } });
  const each = after('facts-details', 'tmdb-only', after('facts-artwork', 'tmdb,trakt,jellyfin'));
  expect(each.system.metadataSource).toEqual({ details: 'tmdb-only', artwork: ['tmdb', 'trakt', 'jellyfin'], release: 'local-preferred' });
  expect(v.safeParse(metadataSourceSchema, each.system.metadataSource).success).toBe(true);
  expect([read(one('facts-details'), each), read(one('facts-artwork'), each), read(one('facts-release'), each)]).toEqual(['tmdb-only', 'tmdb,trakt,jellyfin', 'local-preferred']);
  // The one order the list leaves out, because it is what "Your own first" does, still shows when it was chosen.
  const chosen = fresh({ metadataSource: { details: ['jellyfin', 'tmdb', 'trakt'], artwork: 'tmdb-only', release: 'local-preferred' } });
  expect(options(one('facts-details'), chosen)!.at(-1)).toEqual({ value: 'jellyfin,tmdb,trakt', label: 'Jellyfin, TMDB, Trakt' });
  expect(options(one('facts-artwork'), chosen)).toBeUndefined();
  expect(write(one('ports'), ' 443,, 8096 ', fresh()).patch).toEqual({ allowedProviderPorts: [443, 8096] });
  expect(write(one('ports'), '', fresh()).patch).toEqual({ allowedProviderPorts: [] });
  // What is no port is refused by Coast, and never quietly left out.
  expect(v.safeParse(v.partial(configSchema), write(one('ports'), '443, web', fresh()).patch).success).toBe(false);
  expect(write(one('hosts'), 'a.example\nb.example, https://c.example/x', fresh()).patch).toEqual({ serverAllowlist: ['a.example', 'b.example', 'https://c.example/x'] });
  expect(read(one('server-notes'), fresh({ notificationLevel: 'silent' }))).toBe('normal');
  expect(write(one('server-languages'), ['fr', 'pt', 'en'], fresh()).patch).toEqual({ subtitleLanguages: ['fr', 'pt', 'en'] });
  expect(options(one('server-languages'), fresh({ subtitleLanguages: ['pt'] }))!.at(-1)).toEqual({ value: 'pt', label: 'pt' });
  expect(write(one('collect'), true, fresh())).toEqual({ to: 'analytics', patch: { enabled: true } });
  // How backups are made goes as a whole, so nothing else about them is lost.
  expect(write(one('backups'), 3, fresh())).toEqual({ to: 'backups', patch: { enabled: false, time: '04:10', timeZone: 'UTC', recipient: 'cert', keep: 3 } });
  expect(held(one('backups'), { ...fresh(), backups: { ...fresh().backups, available: false } })).toBe(true);
});

const service = (id: string) => connected.find((one) => one.id === id)!;
const jellyfin: Instance = { id: 'j', provider: 'jellyfin', name: 'Living room', baseUrl: 'https://media.example', lanUrl: null, managementKeyConfigured: true, subtitleAuthority: 'viewer', configured: true, enabled: true, allowPrivateNetwork: true, linkedMediaInstanceId: null };
/** As it goes over the line, where what is not there is left out. */
const sent = (body: object) => JSON.parse(JSON.stringify(body)) as object;
test('a service is saved as the whole the classic interface sends', () => {
  expect(sent(bodyOf(jellyfin, { lanUrl: 'http://10.0.0.2:8096' }))).toEqual({ id: 'j', provider: 'jellyfin', name: 'Living room', baseUrl: 'https://media.example', lanUrl: 'http://10.0.0.2:8096', subtitleAuthority: 'viewer', removeJellyfinKey: false, allowPrivateNetwork: true });
  expect(sent(bodyOf(jellyfin, { forget: true }))).toMatchObject({ lanUrl: '', removeJellyfinKey: true });
  const asks = (id: string, written: Record<string, string>, more = {}) => sent(bodyOf({ ...blank(service(id)), ...more }, { written }));
  expect(asks('tmdb', { key: 'a'.repeat(32) })).toEqual({ provider: 'tmdb', name: 'TMDB', apiKey: 'a'.repeat(32), allowPrivateNetwork: false });
  expect(asks('tmdb', { key: 'a longer token' })).toMatchObject({ accessToken: 'a longer token' });
  expect(asks('igdb', { client: 'me', key: 'secret' })).toMatchObject({ provider: 'igdb', clientId: 'me', clientSecret: 'secret' });
  expect(asks('trakt', { client: 'me' })).toEqual({ provider: 'trakt', name: 'Trakt', clientId: 'me', allowPrivateNetwork: false });
  expect(asks('comicvine', { key: 'secret' })).toEqual({ provider: 'comic-vine', name: 'Comic Vine', apiKey: 'secret', allowPrivateNetwork: false });
  expect(asks('seerr', { key: 'secret' }, { baseUrl: 'https://ask.example', linkedMediaInstanceId: 'j' })).toEqual({ provider: 'seerr', name: 'Seerr', apiKey: 'secret', baseUrl: 'https://ask.example', linkedMediaInstanceId: 'j', allowPrivateNetwork: false });
  // A key that is not typed again is never sent, so Coast keeps the one it has.
  expect(Object.keys(sent(bodyOf(jellyfin, { written: { key: ' ' } })))).not.toContain('apiKey');
});
test('every setting of a service reads what it saves', () => {
  const settings = connected.flatMap(({ id, groups }) => groups.flatMap(({ settings }) => settings.map((setting) => [id, setting] as [string, Setting])));
  expect(settings.length).toBe(4);
  for (const [id, setting] of settings) {
    const draft = blank(service(id)), next: Value = setting.kind === 'switch' ? true : (offered(setting, [jellyfin]) ?? (setting as Extract<Setting, { kind: 'choice' }>).options).at(-1)!.value;
    expect([setting.id, readOf(setting, draft)]).toEqual([setting.id, setting.start]);
    expect([setting.id, readOf(setting, { ...draft, ...writeOf(setting, next) })]).toEqual([setting.id, next]);
  }
});
test('what stopping a service does is said before it stops', () => {
  expect(warns('steam')).toBe('');
  expect(warns('tmdb')).toContain('setup page');
  expect(warns('jellyfin', { id: 'x', accounts: [] })).toBe('');
  expect(warns('jellyfin', { id: 'x', accounts: [{ username: 'sol', connectionId: 'c', removals: [{ workId: 'w', title: 'One' }, { workId: 'v', title: 'Two' }], unresolved: [], uncertain: false }] })).toBe('The Trakt collection of sol is made from it. 2 titles stay there until they clean it up.');
});
