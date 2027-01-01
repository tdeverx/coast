import { beforeAll, expect, mock, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { getConfig } from '../src/lib/server/config';
import { managedRights, rightOf, type RightValue, type Sheet } from '../src/lib/auth/rights';
import type { InviteDefaults } from '../src/lib/auth/invites';
import type { SessionUser } from '../src/lib/server/auth';
import { dropException, people, person, saveEveryone, saveGroup, setException } from '../src/lib/server/auth/people.server';
import { provisionPolicy } from '../src/lib/providers/jellyfin/provisioning.server';
import * as connection from '../src/lib/providers/jellyfin/connection.server';

// Everyone is the group everyone is in: what it says reaches whoever left it open, and nobody else.
const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const library = 'a'.repeat(32), elsewhere = 'b'.repeat(32);
/** The account Coast asks Jellyfin as, and what it last made of someone there. */
let asks = '';
const generation = crypto.randomUUID(), policies: Record<string, unknown>[] = [];
if (process.env.COAST_DB_TEST === '1') mock.module('../src/lib/providers/jellyfin/connection.server', () => ({ ...connection, getJellyfin: async (_: string, on?: string) => ({
  connection: { externalUserId: 'admin', accountGeneration: generation }, instance: { id: server, serverIdentity: 'pinned' },
  adapter: { identity: async () => {}, userPolicy: async () => ({ administrator: true, disabled: false }), virtualFolders: async () => [{ ItemId: on === other ? elsewhere : library }],
    userForProvisioning: async () => ({ Name: 'someone', Policy: {} }), setProvisionPolicy: async (_: string, policy: Record<string, unknown>) => { policies.push(policy); } },
}) }));
type Look = { version: string; effects: { username: string; changes: { right: string; from: RightValue; to: RightValue }[] }[] };
let owner: SessionUser, server = '', other = '';
const who: Record<string, string> = {};
const jellyfin = (settings: InviteDefaults['jellyfin'] = {}): InviteDefaults => ({ account: 'managed', ...(asks && { connectionId: asks }), folders: [], jellyfin: { EnableAllFolders: true, ...settings }, access: {}, preferences: {}, membershipDays: null });
async function member(name: string, active: InviteDefaults, group?: string) {
  const [{ id }] = await getSql()<[{ id: string }]>`insert into users(username, role, group_id) values(${name}, 'user', ${group ?? null}) returning id`;
  await getSql()`insert into onboarding_provisioning(user_id, connection_id, account_generation, folders, state, remote_id, active_defaults) values(${id}, ${asks}, ${generation}, ${active.folders}::jsonb, 'complete', ${name}, ${active}::jsonb)`;
  return (who[name] = id);
}
const group = async (name: string, defaults: InviteDefaults) => (await getSql()<[{ id: string }]>`insert into invite_presets(name, defaults) values(${name}, ${defaults}::jsonb) returning id`)[0].id;
const reads = (right: string, sheet: Sheet) => rightOf(right)!.read(sheet);
const stored = async (id: string, right: string) => reads(right, (await people(owner)).groups.find((one) => one.id === id)!);
const open = async (id: string) => (await people(owner)).groups.find((one) => one.id === id)!.open;
const all = async (rights: Record<string, RightValue>) => { const look = await saveEveryone(owner, { rights }) as unknown as Look; return { look, save: () => saveEveryone(owner, { rights, confirm: look.version }) }; };
let friends = '', own = '', coast = '';

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into system_settings(key, value) values('coast', ${await getConfig()}::jsonb) on conflict(key) do update set value = excluded.value`;
  [owner] = await db<SessionUser[]>`insert into users(username, role, owner) values('owner', 'admin', true) returning *`;
  [{ id: server }] = await db<[{ id: string }]>`insert into provider_instances(provider, name, base_url) values('jellyfin', 'Fixture', 'https://fixture.invalid') returning id`;
  [{ id: asks }] = await db<[{ id: string }]>`insert into provider_connections(user_id, instance_id, status, account_generation) values(${owner.id}, ${server}, 'connected', ${generation}) returning id`;
  friends = await group('Friends', jellyfin()); own = await group('Own', jellyfin({ EnableContentDownloading: false })); coast = await group('Only Coast', { ...jellyfin(), account: 'coast', jellyfin: {} });
  await member('ann', jellyfin(), friends); await member('ben', jellyfin({ EnableContentDownloading: false }), own); await member('cy', jellyfin()); await member('dee', jellyfin({ RemoteClientBitrateLimit: 8_000_000 })); await member('eve', jellyfin(), coast);
});

test('what Everyone says before anyone said anything is how Coast makes an account', () => {
  const made: Record<string, unknown> = provisionPolicy({}, [], { EnableAllFolders: true });
  for (const right of managedRights.filter(({ setting }) => setting?.keeps[0]!.startsWith('policy.'))) {
    const key = right.setting!.keeps[0]!.slice('policy.'.length);
    if (made[key] === undefined) continue;
    const sheet: Sheet = { defaults: jellyfin({ [key]: made[key] }), features: {} };
    expect([key, right.read({ defaults: jellyfin(), features: {} })]).toEqual([key, right.read(sheet)]);
  }
});

run('a change to Everyone is told first, and reaches who left it open', async () => {
  const { look, save } = await all({ EnableContentDownloading: true });
  // Ben's group says it itself, and Eve's is only about Coast, so for her it is as without a group.
  expect(look.effects.map(({ username, changes }) => [username, changes])).toEqual(expect.arrayContaining(['ann', 'cy', 'dee', 'eve'].map((name) => [name, [{ right: 'EnableContentDownloading', from: false, to: true }]])));
  expect(look.effects).toHaveLength(4);
  expect(await stored(friends, 'EnableContentDownloading')).toBe(false);
  await save();
  expect(await stored(friends, 'EnableContentDownloading')).toBe(true);
  expect(await open(friends)).toContain('EnableContentDownloading');
  expect(await stored(own, 'EnableContentDownloading')).toBe(false);
  expect((await people(owner)).base).toEqual({ EnableContentDownloading: true });
  expect(saveEveryone(owner, { rights: {}, confirm: 'old' })).rejects.toMatchObject({ status: 409 });
});

run('who had something else than everyone keeps it, as something of their own', async () => {
  const { look, save } = await all({ EnableContentDownloading: true, bitrate: 20 });
  expect(look.effects.map(({ username }) => username)).not.toContain('dee');
  await save();
  expect((await person(owner, who.dee!)).exceptions).toMatchObject([{ right: 'bitrate', value: 8 }]);
  // And what they go back to without it is what everyone has by then.
  await (await all({ EnableContentDownloading: true, bitrate: 40 })).save();
  const [{ back }] = await getSql()<[{ back: unknown }]>`select back from access_exceptions where user_id = ${who.dee!}`;
  expect(back).toEqual({ was: 40 });
});

run('a second change before Jellyfin has the first still counts', async () => {
  const waits = async () => (await getSql()<{ limit: number | null }[]>`select (t.payload#>>'{defaults,jellyfin,RemoteClientBitrateLimit}')::int as limit from outbox_actions t join onboarding_provisioning p on t.payload->>'version' = p.xmin::text where p.user_id = ${who.cy!}`)[0]?.limit;
  expect(await waits()).toBe(40_000_000);
  // Nothing of their own came of it, and what was on its way goes too.
  await (await all({ EnableContentDownloading: true })).save();
  expect(await waits()).toBeNull();
  expect((await person(owner, who.cy!)).exceptions).toEqual([]);
  await (await all({ EnableContentDownloading: true, bitrate: 40 })).save();
});

