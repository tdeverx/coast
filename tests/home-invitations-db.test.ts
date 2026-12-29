import { afterAll, beforeAll, expect, test } from 'bun:test';
import { closeDb, getSql } from '../src/lib/server/db';
import { authenticateSession, createFirstAdmin, createUser, newSession, updateMemberFeatures, type SessionUser } from '../src/lib/server/auth';
import { acceptHandover, offerHandover } from '../src/lib/server/auth/home-handover.server';
import { acceptInvitation, askedHome, endInvitation, invitedHome, inviteHome, lookAtInvitation } from '../src/lib/server/auth/home-invitations.server';
import { saveHomeProfile } from '../src/lib/server/auth/home-profiles.server';
import { markProved } from '../src/lib/server/auth/security.server';
import { handleInvitation } from '../src/lib/server/api/home-profiles.server';

const enabled = process.env.COAST_DB_TEST === '1', password = 'Home-invitation-fixture!';
let admin: SessionUser;
beforeAll(async () => { if (enabled) admin = (await createFirstAdmin({ username: 'server-owner', password })).user; });
afterAll(closeDb);

const made = (username: string) => createUser(admin, { username, password });
const mayHome = (id: string) => updateMemberFeatures(admin, id, { permissions: { homeProfiles: true }, preferences: { homeProfiles: true } });
const friends = (a: string, b: string) => getSql()`insert into friendships(user_a,user_b,requested_by,state) values(least(${a}::uuid,${b}::uuid),greatest(${a}::uuid,${b}::uuid),${a},'accepted')`;
async function at(user: SessionUser, proved = true) {
  const { token } = await newSession(user), { sessionId } = (await authenticateSession(token))!, asker = { user, sessionId: sessionId! };
  await (proved ? markProved(asker) : getSql()`update sessions set proved_at=null where id=${sessionId}`);
  return asker;
}
const homeOf = async (id: string) => (await getSql()`select owner_id from home_profiles where member_id=${id}`)[0]?.owner_id;
const notes = (id: string) => getSql()`select title,level,data from notifications where user_id=${id} and kind='home-invitation' order by created_at`;
async function owner(name: string) { const user = await made(name); await mayHome(user.id); return user; }

test.skipIf(!enabled)('a friend is asked, looks, and only their own yes puts them in', async () => {
  const rowan = await owner('rowan'), mara = await made('mara'), stranger = await made('stranger');
  await saveHomeProfile(rowan, { name: 'Kid' });
  // Someone who isn't a friend and someone who isn't there get the same answer.
  await expect(inviteHome(rowan, stranger.id)).rejects.toMatchObject({ status: 404, message: 'Choose one of your friends.' });
  await expect(inviteHome(rowan, crypto.randomUUID())).rejects.toMatchObject({ status: 404, message: 'Choose one of your friends.' });
  await friends(rowan.id, mara.id);
  await inviteHome(rowan, mara.id);
  await expect(inviteHome(rowan, mara.id)).rejects.toMatchObject({ status: 409 });
  expect(await homeOf(mara.id)).toBeUndefined();
  const [{ id }] = await askedHome(rowan.id);
  const [note] = await notes(mara.id);
  expect(note).toMatchObject({ title: 'rowan wants you in their home', level: 'persistent', data: { subjectId: id, destination: `/settings/account?view=profile&home=${id}` } });
  expect(await lookAtInvitation(mara, id)).toMatchObject({ home: 'rowan', people: [{ name: 'Kid' }], locked: false, why: undefined });
  // Nobody else can look, answer or say yes for them, the one who asked included.
  for (const other of [stranger, rowan]) {
    await expect(lookAtInvitation(other, id)).rejects.toMatchObject({ status: 404 });
    await expect(acceptInvitation(await at(other), id, {})).rejects.toMatchObject({ status: 404 });
  }
  await endInvitation(stranger, id);
  expect(await askedHome(rowan.id)).toHaveLength(1);
  await expect(acceptInvitation(await at(mara, false), id, {})).rejects.toMatchObject({ code: 'proof_required' });
  await acceptInvitation(await at(mara), id, { pin: '2468' });
  expect(await homeOf(mara.id)).toBe(rowan.id);
  expect(await getSql()`select 1 from profile_pins where user_id=${mara.id}`).toHaveLength(1);
  expect(await notes(mara.id)).toHaveLength(0);
  expect((await notes(rowan.id)).map((note: { title: string }) => note.title)).toEqual(['mara is in your home now']);
  expect(await askedHome(rowan.id)).toHaveLength(0);
  await expect(inviteHome(rowan, mara.id)).rejects.toMatchObject({ message: 'They are in your home already.' });
});

test.skipIf(!enabled)('a no is told once and leaves them alone for a week, and an invitation can be taken back or run out', async () => {
  const db = getSql(), ines = await owner('ines'), noor = await made('noor');
  await friends(ines.id, noor.id);
  const ask = async () => { await inviteHome(ines, noor.id); return (await askedHome(ines.id))[0].id; };
  await endInvitation(ines, await ask());
  expect(await invitedHome(noor.id)).toHaveLength(0);
  expect(await notes(noor.id)).toHaveLength(0);
  const refused = await ask();
  await endInvitation(noor, refused); await endInvitation(noor, refused);
  expect((await notes(ines.id)).map((note: { title: string }) => note.title)).toEqual(['noor would rather not join your home']);
  expect(await askedHome(ines.id)).toHaveLength(0);
  await expect(acceptInvitation(await at(noor), refused, {})).rejects.toMatchObject({ status: 404 });
  // Taking it back after a no doesn't open the way to ask again at once.
  await endInvitation(ines, refused);
  await expect(inviteHome(ines, noor.id)).rejects.toMatchObject({ message: 'They said no a short while ago. Ask again in a few days.' });
  await db`update home_invitations set expires_at=now()-interval '1 minute' where id=${refused}`;
  const late = await ask();
  await db`update home_invitations set expires_at=now()-interval '1 minute' where id=${late}`;
  await expect(acceptInvitation(await at(noor), late, {})).rejects.toMatchObject({ status: 404 });
  expect(await homeOf(noor.id)).toBeUndefined();
});

