// Where a path used to end without a word: who has nowhere to ask for a title, an invite that needs no Jellyfin, a library that is still coming in, what everyone on the server gets, and who can't play what a party is about. Against a real database.
import { beforeAll, expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { getConfig } from '../src/lib/server/config';
import { getFeatureConfig } from '../src/lib/server/features';
import { people, saveEveryone as weighEveryone } from '../src/lib/server/auth/people.server';
import { asksAnywhere } from '../src/lib/providers/seerr/connection.server';
import { libraryArrives } from '../src/lib/server/queries/library-arrives';
import { partyLacks } from '../src/lib/planning/parties.server';
import type { SessionUser } from '../src/lib/server/auth';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
let owner: SessionUser, admin: SessionUser, member: SessionUser, instance = '';
const user = async (name: string, role: 'admin' | 'user', isOwner = false) => (await getSql()<SessionUser[]>`insert into users(username,role,owner) values(${`${name}-${crypto.randomUUID().slice(0, 8)}`},${role},${isOwner}) returning *`)[0]!;
const gets = async (id: string, feature: string) => (await getSql()`select coast_feature_enabled(${id}::uuid,${feature}) as yes`)[0]!.yes as boolean;
const areas = (level: 'change' | 'view') => getSql()`update system_settings set value=jsonb_set(value,'{adminAreas,people}',to_jsonb(${level}::text)) where key='coast'`;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into system_settings(key,value) values('coast',${await getConfig()}::jsonb) on conflict(key) do update set value=excluded.value`;
  await db`update users set owner=false where owner`;
  owner = await user('owner', 'admin', true); admin = await user('admin', 'admin'); member = await user('member', 'user');
  [{ id: instance }] = await db<[{ id: string }]>`insert into provider_instances(provider,name,base_url,enabled) values('jellyfin',${`Walk ${crypto.randomUUID()}`},'http://walk.invalid',true) returning id`;
});

/** Looks at who it changes and then saves it, as the page does. */
const saveEveryone = async (who: SessionUser, features: Record<string, boolean>) => {
  const {version} = await weighEveryone(who, {features}) as {version:string};
  return await weighEveryone(who, {features, confirm:version}) as {gets:Record<string, boolean>};
};

run('what everyone gets counts at once, and only for whoever has no other answer', async () => {
  expect((await people(owner)).gets).toMatchObject({ screen: true, homeProfiles: false });
  expect((await saveEveryone(owner, { music: true, homeProfiles: true })).gets).toMatchObject({ music: true, homeProfiles: true, screen: true });
  expect(await gets(member.id, 'music')).toBe(true);
  // Allowed for everyone is not turned on for everyone.
  expect(await gets(member.id, 'homeProfiles')).toBe(false);
  await getSql()`update users set settings='{"features":{"homeProfiles":true}}'::jsonb where id=${member.id}`;
  expect(await gets(member.id, 'homeProfiles')).toBe(true);
  expect((await getFeatureConfig(member.id)).features.homeProfiles).toBe(true);
  await getSql()`update users set settings=settings||'{"featurePermissions":{"music":false,"homeProfiles":false}}'::jsonb where id=${member.id}`;
  expect(await gets(member.id, 'music')).toBe(false);
  expect(await gets(member.id, 'homeProfiles')).toBe(false);
  await saveEveryone(owner, { screen: false });
  expect((await getConfig()).features).toMatchObject({ screen: false });
  expect((await saveEveryone(owner, { screen: true, music: false, homeProfiles: false })).gets).toMatchObject({ screen: true, music: false, homeProfiles: false });
  const [last] = await getSql()`select details from account_audit where event='server.features' order by created_at desc limit 1`;
  expect(last!.details).toEqual({ features: { screen: true, music: false, homeProfiles: false } });
});

run('only whoever looks after people says what everyone gets', async () => {
  await expect(saveEveryone(member, { music: true })).rejects.toMatchObject({ status: 403 });
  await expect(saveEveryone(owner, { newInterface: true } as never)).rejects.toThrow();
  await areas('view');
  try { await expect(saveEveryone(admin, { music: true })).rejects.toMatchObject({ status: 403 }); } finally { await areas('change'); }
  expect((await getConfig()).experimentalMusic).toBe(false);
});

run('someone without a Jellyfin account has nowhere to ask, and nothing that comes in', async () => {
  expect(await asksAnywhere(member.id)).toBe(false);
  expect(await libraryArrives(member)).toBeUndefined();
  expect(await libraryArrives(owner)).toBe('connect');
});

run('a library comes in until it was read once, and never longer than a day', async () => {
  const db = getSql();
  const [connection] = await db`insert into provider_connections(user_id,instance_id,external_user_id,status) values(${owner.id},${instance},'owner','connected') returning id`;
  expect(await libraryArrives(owner)).toBe('coming');
  await db`update provider_connections set created_at=now()-interval '2 days' where id=${connection!.id}`;
  expect(await libraryArrives(owner)).toBeUndefined();
});

run('a party says which friends have no copy, and nothing about anybody else', async () => {
  const db = getSql(), [work] = await db`insert into works(category,kind) values('screen','movie') returning id`;
  await db`insert into media(id,kind,title) values(${work!.id},'movie','Paper Moons')`;
  const [item] = await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${instance},'moons',${work!.id},'movie') returning id`;
  const [connection] = await db`insert into provider_connections(user_id,instance_id,external_user_id,status) values(${admin.id},${instance},'admin','connected') returning id`;
  await db`insert into availability(user_id,connection_id,media_id,provider_item_id,verified_at) values(${admin.id},${connection!.id},${work!.id},${item!.id},now())`;
  await saveEveryone(owner, { parties: true });
  const stranger = await user('stranger', 'user');
  for (const other of [admin, member]) { const [a, b] = [owner.id, other.id].sort(); await db`insert into friendships(user_a,user_b,requested_by,state) values(${a!},${b!},${owner.id},'accepted')`; }
  const lacks = await partyLacks(owner.id, new URL(`http://coast/?title=${work!.id}`));
  expect(lacks).toEqual({ [member.id]: [work!.id] });
  expect(lacks).not.toHaveProperty(stranger.id);
  await saveEveryone(owner, { parties: false });
  await expect(partyLacks(owner.id, new URL(`http://coast/?title=${work!.id}`))).rejects.toMatchObject({ status: 403 });
});