run('a group says it itself, and leaves it to Everyone again', async () => {
  const at = async () => (await people(owner)).groups.find((one) => one.id === friends)!;
  const save = async (sheet: Sheet, left: string[]) => { const body = { id: friends, name: 'Friends', sheet, open: left }, { version } = await saveGroup(owner, body) as { version: string }; await saveGroup(owner, { ...body, confirm: version }); };
  const { defaults, features, open: before } = await at();
  await save(rightOf('bitrate')!.write({ defaults, features }, 4), before.filter((id) => id !== 'bitrate'));
  await (await all({ EnableContentDownloading: true, bitrate: 60 })).save();
  expect(await stored(friends, 'bitrate')).toBe(4);
  const now = await at();
  await save({ defaults: now.defaults, features: now.features }, [...now.open, 'bitrate']);
  expect(await stored(friends, 'bitrate')).toBe(60);
});

run('what can’t be for someone is said before it is saved, and nothing is', async () => {
  await expect(saveEveryone(owner, { rights: { age: 12 } })).rejects.toMatchObject({ status: 409 });
  await expect(saveEveryone(owner, { rights: { nonsense: true } } as never)).rejects.toThrow();
  await expect(saveEveryone(owner, { rights: { MaxActiveSessions: 'many' } })).rejects.toThrow();
  expect((await people(owner)).base).toEqual({ EnableContentDownloading: true, bitrate: 60 });
});

