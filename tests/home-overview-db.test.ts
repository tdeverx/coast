import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, newSession, updateMemberFeatures } from '../src/lib/server/auth';
import { handleHomeProfiles } from '../src/lib/server/api/home-profiles.server';

const enabled = process.env.COAST_DB_TEST === '1';
let owner: Awaited<ReturnType<typeof createFirstAdmin>>['user'];
beforeAll(async () => {
  if (!enabled) return;
  owner = (await createFirstAdmin({username:'overview-owner',password:'Home-overview-fixture!'})).user;
  await updateMemberFeatures(owner,owner.id,{permissions:{homeProfiles:true},preferences:{homeProfiles:true}});
});
afterAll(closeDb);

test.skipIf(!enabled)('the home reads as one answer, and only a verified owner session gets the profiles', async () => {
  const identity = await authenticateSession((await newSession(owner)).token);
  if (!identity?.sessionId) throw new Error('No owner session');
  const home = {sessionId:identity.sessionId,ownerId:owner.id,profileId:null,choosing:false,ownerVerified:true};
  const all = await handleHomeProfiles(owner,home);
  expect(all.profiles[0]).toMatchObject({id:'owner'});
  expect(all.scope?.features.homeProfiles).toBe(true);
  for (const other of [{...home,ownerVerified:false},{...home,profileId:crypto.randomUUID()},{...home,ownerId:crypto.randomUUID()}])
    expect(await handleHomeProfiles(owner,other)).toMatchObject({profiles:[],scope:null});
  await expect(handleHomeProfiles(owner,{...home,choosing:true})).rejects.toMatchObject({status:403});
  await expect(handleHomeProfiles(owner,undefined)).rejects.toMatchObject({status:403});
});
