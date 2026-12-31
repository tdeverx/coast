import {afterAll, beforeAll, expect, test} from 'bun:test';
import {reconcileFeatures} from '../src/lib/application/feature-transition.server';
import {featureRights} from '../src/lib/auth/rights';
import {featureDefinitions, featureValues, type FeatureValues} from '../src/lib/features';
import {handleSettings} from '../src/lib/server/api/settings.server';
import type {ApiContext} from '../src/lib/server/api/context.server';
import {updateMemberFeatures, updateUser, updateUserSettings, type SessionUser} from '../src/lib/server/auth';
import {people, saveAdminAreas} from '../src/lib/server/auth/people.server';
import {defaultConfig, getConfig} from '../src/lib/server/config';
import {closeDb, getSql} from '../src/lib/server/db';
import {getFeatureConfig, settingsFeaturePermissions} from '../src/lib/server/features';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const person = (username:string, role:SessionUser['role'], owner=false):SessionUser =>
  ({id:crypto.randomUUID(), username, role, owner, settings:{}, email:null});
const owner = person('Owner', 'admin', true);
const admin = person('One', 'admin'), other = person('Two', 'admin'), member = person('Member', 'user');
const all = Object.fromEntries(featureDefinitions.map(([name]) => [name, true])) as FeatureValues;
const choices = {newInterface:true, music:true, game:true, book:true, parties:true, homeProfiles:true};
const personal = {music:true, book:false, parties:true, homeProfiles:true};

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  for (const user of [owner, admin, other, member]) {
    await db`insert into users(id,username,role,owner,settings)
      values (${user.id},${user.username},${user.role},${!!user.owner},
        ${{features:choices, featurePermissions:user===other ? {game:true} : personal}}::jsonb)`;
  }
});
afterAll(async () => { if (process.env.COAST_DB_TEST==='1') await closeDb(); });

async function flags(id:string) {
  const db = getSql();
  const actual = (await getFeatureConfig(id)).features;
  const [sql] = await db`select jsonb_object_agg(name, coast_feature_enabled(${id},name)) as flags
    from jsonb_object_keys(${all}::jsonb) as keys(name)`;
  expect(sql.flags).toEqual(actual);
  expect((await getFeatureConfig(id, db)).features).toEqual(actual);
  return actual;
}

run('the update only grants the interface and cannot turn other personal choices into grants', async () => {
  expect(await flags(admin.id)).toEqual(featureValues(defaultConfig, choices, {...personal, newInterface:true}));
  expect(await flags(other.id)).toEqual(featureValues(defaultConfig, choices, {game:true, newInterface:true}));
  expect(await flags(member.id)).toEqual(featureValues(defaultConfig, choices, personal, false));
  expect(settingsFeaturePermissions(defaultConfig, admin)).toMatchObject({
    newInterface:true, homeProfiles:false, game:false, cardLayouts:false, analyticsDashboard:false,
  });
  await expect(updateUserSettings(admin,{features:{game:true}})).rejects.toMatchObject({status:403});
  await expect(updateMemberFeatures(admin,admin.id,{permissions:{game:true}})).rejects.toMatchObject({status:403});
  await expect(updateMemberFeatures({...admin,owner:true},admin.id,{permissions:{game:true}})).rejects.toMatchObject({status:403});
});

