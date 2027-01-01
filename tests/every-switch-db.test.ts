import {afterAll, beforeAll, expect, test} from 'bun:test';
import {featureRights} from '../src/lib/auth/rights';
import {getMetadataEditor, saveMetadataOverrides} from '../src/lib/catalogue/overrides/service.server';
import {plannedParties} from '../src/lib/planning/parties.server';
import {handleAudiobooks} from '../src/lib/server/api/audiobooks.server';
import type {ApiContext} from '../src/lib/server/api/context.server';
import {moveToGroup, people, saveAdminAreas, saveEveryone as weighEveryone, saveGroup} from '../src/lib/server/auth/people.server';
import type {SessionUser} from '../src/lib/server/auth';
import {getConfig} from '../src/lib/server/config';
import {closeDb, getSql} from '../src/lib/server/db';
import {getFeatureConfig} from '../src/lib/server/features';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const person = (username:string, role:SessionUser['role'], owner=false):SessionUser =>
  ({id:crypto.randomUUID(), username, role, owner, settings:{}, email:null});
const owner = person('Owner', 'admin', true), admin = person('Admin', 'admin'), member = person('Member', 'user');
const title = crypto.randomUUID();

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  for (const {id,username,role,owner:owns} of [owner, admin, member])
    await db`insert into users(id,username,role,owner) values (${id},${username},${role},${!!owns})`;
  await db`insert into media(id,kind,title) values (${title},'movie','Old name')`;
});
afterAll(async () => { if (process.env.COAST_DB_TEST==='1') await closeDb(); });

/** What someone has, which the server and the database have to agree on. */
async function has({id}:SessionUser) {
  const {features} = await getFeatureConfig(id);
  const [{flags}] = await getSql()`select jsonb_object_agg(name, coast_feature_enabled(${id},name)) as flags from jsonb_object_keys(${features}::jsonb) as keys(name)`;
  expect(flags).toEqual(features);
  return features;
}

/** Looks at who it changes and then saves it, as the page does. */
const saveEveryone = async (who: SessionUser, features: Record<string, boolean>) => {
  const {version} = await weighEveryone(who, {features}) as {version:string};
  return await weighEveryone(who, {features, confirm:version}) as {gets:Record<string, boolean>};
};

run('planning and matches are there for everyone, before anything is saved and after', async () => {
  for (const who of [owner, admin, member]) expect(await has(who)).toMatchObject({planning:true, cardTasteScores:true});
  await saveEveryone(admin, {parties:true});
  for (const who of [owner, admin, member]) expect(await has(who)).toMatchObject({planning:true, cardTasteScores:true, parties:true});
});

run('someone who was never given anything can plan a party, and a group decides whether they can', async () => {
  expect(await plannedParties(member.id)).toEqual([]);
  // What they once got for themselves doesn't keep a group from deciding, and without a word from the group they stay with everyone.
  await getSql()`update users set settings='{"featurePermissions":{"planning":true}}' where id=${member.id}`;
  const group = async (features:Record<string,boolean>, id?:string) => {
    const said = {...(id && {id}), name:'Friends', sheet:{defaults:{}, features}}, {version} = await saveGroup(owner, said) as {version:string};
    return (await saveGroup(owner, {...said, confirm:version}) as {id:string}).id;
  };
  const id = await group({}), {version} = await moveToGroup(owner, member.id, {groupId:id}) as {version:string};
  await moveToGroup(owner, member.id, {groupId:id, confirm:version});
  expect(await has(member)).toMatchObject({planning:true, cardTasteScores:true});
  await group({planning:false}, id);
  await expect(plannedParties(member.id)).rejects.toMatchObject({status:403});
  await group({}, id);
  expect(await plannedParties(member.id)).toEqual([]);
});

run('everything everyone gets can be turned off and on again, one by one', async () => {
  for (const {id} of featureRights) {
    const before = (await people(admin)).gets[id];
    expect((await saveEveryone(admin, {[id]:false})).gets[id]).toBe(false);
    for (const who of [owner, admin, member]) expect((await has(who))[id]).toBe(false);
    expect((await saveEveryone(admin, {[id]:true})).gets[id]).toBe(true);
    await has(member);
    await saveEveryone(admin, {[id]:before});
  }
  await expect(saveEveryone(member, {planning:false})).rejects.toMatchObject({status:403});
});

run('the owner says it for admins, and the owner and members keep theirs', async () => {
  for (const {id} of featureRights.filter(({id}) => ['planning','cardTasteScores','social','presence','playback','reader','personalisation','api'].includes(id))) {
    await saveAdminAreas(owner, {features:{[id]:false}});
    expect([(await has(owner))[id], (await has(admin))[id], (await has(member))[id]]).toEqual([true, false, true]);
    await saveAdminAreas(owner, {features:{[id]:null}});
    expect((await has(admin))[id]).toBe(true);
  }
});

run('titles, artwork and audiobooks are open to admins until the owner closes them', async () => {
  const name = (who:SessionUser, title:string) => saveMetadataOverrides(who.id, titleId, {values:{title}, locks:[]}), titleId = title;
  const book = async (who:SessionUser) => handleAudiobooks({uid:who.id, user:who, path:['audiobooks',crypto.randomUUID(),'books'], method:'GET', url:new URL('http://localhost/')} as unknown as ApiContext).then(() => 200, (cause:{status?:number}) => cause.status);
  await saveEveryone(owner, {book:true});
  await name(admin, 'By an admin'); await name(owner, 'By the owner');
  await expect(name(member, 'By a member')).rejects.toMatchObject({status:403});
  // There is no such audiobook, so whoever may choose hears that.
  expect([await book(owner), await book(admin), await book(member)]).toEqual([404, 404, 403]);
  for (const level of ['view','hidden'] as const) {
    await saveAdminAreas(owner, {areas:{titles:level}});
    await expect(name(admin, 'By an admin')).rejects.toMatchObject({status:403});
    await expect(getMetadataEditor(admin.id, title)).rejects.toMatchObject({status:403});
    await name(owner, 'By the owner');
    expect([await book(owner), await book(admin)]).toEqual([404, 403]);
  }
  await saveAdminAreas(owner, {areas:{titles:'change'}});
  await name(admin, 'By an admin');
  expect((await getConfig()).adminAreas.titles).toBe('change');
});
