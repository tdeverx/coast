import * as v from 'valibot';
import type { SQL } from 'bun';
import { renderSVG } from 'uqr';
import { digitsSchema, emailSchema, recoveryLetters, type DeviceKind, type SecondStep, type SignInMethod } from '#lib/auth/sign-in.js';
import { passwordSchema } from '#lib/auth/registration.js';
import { getSql } from '../db';
import { mailReady, postMail, sendMail } from '../mail/index.server';
import { decryptCredential, encryptCredential, hashShortCode } from '../security/credentials';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { answer, answerLink, ask, byCode } from './challenges.server';
import { forgetGates } from './gate.server';
import { checkLoginRate, hashPassword, hashToken, notePassword, requireChangeOf, requireUser, verifyPassword, type AuthenticatedSession, type SessionUser, type Visitor } from './index';
import { recordAccountEvent } from './invites.server';
import { newSecret, setupAddress, stepOf } from './totp';

/** For how long nobody is asked again who they are. */
export const PROVED_MINUTES = 10;
const RECOVERY_CODES = 10, MOST_PASSKEYS = 20;
export const token = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{43}$/));
const uuid = v.pipe(v.string(), v.uuid());

/** Someone on a request, in the browser it comes from. */
export type Asker = { user: SessionUser; sessionId: string };
export function askerOf(session: { user: SessionUser | null; home?: AuthenticatedSession['home'] }): Asker {
  const user = requireUser(session.user);
  if (!session.home || session.home.choosing) throw new AppError(403, 'Open your profile first.');
  return { user, sessionId: session.home.sessionId };
}

export type Kept = {
  name: string; email: string | null; hash: boolean; hasPassword: boolean; changedAt: Date | null; knownAt: Date | null; confirmed: boolean;
  byMail: boolean; mailStep: boolean; alerts: boolean; app: string | null; appStep: number | null; passkeys: number; codes: number;
};
/** Everything that decides who gets in, as it stands. With `lock`, nobody else changes it until the transaction ends. */
export async function keptOf(db: SQL, userId: string, lock = false): Promise<Kept> {
  if (lock) {
    await db`insert into account_security(user_id) values(${userId}) on conflict do nothing`;
    await db`select 1 from account_security where user_id = ${userId} for update`;
  }
  const [row] = await db<Kept[]>`select u.username as name, u.email, u.password_hash is not null as hash, coalesce(s.has_password, true) as "hasPassword",
      s.password_changed_at as "changedAt", s.password_known_at as "knownAt", s.confirmed_email is not null and lower(u.email) = s.confirmed_email as confirmed,
      coalesce(s.email_sign_in, true) as "byMail", coalesce(s.email_step, false) as "mailStep", coalesce(s.email_alerts, true) as alerts,
      s.app_secret as app, s.app_step::float8 as "appStep",
      (select count(*)::int from passkeys where user_id = u.id) as passkeys,
      (select count(*)::int from recovery_codes where user_id = u.id and used_at is null) as codes
    from users u left join account_security s on s.user_id = u.id where u.id = ${userId}`;
  if (!row) throw new AppError(404, 'Account not found.');
  return { ...row, confirmed: row.confirmed === true };
}
const reaches = (kept: Kept, mail: boolean) => mail && kept.confirmed;
const waysOf = (kept: Kept, mail: boolean) => Number(kept.hasPassword) + Number(kept.byMail && reaches(kept, mail)) + Number(kept.passkeys > 0);
const twice = (kept: Kept, mail: boolean) => kept.hasPassword && (!!kept.app || kept.mailStep && reaches(kept, mail));

/** What a password alone is not enough for. Empty where no second step is on. */
export async function secondStepsOf(userId: string): Promise<SecondStep[]> {
  const [kept, mail] = await Promise.all([keptOf(getSql(), userId), mailReady()]);
  if (!twice(kept, mail)) return [];
  return [...kept.app ? ['app' as const] : [], ...kept.mailStep && reaches(kept, mail) ? ['email' as const] : [], ...kept.codes ? ['recovery' as const] : []];
}

