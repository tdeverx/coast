import { afterAll, afterEach, beforeAll, expect, spyOn, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, createUser, newSession, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { beginHomePicker, cancelHomePromotion, chooseHomeProfile, claimHomeProfile, homeProfilePicker, listOwnHomeProfiles, lookAtClaim, offerHomePromotion, saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { acceptHandover, endHandover, offerHandover, previewHandover } from '../src/lib/server/auth/home-handover.server';
import { people, person, settleAsk } from '../src/lib/server/auth/people.server';
import { markProved } from '../src/lib/server/auth/security.server';
import { initialManagedAccess } from '../src/lib/auth/home-profile';
import { encryptCredential } from '../src/lib/server/security/credentials';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import * as provider from '../src/lib/providers/instances.server';

const enabled = process.env.COAST_DB_TEST === '1', password = 'Home-handover-fixture!';
const movies = 'a'.repeat(32), shows = 'c'.repeat(32);
/** Two people on one Jellyfin. What each of them can open there, and what became of the account Coast made for a profile. */
const ids = { owner: 'b'.repeat(32), other: 'e'.repeat(32), child: 'd'.repeat(32) };
const opens: Record<string, string[]> = { [ids.owner]: [movies, shows], [ids.other]: [movies] };
let down = false, childName = '', childPolicy: Record<string, unknown> = { IsAdministrator: false }, admin: SessionUser, server = '';
let mock: ReturnType<typeof spyOn>;

beforeAll(async () => {
  if (!enabled) return;
  admin = (await createFirstAdmin({ username: 'server-owner', password })).user;
  mock = spyOn(provider, 'instanceTransport').mockImplementation(() => async (path, init) => {
    if (down) throw new ProviderHttpError(503);
    const auth = new Headers(init?.headers).get('authorization') ?? '', who = auth.includes('token-other') ? ids.other : ids.owner, data = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
    if (path === '/System/Info/Public') return { Id: 'fixture-server', ServerName: 'Fixture', Version: '10.11.0', ProductName: 'Jellyfin Server' };
    if (path === '/Users/Me') return { Id: who, ServerId: 'fixture-server', Policy: { EnableMediaPlayback: true, EnableAllDevices: true, EnableAllFolders: false, EnabledFolders: opens[who], IsDisabled: false } };
    if (path === '/Library/VirtualFolders') return [{ ItemId: movies, Name: 'Movies' }, { ItemId: shows, Name: 'Shows' }];
    if (path === '/Users/New') { childName = data.Name; return { Id: ids.child }; }
    if (path === `/Users/${ids.child}`) return { Id: ids.child, Name: childName, Policy: childPolicy, Configuration: {} };
    if (path === `/Users/${ids.child}/Policy`) { childPolicy = data; return {}; }
    if (path === '/Users/AuthenticateByName') return { AccessToken: 'token-child', ServerId: 'fixture-server', User: { Id: ids.child, Name: childName } };
    if (path.startsWith('/UserViews/GroupingOptions?')) return opens[who].map((Id) => ({ Id, Name: Id }));
    if (path.startsWith('/Users/') && path.includes('/Items/')) return { Id: '0'.repeat(32), Name: 'Evidence', Type: 'Movie' };
    return {};
  });
  const [instance] = await getSql()`insert into provider_instances(provider,name,base_url,server_identity,credentials,settings) values('jellyfin','Fixture','https://provider-fixture.invalid','fixture-server',
    ${await encryptCredential(JSON.stringify({ apiKey: 'key' }))},${{ managementKeyGeneration: crypto.randomUUID() }}::jsonb) returning id`;
  server = instance.id;
});
afterEach(() => { down = false; });
afterAll(async () => { mock?.mockRestore(); await closeDb(); });

const made = (username: string) => createUser(admin, { username, password });
const mayHome = (id: string, on = true) => updateMemberFeatures(admin, id, { permissions: { homeProfiles: true }, preferences: on ? { homeProfiles: true } : {} });
const link = (owner: string, member: string) => getSql()`insert into home_profiles(owner_id,member_id) values(${owner},${member}) returning id`.then(([row]) => row.id as string);
async function jellyfin(user: string, external: string, token: string) {
  const [row] = await getSql()`insert into provider_connections(user_id,instance_id,external_user_id,credentials,status)
    values(${user},${server},${external},${await encryptCredential(JSON.stringify({ accessToken: token }))},'connected') returning id,account_generation as generation`;
  return row as { id: string; generation: string };
}
/** Someone at their own device, who just showed who they are unless they didn't. */
async function at(user: SessionUser, proved = true) {
  const { token } = await newSession(user), { sessionId } = (await authenticateSession(token))!, asker = { user, sessionId: sessionId! };
  await (proved ? markProved(asker) : getSql()`update sessions set proved_at=null where id=${sessionId}`);
  return { ...asker, token };
}

test.skipIf(!enabled)('a home moves to someone in it with everyone in one step, and only once both said so', async () => {
  const db = getSql(), ana = await made('ana'), theo = await made('theo'), wren = await made('wren');
  await mayHome(ana.id);
  const kid = await saveHomeProfile(ana, { name: 'Kid', maximumRating: '7' }), toTheo = await link(ana.id, theo.id); await link(ana.id, wren.id);
  // Nobody gets a home who may not have one.
  await expect(offerHandover(await at(ana), toTheo)).rejects.toMatchObject({ status: 403 });
  await mayHome(theo.id, false);
  await expect(offerHandover(await at(ana, false), toTheo)).rejects.toMatchObject({ code: 'proof_required' });
  // A profile without an account cannot get it, nor can anybody else's home be given away.
  await expect(offerHandover(await at(ana), kid.id)).rejects.toMatchObject({ status: 404 });
  await expect(offerHandover(await at(wren), toTheo)).rejects.toMatchObject({ status: 403 });
  await expect(previewHandover(theo, toTheo)).rejects.toMatchObject({ status: 404 });
  await offerHandover(await at(ana), toTheo);
  expect((await listOwnHomeProfiles(theo))[0].handover).toBeString();
  expect((await homeProfilePicker(ana.id, true)).find(({ id }) => id === toTheo)?.handover).toBeString();
  // The screen that asks who is watching says nothing about it.
  expect((await homeProfilePicker(ana.id)).some(({ handover }) => handover)).toBe(false);
  expect(await previewHandover(theo, toTheo)).toMatchObject({ from: 'ana', to: 'theo', linked: 1, stays: true, locked: false, profiles: [{ name: 'Kid', libraries: 0, kept: 0 }] });
  await endHandover(theo, toTheo);
  await expect(acceptHandover(await at(theo), toTheo)).rejects.toMatchObject({ status: 404 });
  expect(await db`select title from notifications where user_id=${ana.id} and kind='home-handover'`).toEqual([{ title: 'theo would rather not take over your home' }]);

  await offerHandover(await at(ana), toTheo);
  await expect(acceptHandover(await at(wren), toTheo)).rejects.toMatchObject({ status: 404 });
  await expect(acceptHandover(await at(theo, false), toTheo)).rejects.toMatchObject({ code: 'proof_required' });
  const code = await offerHomePromotion(ana, kid.id);
  // A device the home is shared on, and someone's own.
  const shared = await at(ana), own = await at(ana);
  await beginHomePicker(ana.id, shared.token);
  const open = await chooseHomeProfile({ sessionId: shared.sessionId, ownerId: ana.id, profileId: null, choosing: true, ownerVerified: true }, shared.token, kid.id, null);
  expect(await acceptHandover(await at(theo), toTheo)).toEqual({ stays: true, late: [] });
  expect(await authenticateSession(open.token)).toBeNull();
  expect((await authenticateSession(own.token))?.user.id).toBe(ana.id);
  expect((await homeProfilePicker(theo.id, true)).map(({ name }) => name).sort()).toEqual(['Kid', 'ana', 'theo', 'wren']);
  expect((await homeProfilePicker(theo.id, true)).find(({ name }) => name === 'Kid')?.maximumRating).toBe('7');
  expect((await listOwnHomeProfiles(ana))[0]).toMatchObject({ home: 'theo', managed: false });
  expect(await db`select 1 from home_profiles where owner_id=${ana.id}`).toHaveLength(0);
  await expect(claimHomeProfile({ code, username: 'late-kid', password })).rejects.toMatchObject({ status: 404 });
  // Whoever has it now can hand it back.
  const [back] = await db`select id from home_profiles where member_id=${ana.id}`;
  await offerHandover(await at(theo), back.id); await acceptHandover(await at(ana), back.id);
  expect((await homeProfilePicker(ana.id, true)).map(({ name }) => name).sort()).toEqual(['Kid', 'ana', 'theo', 'wren']);
});

test.skipIf(!enabled)('an offer runs out, and only one person has it at a time', async () => {
  const db = getSql(), ana = await made('ana-two'), theo = await made('theo-two'), wren = await made('wren-two');
  for (const one of [ana, theo, wren]) await mayHome(one.id);
  const toTheo = await link(ana.id, theo.id), toWren = await link(ana.id, wren.id);
  await offerHandover(await at(ana), toTheo);
  await expect(offerHandover(await at(ana), toWren)).rejects.toMatchObject({ status: 409 });
  await db`update home_profiles set handover_until=now()-interval '1 minute' where id=${toTheo}`;
  await expect(acceptHandover(await at(theo), toTheo)).rejects.toMatchObject({ status: 404 });
  await offerHandover(await at(ana), toWren);
  expect((await listOwnHomeProfiles(theo))[0].handover).toBeUndefined();
  // Two answers at once end in one home.
  const both = await Promise.allSettled([acceptHandover(await at(wren), toWren), acceptHandover(await at(wren), toWren)]);
  expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(await db`select count(*)::int as many from home_profiles where owner_id=${wren.id}`).toEqual([{ many: 2 }]);
});

test.skipIf(!enabled)('an admin leaves the home they hand over, because nobody opens an admin from a shared screen', async () => {
  const theo = await made('theo-three');
  await mayHome(admin.id); await mayHome(theo.id);
  await saveHomeProfile(admin, { name: 'Guest' });
  const toTheo = await link(admin.id, theo.id);
  expect((await previewHandover(admin, toTheo)).stays).toBe(false);
  await offerHandover(await at(admin), toTheo);
  expect((await acceptHandover(await at(theo), toTheo)).stays).toBe(false);
  expect((await homeProfilePicker(theo.id, true)).map(({ name }) => name).sort()).toEqual(['Guest', 'theo-three']);
  expect(await listOwnHomeProfiles(admin)).toEqual([]);
});

test.skipIf(!enabled)('libraries follow the new owner’s own access, and an account of its own starts without them and keeps its limits', async () => {
  const db = getSql(), ana = await made('ana-four'), theo = await made('theo-four');
  for (const one of [ana, theo]) await mayHome(one.id);
  const { id: hers, generation } = await jellyfin(ana.id, ids.owner, 'token-owner'), { id: his } = await jellyfin(theo.id, ids.other, 'token-other');
  const [film] = await db`insert into works(kind,category) values('movie','screen') returning id`;
  await db`insert into media(id,kind,title) values(${film.id},'movie','Evidence')`;
  const scanId = crypto.randomUUID(), ends = new Date(Date.now() + 600_000).toISOString();
  await db`insert into provider_items(instance_id,external_id,kind,media_id,snapshot) values(${server},${'f'.repeat(32)},'movie',${film.id},
    ${{ screenAccess: { libraries: Object.fromEntries([movies, shows].map((id) => [id, { scanId, sourceType: 'Library' }])) } }}::jsonb)`;
  await db`update provider_instances set settings=settings||${{ screenLibraryCensus: Object.fromEntries([movies, shows].map((id) => [id, { serverIdentity: 'fixture-server', serverVersion: '10.11.0', sourceConnectionId: hers, accountGeneration: generation, externalUserId: ids.owner, scanId, total: 1, completedAt: new Date().toISOString(), expiresAt: ends }])) }}::jsonb where id=${server}`;
  const kid = await saveHomeProfile(ana, { name: 'Kid', maximumRating: '13', hideUnrated: true, libraries: [`${hers}:${movies}`, `${hers}:${shows}`], access: { ...initialManagedAccess(), jellyfin: { MaxParentalRating: 16 } } });
  const { syncManagedHomeProfile } = await import('../src/lib/server/auth/home-profiles.server');
  await syncManagedHomeProfile(ana, kid.id);
  expect(childPolicy).toMatchObject({ EnabledFolders: [movies, shows], MaxParentalRating: 16 });
  const toTheo = await link(ana.id, theo.id);
  await offerHandover(await at(ana), toTheo);
  expect((await previewHandover(theo, toTheo)).profiles).toEqual([{ name: 'Kid', libraries: 2, kept: 1 }]);
  // While Jellyfin is silent nobody loses a library over it.
  down = true;
  await expect(acceptHandover(await at(theo), toTheo)).rejects.toMatchObject({ status: 502 });
  down = false;
  expect(await acceptHandover(await at(theo), toTheo)).toEqual({ stays: true, late: [] });
  const [{ libraries, member_id: id }] = await db`select libraries,member_id from home_profiles where id=${kid.id}`;
  expect(libraries).toEqual([`${his}:${movies}`]);
  const [job] = await db`select payload from outbox_actions where kind='jellyfin.member-policy' and payload->>'userId'=${id}`;
  expect(job.payload.defaults.folders).toEqual([movies]);

  // The owner of the home may ask for libraries for them. Taking the link back takes that back.
  const notes = () => db`select title,body from notifications where user_id=${admin.id} and kind='access-request'`;
  await offerHomePromotion(theo, kid.id);
  expect((await people(admin)).asks).toHaveLength(0);
  await offerHomePromotion(theo, kid.id, true);
  expect(await notes()).toEqual([{ title: 'theo-four asks for library access', body: 'For Kid, who gets their own account.' }]);
  await cancelHomePromotion(theo, kid.id);
  expect(await notes()).toEqual([]); expect((await people(admin)).asks).toHaveLength(0);
  // A no is heard by whoever asked. Asking again is a new ask, and a yes waits for the account.
  await offerHomePromotion(theo, kid.id, true);
  const [first] = (await people(admin)).asks;
  expect(first).toMatchObject({ userId: id, right: 'libraries', why: 'theo-four asks for them' });
  await settleAsk(admin, first.id, { grant: false });
  await offerHomePromotion(theo, kid.id, true);
  const [ask] = (await people(admin)).asks;
  await expect(settleAsk(admin, ask.id, { grant: true, until: ends })).rejects.toMatchObject({ status: 409 });
  await settleAsk(admin, ask.id, { grant: true });
  expect(await notes()).toEqual([]);
  expect((await db`select title from notifications where user_id=${theo.id} and kind='access-answer' order by created_at`).map((one: { title: string }) => one.title)).toEqual(['No library access for Kid for now', 'Kid gets library access']);
  // Nothing about them changes yet, and a new link keeps the yes.
  expect(await db`select 1 from access_exceptions where user_id=${id}`).toHaveLength(0);
  const code = await offerHomePromotion(theo, kid.id, true);
  expect((await people(admin)).asks).toHaveLength(0);
  expect(await lookAtClaim(code)).toMatchObject({ name: 'Kid', home: 'theo-four' });
  down = true;
  await expect(claimHomeProfile({ code, username: 'grown-kid', password })).rejects.toMatchObject({ status: 503 });
  down = false;
  await expect(claimHomeProfile({ code, username: 'theo-four', password })).rejects.toMatchObject({ code: 'username_taken' });
  const claimed = await claimHomeProfile({ code, username: 'grown-kid', password, pin: '2468' });
  expect(claimed).toMatchObject({ user: { id, username: 'grown-kid' } });
  // An admin said yes, so the libraries are theirs, and nothing else holds a full account back. Coast's own age limit is Jellyfin's to keep from here on.
  const kept = async () => (await db`select p.active_defaults,p.lifecycle,c.status,u.access_defaults from onboarding_provisioning p join users u on u.id=p.user_id join provider_connections c on c.user_id=u.id where p.user_id=${id}`)[0];
  expect(childPolicy).toMatchObject({ EnabledFolders: [movies], MaxParentalRating: 13, BlockUnratedItems: ['Movie', 'Series'], IsDisabled: false });
  expect(await kept()).toMatchObject({ lifecycle: 'active', status: 'connected', access_defaults: {}, active_defaults: { folders: [movies], access: {}, jellyfin: { MaxParentalRating: 13 } } });
  const mine = (await homeProfilePicker(theo.id, true)).find((one) => one.id === kid.id)!;
  expect(mine).toMatchObject({ locked: true, linkedAccount: { username: 'grown-kid' }, libraries: [], maximumRating: 'none' });
  expect(mine.access).toBeUndefined();

  // They were never asked about it.
  expect(await db`select 1 from notifications where user_id=${id}`).toHaveLength(0);
});

test.skipIf(!enabled)('an owner who gives access themselves asks nobody, and what can’t be given is asked again', async () => {
  const db = getSql(), kid = await saveHomeProfile(admin, { name: 'Wren' });
  const [{ member_id: id }] = await db`select member_id from home_profiles where id=${kid.id}`;
  // Without a Jellyfin account of Coast's making there is nothing to open.
  await db`update home_profiles set libraries=${{ of: [`${crypto.randomUUID()}:${movies}`] }}::jsonb->'of' where id=${kid.id}`;
  await expect(offerHomePromotion(admin, kid.id, true)).rejects.toMatchObject({ status: 409 });
  await db`insert into onboarding_provisioning(user_id,authority_instance_id,account_generation,remote_id,state,folders,active_defaults) values(${id},${server},gen_random_uuid(),${ids.child},'complete','[]'::jsonb,${{ folders: [movies] }}::jsonb)`;
  const code = await offerHomePromotion(admin, kid.id, true);
  expect(await db`select granted,settled_by from access_asks where user_id=${id}`).toEqual([{ granted: true, settled_by: admin.id }]);
  expect(await db`select 1 from notifications where kind='access-request'`).toHaveLength(0);
  await db`delete from onboarding_provisioning where user_id=${id}`;
  await claimHomeProfile({ code, username: 'grown-wren', password });
  expect((await people(admin)).asks[0]).toMatchObject({ userId: id, right: 'libraries' });
  expect(await db`select title from notifications where user_id=${admin.id} and kind='access-request'`).toHaveLength(1);
});

test.skipIf(!enabled)('without a yes an account of its own has nothing to play, and a later yes opens it within the limits', async () => {
  const db = getSql(), theo = (await db`select id,username,email,role,settings from users where username='theo-four'`)[0] as SessionUser;
  const kid = await saveHomeProfile(theo, { name: 'Lou' }), [{ member_id: id }] = await db`select member_id from home_profiles where id=${kid.id}`;
  await db`delete from onboarding_provisioning where remote_id=${ids.child}`;
  await db`insert into onboarding_provisioning(user_id,authority_instance_id,account_generation,remote_id,state,folders,active_defaults) values(${id},${server},gen_random_uuid(),${ids.child},'complete',${{ f: [movies] }}::jsonb->'f',
    ${{ account: 'managed', folders: [movies], jellyfin: { MaxParentalRating: 9 }, access: { libraryOnly: true }, preferences: {}, membershipDays: null }}::jsonb)`;
  await db`update home_profiles set libraries=${{ of: [`${crypto.randomUUID()}:${movies}`] }}::jsonb->'of' where id=${kid.id}`;
  const code = await offerHomePromotion(theo, kid.id, true);
  await claimHomeProfile({ code, username: 'grown-lou', password });
  expect(childPolicy).toMatchObject({ EnableAllFolders: false, EnabledFolders: [], MaxParentalRating: 9 });
  // An admin can look at them like this, and nothing else in Coast is held back.
  expect((await person(admin, id)).now.defaults).toMatchObject({ folders: [], access: {} });
  const ask = (await people(admin)).asks.find(({ userId }) => userId === id)!;
  down = true;
  await expect(settleAsk(admin, ask.id, { grant: true })).rejects.toBeDefined();
  down = false;
  await settleAsk(admin, ask.id, { grant: true });
  expect(childPolicy).toMatchObject({ EnabledFolders: [movies], MaxParentalRating: 9 });
  expect((await person(admin, id)).now.defaults).toMatchObject({ folders: [movies], access: {} });
  expect((await people(admin)).asks.filter(({ userId }) => userId === id)).toHaveLength(0);
});