run('one person can have each of them for themselves', async () => {
  await setException(owner, who.cy!, { right: 'PasswordResetProviderId', value: 'Mine' });
  await setException(owner, who.cy!, { right: 'MaxActiveSessions', value: 2 });
  const { exceptions } = await person(owner, who.cy!);
  expect(exceptions.map(({ right, value }) => [right, value]).sort()).toEqual([['MaxActiveSessions', 2], ['PasswordResetProviderId', 'Mine']]);
  await dropException(owner, who.cy!, 'MaxActiveSessions');
  expect((await person(owner, who.cy!)).exceptions.map(({ right }) => right)).toEqual(['PasswordResetProviderId']);
});

run('a group gets the libraries of Everyone that are on its server', async () => {
  const rights = { EnableContentDownloading: true, bitrate: 60, libraries: [library, elsewhere] };
  // Groups from before always said their libraries, so this only counts for one that leaves them open.
  const { defaults, features, open } = (await people(owner)).groups.find((one) => one.id === friends)!;
  const body = { id: friends, name: 'Friends', sheet: { defaults, features }, open: [...open, 'libraries'] }, { version } = await saveGroup(owner, body) as { version: string };
  await saveGroup(owner, { ...body, confirm: version });
  await (await all(rights)).save();
  expect(await stored(friends, 'libraries')).toEqual([library]);
  expect(await stored(own, 'libraries')).toBe('all');
  // An age limit fits then for who follows, but not for who has all libraries of their own.
  await expect(saveEveryone(owner, { rights: { ...rights, age: 12 } })).rejects.toMatchObject({ status: 409 });
});

run('a group that moves to another server gets the libraries of Everyone that are there', async () => {
  const db = getSql(), [{ id: second }] = await db<[{ id: string }]>`insert into provider_instances(provider, name, base_url) values('jellyfin', 'Second', 'https://second.invalid') returning id`;
  [{ id: other }] = await db<[{ id: string }]>`insert into provider_connections(user_id, instance_id, status, account_generation, credentials) values(${owner.id}, ${second}, 'connected', ${generation}, 'x') returning id`;
  const id = await group('Moves', jellyfin()), { connectionId: _, ...defaults } = jellyfin();
  const body = { id, name: 'Moves', sheet: { defaults: { ...defaults, serverId: second }, features: {} }, open: ['libraries'], serverId: second }, { version } = await saveGroup(owner, body) as { version: string };
  await saveGroup(owner, { ...body, confirm: version });
  expect(await stored(id, 'libraries')).toEqual([elsewhere]);
});

run('what someone goes back to are the libraries of Everyone on their own server', async () => {
  const back = async () => (await getSql()<[{ back: unknown }]>`select back from access_exceptions where user_id = ${who.cy!} and "right" = 'libraries'`)[0].back;
  const libraries = async (value: RightValue) => { await (await all({ EnableContentDownloading: true, bitrate: 60, libraries: value })).save(); return back(); };
  await setException(owner, who.cy!, { right: 'libraries', value: 'all' });
  expect(await back()).toEqual({ was: [library] });
  expect(await libraries('all')).toEqual({ was: 'all' });
  expect(await libraries([library, elsewhere])).toEqual({ was: [library] });
  expect(await libraries('all')).toEqual({ was: 'all' });
});