export async function useApp(db: SQL, userId: string, code: string): Promise<boolean> {
  const kept = await keptOf(db, userId, true);
  if (!kept.app) return false;
  const step = stepOf(await decryptCredential(kept.app), code, kept.appStep);
  if (step === undefined) return false;
  await db`update account_security set app_step = ${step} where user_id = ${userId}`;
  return true;
}
const recoveryHash = (userId: string, code: string) => hashShortCode('recovery', `${userId}:${code}`);
export async function useRecovery(db: SQL, userId: string, code: string): Promise<boolean> {
  const [used] = await db`update recovery_codes set used_at = now() where user_id = ${userId} and code_hash = ${await recoveryHash(userId, code)} and used_at is null returning id`;
  return !!used;
}
async function newCodes(db: SQL, userId: string): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODES }, () => {
    let code = '';
    // Letters past the last whole round are thrown away, so none comes up more often.
    while (code.length < 10) for (const byte of crypto.getRandomValues(new Uint8Array(16))) if (byte < recoveryLetters.length * 8 && code.length < 10) code += recoveryLetters[byte % recoveryLetters.length];
    return code;
  });
  await db`delete from recovery_codes where user_id = ${userId}`;
  for (const code of codes) await db`insert into recovery_codes(user_id, code_hash) values(${userId}, ${await recoveryHash(userId, code)})`;
  return codes.map((code) => `${code.slice(0, 5)}-${code.slice(5)}`);
}

// Confirm it's you.

/** Whether they said who they are in this browser a moment ago. A home's browser can hold someone else's profile, so it counts for one person only. */
async function provedUntil(asker: Asker, db: SQL = getSql()): Promise<Date | null> {
  const [row] = await db<{ until: Date }[]>`select proved_at + ${PROVED_MINUTES} * interval '1 minute' as until from sessions
    where id = ${asker.sessionId} and proved_by = ${asker.user.id} and proved_at > now() - ${PROVED_MINUTES} * interval '1 minute'`;
  return row?.until ?? null;
}
export async function requireProof(asker: Asker, db: SQL = getSql()) {
  if (!await provedUntil(asker, db)) throw new AppError(403, 'Confirm it’s you first.', 'proof_required');
}
export async function markProved(asker: Asker, db: SQL = getSql()) {
  await db`update sessions set proved_at = now(), proved_by = ${asker.user.id} where id = ${asker.sessionId}`;
}
export async function proveByPassword(asker: Asker, password: string, visitor: Visitor) {
  const kept = await keptOf(getSql(), asker.user.id);
  if (!kept.hash || !kept.hasPassword) throw new AppError(409, 'This account has no password.');
  checkLoginRate(`prove:${asker.user.id}`);
  const user = await verifyPassword({ username: kept.name, password }, `prove:${asker.user.id}`, visitor).catch((cause) => {
    throw cause instanceof AppError && cause.status === 401 ? new AppError(403, 'That is not your password.', 'password_incorrect') : cause;
  });
  if (user.id !== asker.user.id) throw new AppError(403, 'That is not your password.', 'password_incorrect');
  await markProved(asker);
}
export async function askProofByMail(asker: Asker) {
  const kept = await requireOwn(asker);
  if (!reaches(kept, await mailReady())) throw new AppError(409, 'Coast can’t reach you by email.', 'mail_unavailable');
  checkLoginRate(`letter:${asker.user.id}`, 5);
  const { token, code } = await ask('prove', { userId: asker.user.id, data: { sessionId: asker.sessionId }, code: true });
  await sendMail({ to: kept.email!, subject: 'Confirm it’s you', lines: [`Someone wants to change how ${kept.name} gets into Coast. If that’s you, type this code there.`], code, after: 'It works for ten minutes. If it wasn’t you, don’t give it to anyone.' });
  return { token };
}
export async function proveByMail(asker: Asker, token: string, code: string) {
  await answer('prove', token, async (open) => open.userId === asker.user.id && open.data.sessionId === asker.sessionId && await byCode(code)(open), (_, db) => markProved(asker, db));
}
/** Profiles in a home without an account of their own never sign in, so there is nothing here for them. */
async function requireOwn(asker: Asker, db: SQL = getSql(), lock = false): Promise<Kept> {
  const kept = await keptOf(db, asker.user.id, lock);
  if (!kept.hash) throw new AppError(403, 'This profile has no account of its own.');
  return kept;
}
/** Changes something about who gets in: asks for proof, holds everyone else off, and keeps at least one way in. */
export async function change<T>(asker: Asker, run: (db: SQL, kept: Kept) => Promise<T>): Promise<T> {
  const mail = await mailReady();
  const done = await getSql().begin(async (db) => {
    const kept = await requireOwn(asker, db, true);
    await requireProof(asker, db);
    const said = await run(db, kept), now = await keptOf(db, asker.user.id);
    if (waysOf(now, mail) === 0 && waysOf(kept, mail) > 0) throw new AppError(409, 'That is your only way in.', 'last_way_in');
    // Without a second step there is nothing to recover from.
    if (!twice(now, mail)) await db`delete from recovery_codes where user_id = ${asker.user.id}`;
    return said;
  });
  forgetGates();
  return done;
}
/** Tells whoever reads the account's confirmed address. Only ever about something that is already done. */
function tell(kept: Kept, subject: string, line: string) {
  if (kept.confirmed && kept.email) postMail({ to: kept.email, subject, lines: [line], ...letterHome('If it wasn’t you, look at your devices') });
}
const letterHome = (text: string) => { const origin = siteOrigin(); return origin ? { link: { text, href: new URL('/settings/account', origin).href } } : {}; };