test.skipIf(!enabled)('whoever has a home already is told what to do first, and only they are', async () => {
  const db = getSql(), lena = await owner('lena'), omar = await owner('omar'), pia = await made('pia'), ravi = await made('ravi');
  await friends(lena.id, omar.id); await friends(lena.id, pia.id); await friends(omar.id, pia.id); await friends(lena.id, ravi.id);
  const kid = await saveHomeProfile(omar, { name: 'Bo' });
  await db`insert into home_profiles(owner_id,member_id) values(${omar.id},${pia.id})`;
  await inviteHome(lena, omar.id); await inviteHome(lena, pia.id);
  const [{ id: toOmar }] = await invitedHome(omar.id), [{ id: toPia }] = await invitedHome(pia.id);
  expect((await lookAtInvitation(omar, toOmar)).why).toContain('You look after a home yourself');
  expect((await lookAtInvitation(pia, toPia)).why).toContain('You are in omar’s home');
  await expect(acceptInvitation(await at(omar), toOmar, {})).rejects.toMatchObject({ status: 409 });
  await expect(acceptInvitation(await at(pia), toPia, {})).rejects.toMatchObject({ status: 409 });
  // It stays open, so once that is sorted out they can still say yes.
  await db`delete from home_profiles where owner_id=${omar.id}`; await db`delete from users where id=${kid.id}`;
  await inviteHome(omar, pia.id);
  await acceptInvitation(await at(omar), toOmar, {});
  expect(await homeOf(omar.id)).toBe(lena.id);
  // Someone in a home asks nobody into one of their own any more.
  expect((await invitedHome(pia.id)).map(({ home }) => home)).toEqual(['lena']);
  await expect(inviteHome(omar, pia.id)).rejects.toMatchObject({ status: 409 });
  // A second step would be walked around from a home's picker.
  await inviteHome(lena, ravi.id);
  const [{ id: toRavi }] = await invitedHome(ravi.id);
  await db`insert into account_security(user_id,app_secret) values(${ravi.id},'fixture')`;
  expect((await lookAtInvitation(ravi, toRavi)).why).toContain('asks for a second step');
  await expect(acceptInvitation(await at(ravi), toRavi, {})).rejects.toMatchObject({ status: 409 });
  // Whoever owns the server can't be in one at all, which is said when asking.
  await friends(lena.id, admin.id);
  await expect(inviteHome(lena, admin.id)).rejects.toMatchObject({ message: 'This friend can’t be in someone else’s home.' });
  // Without homes the door is shut, to asking and to saying yes.
  await updateMemberFeatures(admin, lena.id, { permissions: { homeProfiles: false } });
  await expect(acceptInvitation(await at(pia), toPia, {})).rejects.toMatchObject({ status: 409, message: 'This home is closed at the moment.' });
});

test.skipIf(!enabled)('two yeses at once put someone in one home, and a home that is given away takes its invitations with it', async () => {
  const una = await owner('una'), vito = await owner('vito'), wim = await made('wim'), xena = await made('xena');
  await friends(una.id, wim.id); await friends(vito.id, wim.id); await friends(una.id, xena.id);
  await inviteHome(una, wim.id); await inviteHome(vito, wim.id);
  const asker = await at(wim), both = await invitedHome(wim.id);
  const answers = await Promise.allSettled(both.map(({ id }) => acceptInvitation(asker, id, {})));
  expect(answers.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(await getSql()`select 1 from home_profiles where member_id=${wim.id}`).toHaveLength(1);
  await getSql()`delete from home_profiles where member_id=${wim.id}`;
  await mayHome(wim.id);
  const [{ id }] = await getSql()`insert into home_profiles(owner_id,member_id) values(${una.id},${wim.id}) returning id`;
  await inviteHome(una, xena.id);
  await offerHandover(await at(una), id); await acceptHandover(await at(wim), id);
  expect(await invitedHome(xena.id)).toHaveLength(0);
  expect(await notes(xena.id)).toHaveLength(0);
});

test.skipIf(!enabled)('only someone’s own sign-in asks or answers', async () => {
  const yara = await owner('yara'), zed = await made('zed'), read = async () => ({ friend: zed.id });
  await friends(yara.id, zed.id);
  type Home = NonNullable<Parameters<typeof handleInvitation>[1]>;
  const own = { sessionId: crypto.randomUUID(), ownerId: yara.id, profileId: null, ownerVerified: true, choosing: false } as unknown as Home;
  for (const home of [undefined, { ...own, choosing: true }, { ...own, profileId: crypto.randomUUID() }, { ...own, ownerVerified: false }])
    await expect(handleInvitation(yara, home as Home, 'POST', [], read)).rejects.toMatchObject({ status: 403 });
  expect(await handleInvitation(yara, own, 'POST', [], read)).toMatchObject({ asked: [{ name: 'zed' }], invited: [] });
});