run('only the current owner sets the shared permissions, with a record and no general settings write', async () => {
  const db = getSql(), patch = {features:{game:true, music:false, newInterface:false}};
  await expect(saveAdminAreas(admin, patch)).rejects.toMatchObject({status:403});
  await expect(saveAdminAreas({...admin, owner:true}, patch)).rejects.toMatchObject({status:403});
  await expect(saveAdminAreas(owner, {features:{cardLayouts:true}})).rejects.toThrow();
  await handleSettings({user:admin, method:'POST', path:['settings','system'],
    body:{adminFeatures:{game:true}}} as unknown as ApiContext);
  expect((await getConfig()).adminFeatures).toEqual({newInterface:true});
  await saveAdminAreas(owner, patch);
  expect((await people(admin)).adminFeatures).toEqual(patch.features);
  const events = await db`select actor_id,details from account_audit where event='admins.areas'`;
  expect(events).toEqual([{actor_id:owner.id, details:patch}]);
  expect(await flags(owner.id)).toMatchObject({game:false, music:true, newInterface:true});
  expect(await flags(member.id)).toMatchObject({game:false, music:true, newInterface:false});
  for (const user of [admin, other]) {
    expect(await flags(user.id)).toMatchObject({game:true, music:false, newInterface:false});
    await expect(updateUserSettings(user,{features:{newInterface:true}})).rejects.toMatchObject({status:403});
  }
  await updateUserSettings(admin,{features:{game:false}});
  expect((await flags(admin.id)).game).toBe(false);
  expect((await flags(other.id)).game).toBe(true);
  await saveAdminAreas(owner, {features:{music:null, game:null, newInterface:null}});
  expect(await flags(admin.id)).toMatchObject({game:false, music:true, newInterface:false});
  expect(await flags(other.id)).toMatchObject({game:true, music:false, newInterface:false});
  expect((await getConfig()).adminFeatures).toEqual({});
});

run('membership and library restrictions survive a grant, and promotion does not change personal grants', async () => {
  const db = getSql();
  await saveAdminAreas(owner,{features:{newInterface:true, game:true, parties:true, sharing:true, requests:true}});
  await db`update users set access_defaults='{"sharing":false,"parties":false,"requests":false}' where id=${member.id}`;
  await updateUser(owner, member.id, {role:'admin'});
  expect(await flags(member.id)).toMatchObject({newInterface:true, game:true, parties:false, sharing:false, requests:false});
  await db`update users set access_defaults='{"libraryOnly":true}' where id=${member.id}`;
  expect(await flags(member.id)).toMatchObject({newInterface:false, game:false, parties:false, homeProfiles:false});
  await db`update users set access_defaults='{}' where id=${member.id}`;
  await updateUser(owner, member.id, {role:'user'});
  expect(await flags(member.id)).toEqual(featureValues(defaultConfig,choices,personal,false));
  const [user] = await db`select settings from users where id=${member.id}`;
  expect(user.settings.featurePermissions).toEqual(personal);
});

run('all group features agree for grants, refusals and returning to personal permissions', async () => {
  const db = getSql(), id = crypto.randomUUID();
  const grants = Object.fromEntries(featureRights.map(({id:key}) => [key, true]));
  expect(Object.keys(grants)).toHaveLength(18);
  await db`insert into users(id,username,role,settings) values (${id},'Choices','admin',
    ${{features:grants,featurePermissions:{game:true, music:false}}}::jsonb)`;
  for (const choice of [true, false, null]) {
    const features = Object.fromEntries(featureRights.map(({id:key}) => [key, choice]));
    await saveAdminAreas(owner,{features});
    const permissions = choice === null ? {game:true, music:false} : features;
    expect(await flags(id)).toEqual(featureValues(defaultConfig,grants,permissions));
  }
});

run('withdrawal cancels outstanding requests only for the affected admins', async () => {
  const db = getSql();
  await updateUserSettings(other,{features:{requests:false}});
  for (const user of [admin, other, owner, member]) {
    await db`insert into outbox_actions(user_id,kind,payload) values (${user.id},'seerr.request','{}')`;
  }
  await saveAdminAreas(owner, {features:{requests:false}});
  await saveAdminAreas(owner, {features:{requests:false}});
  expect((await flags(admin.id)).requests).toBe(false);
  expect((await flags(other.id)).requests).toBe(false);
  expect((await flags(owner.id)).requests).toBe(true);
  const jobs = await db<{id:string; payload:{subjectId:string}}[]>`select id,payload from outbox_actions where kind='feature.reconcile'`;
  expect(jobs.map(job => job.payload.subjectId)).toEqual([admin.id]);
  await reconcileFeatures({id:jobs[0].id, userId:owner.id, connectionId:null, kind:'feature.reconcile',
    attempts:1, correlationId:'example', payload:jobs[0].payload});
  const rows = await db<{user_id:string; state:string}[]>`select user_id,state from outbox_actions where kind='seerr.request'`;
  expect(new Map(rows.map(row => [row.user_id, row.state]))).toEqual(new Map([
    [admin.id, 'cancelled'], [other.id, 'pending'], [member.id, 'pending'], [owner.id, 'pending'],
  ]));
});