// The page itself.

export type Device = { id: string; live: boolean; name: string; kind: DeviceKind; seenAt: Date; address: string | null; since: Date; method: SignInMethod | null; until: Date | null; here: boolean; strange: boolean };
export async function security(asker: Asker, passkeysWork: boolean) {
  const db = getSql(), [kept, mail, proved] = await Promise.all([requireOwn(asker), mailReady(), provedUntil(asker)]);
  const [passkeys, devices] = await Promise.all([
    db<{ id: string; name: string; host: string; createdAt: Date; lastUsedAt: Date | null }[]>`select id, name, host, created_at as "createdAt", last_used_at as "lastUsedAt" from passkeys where user_id = ${asker.user.id} order by created_at, id`,
    listDevices(asker),
  ]);
  return {
    mail, passkeysWork, provedUntil: proved, email: kept.email, confirmed: kept.confirmed,
    password: { has: kept.hasPassword, changedAt: kept.changedAt, mustChange: !!kept.knownAt }, byMail: kept.byMail && reaches(kept, mail), passkeys,
    app: !!kept.app, mailStep: kept.mailStep && reaches(kept, mail), twice: twice(kept, mail), ways: waysOf(kept, mail), alerts: kept.alerts, codes: kept.codes, devices,
  };
}
/** Every sign-in by its own id, then the browsers whose time is over by theirs. Where it is one of a home, only whoever signed in there sees it. */
async function listDevices(asker: Asker): Promise<Device[]> {
  return getSql()<Device[]>`
    select s.id, true as live, coalesce(d.name, 'Unknown device') as name, coalesce(d.kind, 'unknown') as kind, s.last_seen_at as "seenAt",
      s.address, s.created_at as since, s.method, s.expires_at as until, s.id = ${asker.sessionId} as here, s.strange_at is not null as strange, 0 as "order"
    from sessions s left join user_devices d on d.id = s.device_id where s.user_id = ${asker.user.id} and s.expires_at > now()
    union all
    select d.id, false, d.name, d.kind, d.last_seen_at, d.address, d.created_at, null, null, false, false, 1 from user_devices d
      where d.user_id = ${asker.user.id} and not exists (select 1 from sessions s where s.device_id = d.id and s.expires_at > now())
    order by "order", here desc, strange desc, "seenAt" desc limit 100`;
}

// Email.

export async function changeEmail(asker: Asker, raw: unknown): Promise<{ token: string | null }> {
  const { email } = v.parse(v.strictObject({ email: v.union([v.literal(''), emailSchema]) }), raw);
  if (!email || !await mailReady()) {
    // Nothing can be sent there, so nobody can show that it is theirs. It is kept as a note, and never lets anyone in.
    await change(asker, async (db) => { await db`update users set email = ${email || null} where id = ${asker.user.id}`; });
    return { token: null };
  }
  const kept = await requireOwn(asker);
  await requireProof(asker);
  checkLoginRate(`letter:${asker.user.id}`, 5);
  const { token, code, link } = await ask('address', { userId: asker.user.id, data: { email }, code: true, link: true, minutes: 30 });
  await sendMail({ to: email, subject: 'Is this your address?', lines: [`${kept.name} on Coast wants to use this address. If that’s you, type this code there, or open the link where you are signed in.`], code,
    link: { text: 'Confirm this address', href: new URL(`/settings/account#confirm=${link}`, siteOrigin()!).href }, after: 'It works for half an hour. If it wasn’t you, leave it: nothing changes.' });
  return { token };
}
export async function confirmEmail(asker: Asker, raw: unknown) {
  const input = v.parse(v.union([v.strictObject({ token, code: digitsSchema }), v.strictObject({ link: token })]), raw);
  const before = await requireOwn(asker);
  const mine = async (userId: string | null, data: Record<string, unknown>, db: SQL) => {
    if (userId !== asker.user.id) throw new AppError(403, 'This is for another account. Sign in to that one first.');
    await takeAddress(db, userId, v.parse(emailSchema, data.email));
    return v.parse(emailSchema, data.email);
  };
  const email = 'link' in input ? await answerLink('address', input.link, ({ userId, data }, db) => mine(userId, data, db))
    : await answer('address', input.token, byCode(input.code), ({ userId, data }, db) => mine(userId, data, db));
  if (before.confirmed && before.email?.toLowerCase() !== email) tell(before, 'Your address on Coast changed', `${before.name} now uses another address, so letters no longer come here.`);
  forgetGates();
}
/** Makes an address the account's own. One address opens one account, so another account that shows the same one gets a no. */
export async function takeAddress(db: SQL, userId: string, email: string) {
  // An account whose address was changed since has no claim on the old one.
  await db`update account_security s set confirmed_email = null from users u where s.confirmed_email = ${email} and u.id = s.user_id and s.user_id <> ${userId} and lower(u.email) is distinct from ${email}`;
  const [taken] = await db`select 1 from account_security where confirmed_email = ${email} and user_id <> ${userId}`;
  if (taken) throw new AppError(409, 'Another account uses this address.', 'email_taken');
  await db`update users set email = ${email} where id = ${userId}`;
  await db`insert into account_security(user_id, confirmed_email) values(${userId}, ${email}) on conflict(user_id) do update set confirmed_email = excluded.confirmed_email`;
}

// Password and the second step.

/** A new password. It stays signed in here, and everywhere else and every app has to sign in again. */
export async function setPassword(asker: Asker, raw: unknown) {
  const { password } = v.parse(v.strictObject({ password: passwordSchema }), raw);
  await requireProof(asker);
  const hash = await hashPassword(password), before = await requireOwn(asker);
  await change(asker, async (db) => {
    await db`update users set password_hash = ${hash} where id = ${asker.user.id}`;
    await notePassword(db, asker.user.id);
    await db`delete from sessions where id <> ${asker.sessionId} and (user_id = ${asker.user.id} or home_profile_id in (select id from home_profiles where member_id = ${asker.user.id}))`;
    await db`update api_tokens set revoked_at = now() where user_id = ${asker.user.id} and revoked_at is null`;
    await db`delete from sign_in_challenges where user_id = ${asker.user.id}`;
    await recordAccountEvent(db, 'account.password', asker.user.id, asker.user.id);
  });
  tell(before, 'Your password on Coast changed', `${before.name} has a new password. Every other device has to sign in again.`);
}
export async function setSwitches(asker: Asker, raw: unknown): Promise<{ codes?: string[] }> {
  const input = v.parse(v.strictObject({ byMail: v.optional(v.boolean()), mailStep: v.optional(v.boolean()), alerts: v.optional(v.boolean()) }), raw);
  const mail = await mailReady();
  return change(asker, async (db, kept) => {
    if ((input.byMail || input.mailStep) && !reaches(kept, mail)) throw new AppError(409, 'Confirm your address first.', 'email_unconfirmed');
    if (input.mailStep && !kept.hasPassword) throw new AppError(409, 'Only a password needs a second step.');
    await db`update account_security set email_sign_in = ${input.byMail ?? kept.byMail}, email_step = ${input.mailStep ?? kept.mailStep}, email_alerts = ${input.alerts ?? kept.alerts} where user_id = ${asker.user.id}`;
    return stepped(db, asker, kept, mail);
  });
}
/** The first second step brings recovery codes along. They are shown once, and only here. */
async function stepped(db: SQL, asker: Asker, before: Kept, mail: boolean): Promise<{ codes?: string[] }> {
  return !twice(before, mail) && twice(await keptOf(db, asker.user.id), mail) ? { codes: await newCodes(db, asker.user.id) } : {};
}
export async function beginApp(asker: Asker) {
  const kept = await requireOwn(asker);
  await requireProof(asker);
  if (!kept.hasPassword) throw new AppError(409, 'Only a password needs a second step.');
  const secret = newSecret(), { token } = await ask('app', { userId: asker.user.id, data: { secret: await encryptCredential(secret) }, minutes: 20 });
  const address = setupAddress(secret, kept.name, siteOrigin()?.host ?? 'Coast');
  return { token, secret, address, picture: `data:image/svg+xml,${encodeURIComponent(renderSVG(address, { border: 2 }))}` };
}
/** Takes the app once it shows the right code, so nobody turns on one that doesn't work. */
export async function finishApp(asker: Asker, raw: unknown): Promise<{ codes?: string[] }> {
  const input = v.parse(v.strictObject({ token, code: digitsSchema }), raw), mail = await mailReady();
  let step: number | undefined, secret = '';
  return answer('app', input.token, async ({ userId, data }) => {
    if (userId !== asker.user.id) return false;
    secret = String(data.secret); step = stepOf(await decryptCredential(secret), input.code, null);
    return step !== undefined;
  }, async (_, db) => {
    const kept = await requireOwn(asker, db, true);
    await requireProof(asker, db);
    if (!kept.hasPassword) throw new AppError(409, 'Only a password needs a second step.');
    await db`update account_security set app_secret = ${secret}, app_step = ${step!} where user_id = ${asker.user.id}`;
    return stepped(db, asker, kept, mail);
  });
}
export const removeApp = (asker: Asker) => change(asker, async (db) => { await db`update account_security set app_secret = null, app_step = null where user_id = ${asker.user.id}`; });
export async function freshCodes(asker: Asker) {
  const mail = await mailReady();
  return change(asker, async (db, kept) => {
    if (!twice(kept, mail)) throw new AppError(409, 'Turn on a second step first.');
    return { codes: await newCodes(db, asker.user.id) };
  });
}

// Passkeys that are there. Making and using them is in passkeys.server.ts.

export async function renamePasskey(asker: Asker, id: string, raw: unknown) {
  const { name } = v.parse(v.strictObject({ name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(60)) }), raw);
  await requireOwn(asker);
  await getSql()`update passkeys set name = ${name} where id = ${v.parse(uuid, id)} and user_id = ${asker.user.id}`;
}
export const removePasskey = (asker: Asker, id: string) => change(asker, async (db) => { await db`delete from passkeys where id = ${v.parse(uuid, id)} and user_id = ${asker.user.id}`; });
export async function requireRoomForPasskey(kept: Kept) { if (kept.passkeys >= MOST_PASSKEYS) throw new AppError(409, 'That is as many passkeys as an account can have.'); }

// Devices.

/** Signs one browser out, or takes one whose time is over off the list. Your own you leave with Log out. */
export async function signOutDevice(asker: Asker, id: string) {
  await requireOwn(asker);
  const which = v.parse(uuid, id);
  if (which === asker.sessionId) throw new AppError(400, 'Use Log out for this device.');
  await getSql().begin(async (db) => {
    const [gone] = await db<{ sourceKey: string }[]>`delete from sessions where id = ${which} and user_id = ${asker.user.id} returning 'sign-in:' || id as "sourceKey"`;
    if (gone) await db`delete from notifications where user_id = ${asker.user.id} and source_key = ${gone.sourceKey}`;
    else await db`delete from user_devices d where d.id = ${which} and d.user_id = ${asker.user.id} and not exists (select 1 from sessions s where s.device_id = d.id and s.expires_at > now())`;
  });
  forgetGates();
}
export async function signOutOthers(asker: Asker) {
  await requireOwn(asker);
  await getSql()`delete from sessions where user_id = ${asker.user.id} and id <> ${asker.sessionId}`;
  forgetGates();
}

/** A sign-in from a browser this account was never in: a note in Coast, and a letter where that works. */
export async function tellOfSignIn(user: SessionUser, sessionId: string, visitor: Visitor) {
  const [{ name }] = await getSql()<{ name: string }[]>`select d.name from sessions s join user_devices d on d.id = s.device_id where s.id = ${sessionId}`;
  const from = visitor.address ? `${name}, from ${visitor.address}` : name;
  await (await import('../notifications')).notify({ userId: user.id, kind: 'sign-in', level: 'persistent', locked: true, title: 'New sign-in', body: from, sourceKey: `sign-in:${sessionId}`, data: { actorId: user.id, subjectId: sessionId, destination: '/settings/account' } });
  const kept = await keptOf(getSql(), user.id);
  if (kept.alerts && reaches(kept, await mailReady()))
    postMail({ to: kept.email!, subject: 'New sign-in to Coast', lines: [`${kept.name} was signed in on a device Coast hasn’t seen before: ${from}.`, 'If that was you, there’s nothing to do.'], ...letterHome('If it wasn’t you, look at your devices') });
}
/** Whether a strange sign-in was theirs. The strange one itself has no say in it, and neither does any other that nobody vouched for. */
export async function settleSignIn(asker: Asker, id: string, raw: unknown): Promise<{ changePassword: boolean }> {
  const { mine } = v.parse(v.strictObject({ mine: v.boolean() }), raw), which = v.parse(uuid, id);
  const settled = await getSql().begin(async (db) => {
    const kept = await requireOwn(asker, db, true);
    const [here] = await db<{ strange: boolean }[]>`select strange_at is not null as strange from sessions where id = ${asker.sessionId} and user_id = ${asker.user.id}`;
    if (!here || here.strange) throw new AppError(403, 'Answer this on a device you were signed in on before.', 'strange_device');
    const [row] = await db<{ method: SignInMethod | null; deviceId: string | null }[]>`select method, device_id as "deviceId" from sessions where id = ${which} and user_id = ${asker.user.id} and strange_at is not null for update`;
    await db`delete from notifications where user_id = ${asker.user.id} and source_key = ${'sign-in:' + which}`;
    if (!row) return { changePassword: !!kept.knownAt };
    if (mine) { await db`update sessions set strange_at = null where id = ${which}`; return { changePassword: !!kept.knownAt }; }
    // The browser goes too, so the password they know does not open it again.
    await db`delete from sessions where user_id = ${asker.user.id} and (id = ${which} or device_id = ${row.deviceId})`;
    await db`delete from user_devices where id = ${row.deviceId} and user_id = ${asker.user.id}`;
    const byPassword = row.method === 'password' && kept.hasPassword;
    if (byPassword) await db`update account_security set password_known_at = now() where user_id = ${asker.user.id}`;
    await recordAccountEvent(db, 'account.strange-sign-in', asker.user.id, asker.user.id);
    return { changePassword: byPassword || !!kept.knownAt };
  });
  forgetGates();
  return settled;
}

/** For someone who lost all of it: an admin who may change them turns the second step off, and says who they are some other way. */
export async function clearSecondStep(admin: SessionUser, userId: string) {
  if (admin.id === userId) throw new AppError(400, 'Change your own under Security.');
  await getSql().begin(async (db) => {
    const [whom] = await db<{ role: string; owner: boolean }[]>`select role, owner from users where id = ${userId} for update`;
    if (!whom) throw new AppError(404, 'Account not found.');
    await requireChangeOf(admin, whom);
    const kept = await keptOf(db, v.parse(uuid, userId), true);
    if (!kept.hash) throw new AppError(409, 'This profile has no account of its own.');
    await db`update account_security set app_secret = null, app_step = null, email_step = false where user_id = ${userId}`;
    await db`delete from recovery_codes where user_id = ${userId}`;
    await db`delete from sign_in_challenges where user_id = ${userId}`;
    await recordAccountEvent(db, 'account.second-step-cleared', admin.id, userId);
  });
  const kept = await keptOf(getSql(), userId);
  if (reaches(kept, await mailReady())) tell(kept, 'Your second step on Coast is off', `An admin turned off the second step of ${kept.name}. Turn it on again under Security.`);
}
/** Whose faces this browser shows before anyone is signed in: everyone who was in here before and still has a way in. */
export async function facesOf(visitor: Visitor | null) {
  if (!visitor) return [];
  return getSql()<{ username: string; name: string; avatar: string | null }[]>`
    select u.username, coalesce(nullif(u.settings->>'homeNickname', ''), nullif(u.settings#>>'{profile,displayName}', ''), u.username) as name,
      -- Pictures people uploaded are not for everyone, and nobody is signed in yet. This way asks for the browser instead.
      replace(u.settings#>>'{profile,avatar}', '/api/v1/profile/avatar/', '/api/v1/sign-in/avatar/') as avatar
    from user_devices d join users u on u.id = d.user_id where d.token_hash = ${await hashToken(visitor.device)} and u.password_hash is not null and not u.disabled
      and coalesce(u.membership_expires_at > now(), true) order by d.last_seen_at desc limit 8`;
}
