import { invalidateFeatureSubject } from '#lib/server/config.js';
import * as v from 'valibot';
import type { RequestEvent } from '@sveltejs/kit';
import { digitsSchema, emailSchema, recoverySchema, type SecondStep, type SignInMethod } from '#lib/auth/sign-in.js';
import { avatarRequestLimit, streamAvatar } from '#lib/core/profile/avatar-storage.server.js';
import { profileArtwork } from '#lib/auth/home-profile.js';
import { INTERFACE_COOKIE } from '#lib/interface.js';
import { usernameSchema } from '#lib/auth/registration.js';
import { getConfig } from '../config';
import { getSql } from '../db';
import { getFeatureConfig } from '../features';
import { mailReady, postMail, sendMail } from '../mail/index.server';
import { confirmLetter, signInLetter } from '../mail/letters';
import { readJsonBody } from '../security/request-body';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { answer, answerLink, ask, askAgain, byCode, type Challenge } from './challenges.server';
import { SESSION_COOKIE, setSessionCookie } from './cookies';
import { DEVICE_COOKIE, visitorOf } from './visitor.server';
import { beginHomePicker, opensHomePicker } from './home-profiles.server';
import { checkLoginRate, logout, newSession, publicUser, verifyPassword, type SessionResult, type SessionUser, type Visitor } from './index';
import { previewInvite, showsInviter } from './invites.server';
import { onboardingPending, registerAccount } from './onboarding';
import { askJoinPasskey, askPasskey, passkeyPlace, whoByPasskey } from './passkeys.server';
import { askScan, takeScan } from './scan.server';
import { facesOf, keptOf, secondStepsOf, token, useApp, useRecovery } from './security.server';

type From = Pick<RequestEvent, 'cookies' | 'request' | 'url' | 'getClientAddress' | 'locals'>;
/** Someone who may come in at all. Every way in asks this, right before it opens. */
async function requireWelcome(userId: string): Promise<SessionUser> {
  const [row] = await getSql()`select * from users where id = ${userId} and password_hash is not null and not disabled and coalesce(membership_expires_at > now(), true)`;
  if (!row) throw new AppError(403, 'This account can’t sign in.');
  return publicUser(row);
}

/** What the sign-in page shows: the ways that work here, and who was in this browser before. */
export async function signInPage({ cookies, url }: Pick<From, 'cookies' | 'url'>) {
  const device = cookies.get(DEVICE_COOKIE);
  const [mail, faces, { registrationMode }] = await Promise.all([mailReady(), facesOf(device ? { device, agent: null, address: null } : null), getConfig()]);
  return { mail, passkeys: passkeyPlace(url)?.host ?? null, faces, registrationMode };
}

/** Only a page of Coast's own, so nobody is sent anywhere else by a link. */
export function ownPath(next: string | null, url: URL) {
  try { const asked = new URL(next || '/for-you', url); return asked.origin === url.origin && !asked.pathname.startsWith('//') && !['/login', '/setup', '/register', '/invite', '/onboarding', '/home-profiles/claim'].includes(asked.pathname) ? asked.pathname + asked.search : '/for-you'; }
  catch { return '/for-you'; }
}
/** A picture for someone who is not all the way in yet. */
export const greets = (avatar: string | null | undefined) => profileArtwork(avatar)?.image;
/** Whoever makes their account in the new way in starts with the new interface, once they may use it. */
export async function startsFresh(userId: string) {
  await getSql()`update users set settings = settings || jsonb_build_object('features', coalesce(settings->'features', '{}'::jsonb) || '{"newInterface":true}'::jsonb) where id = ${userId}`;
  invalidateFeatureSubject(userId);
}
/** Someone is in. Says where they go, and whether that is a page of the new interface, which this browser is told right away so that its next page is the right one. */
export async function opened({ cookies, url }: Pick<From, 'cookies' | 'url'>, userId: string, next: string | null): Promise<{ to: string; choosing: boolean; fresh: boolean }> {
  const fresh = (await getFeatureConfig(userId)).features.newInterface, at = { path: '/', httpOnly: false, sameSite: 'lax' } as const;
  if (fresh) cookies.set(INTERFACE_COOKIE, 'next', { ...at, secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 400 });
  else cookies.delete(INTERFACE_COOKIE, { ...at, secure: false });
  return { to: ownPath(next, url), choosing: false, fresh };
}
export type Entered = { to: string; choosing: boolean; fresh: boolean } | { step: { token: string; ways: SecondStep[] } };
/** Opens Coast for someone who showed who they are, and says where they go from here. */
export async function enter({ cookies, url }: Pick<From, 'cookies' | 'url'>, session: SessionResult, next: string | null): Promise<{ to: string; choosing: boolean; fresh: boolean }> {
  // Whoever was in this browser is out now.
  await logout(cookies.get(SESSION_COOKIE));
  setSessionCookie(cookies, session.token, session.expiresAt, url);
  const to = ownPath(next, url), { id } = session.user;
  // Every page leads there until it is done.
  if (await onboardingPending(id)) return { to: '/onboarding', choosing: false, fresh: false };
  if ((await getFeatureConfig(id)).features.homeProfiles && await opensHomePicker(id)) {
    const choosing = await beginHomePicker(id, session.token, true).then(() => true).catch((cause) => { if (cause instanceof AppError && cause.status === 403) return false; throw cause; });
    if (choosing) return { to: `/home-profiles?next=${encodeURIComponent(to)}`, choosing, fresh: false };
  }
  return opened({ cookies, url }, id, to);
}
async function open(from: From, userId: string, visitor: Visitor, method: SignInMethod, next: string | null) {
  return enter(from, await newSession(await requireWelcome(userId), visitor, method), next);
}

export async function signInByPassword(from: From, raw: { username: unknown; password: unknown }, next: string | null): Promise<Entered> {
  const visitor = visitorOf(from), user = await verifyPassword(raw, from.getClientAddress(), visitor), ways = await secondStepsOf(user.id);
  if (!ways.length) return open(from, user.id, visitor, 'password', next);
  return { step: { token: (await ask('step', { userId: user.id })).token, ways } };
}
const stepSchema = v.variant('way', [
  v.strictObject({ token, way: v.literal('app'), code: digitsSchema }), v.strictObject({ token, way: v.literal('email'), code: digitsSchema }),
  v.strictObject({ token, way: v.literal('recovery'), code: recoverySchema }),
]);
export async function takeSecondStep(from: From, raw: unknown, next: string | null) {
  const input = v.parse(stepSchema, raw), visitor = visitorOf(from);
  checkLoginRate(`step:${from.getClientAddress()}`, 20);
  const right = async (open: Challenge, sql: Parameters<typeof useApp>[0]) => {
    // Counted for the account too, so that starting over and over does not give more guesses.
    checkLoginRate(`step-of:${open.userId}`);
    if (!(await secondStepsOf(open.userId!)).includes(input.way)) return false;
    return input.way === 'app' ? useApp(sql, open.userId!, input.code) : input.way === 'recovery' ? useRecovery(sql, open.userId!, input.code) : byCode(input.code)(open);
  };
  const userId = await answer('step', input.token, right, async (open) => open.userId!);
  return open(from, userId, visitor, 'password', next);
}
/** Sends the code for a second step. Whoever asks knows the password already, so they hear whether it went out. */
export async function sendSecondStep(raw: unknown) {
  const { token: asked } = v.parse(v.strictObject({ token }), raw), { userId, code } = await askAgain('step', asked);
  if (!(await secondStepsOf(userId!)).includes('email')) throw new AppError(409, 'This account has no codes by email.');
  checkLoginRate(`letter:${userId}`, 5);
  const kept = await keptOf(getSql(), userId!);
  await sendMail({ to: kept.email!, ...confirmLetter(kept.name, code, 'finish signing in') });
}

/** A code and a link to an address. The answer is the same whether there is an account or not, and just as quick. */
export async function sendSignIn(from: From, raw: unknown) {
  const { to } = v.parse(v.strictObject({ to: v.union([emailSchema, usernameSchema]) }), raw);
  if (!await mailReady()) throw new AppError(409, 'This server can’t send email.', 'mail_unavailable');
  checkLoginRate(`letters-from:${from.getClientAddress()}`); checkLoginRate(`letters-to:${to}`, 5);
  const [who] = await getSql()<{ id: string; name: string; email: string }[]>`select u.id, u.username as name, s.confirmed_email as email from users u join account_security s on s.user_id = u.id
    where (u.username = ${to} or s.confirmed_email = ${to}) and s.confirmed_email = lower(u.email) and s.email_sign_in and u.password_hash is not null and not u.disabled and coalesce(u.membership_expires_at > now(), true)`;
  const asked = await ask('email', { userId: who?.id ?? null, data: who ? { email: who.email } : { nobody: true }, code: true, link: true });
  if (who) postMail({ to: who.email, ...signInLetter(who.name, asked.code!, new URL(`/login#link=${asked.link}`, siteOrigin()!).href) });
  return { token: asked.token };
}
/** The address may have changed, or this way in been turned off, since the letter went out. */
async function stillTheirs({ userId, data }: Challenge, sql: Parameters<typeof keptOf>[0]): Promise<string> {
  const kept = await keptOf(sql, userId!);
  if (!kept.confirmed || !kept.byMail || kept.email?.toLowerCase() !== data.email) throw new AppError(410, 'This no longer works. Start again.', 'challenge_over');
  return userId!;
}
export async function takeEmailCode(from: From, raw: unknown, next: string | null) {
  const input = v.parse(v.strictObject({ token, code: digitsSchema }), raw), visitor = visitorOf(from);
  checkLoginRate(`email-code:${from.getClientAddress()}`, 20);
  return open(from, await answer('email', input.token, byCode(input.code), stillTheirs), visitor, 'email', next);
}
export async function takeEmailLink(from: From, raw: unknown, next: string | null) {
  const { link } = v.parse(v.strictObject({ link: token }), raw), visitor = visitorOf(from);
  checkLoginRate(`email-link:${from.getClientAddress()}`, 20);
  return open(from, await answerLink('email', link, stillTheirs), visitor, 'email', next);
}

const nextOf = (body: Record<string, unknown>) => { const { next, ...rest } = body; return { rest, next: typeof next === 'string' ? next.slice(0, 2048) : null }; };
/** Everything under /api/v1/sign-in. Nobody has to be signed in for it. */
export async function handleSignIn(event: From, path: string[]): Promise<Response> {
  const { request, url } = event, at = path.join('/'), client = event.getClientAddress();
  if (request.method === 'GET' && !at) return Response.json(await signInPage(event));
  if (request.method === 'GET' && path.length === 3 && path[0] === 'avatar') {
    const device = event.cookies.get(DEVICE_COOKIE), faces = device ? await facesOf({ device, agent: null, address: null }) : [];
    if (!faces.some(({ avatar }) => avatar === url.pathname) && !await showsInviter(path[1]!, path[2]!, url.searchParams)) throw new AppError(404, 'This picture isn’t here.');
    return streamAvatar(path[1]!, path[2]!, path[1]!);
  }
  const arrives = await (await import('./arrival.server')).handleArrival(event, path, async () => nextOf(await readJsonBody(request, at === 'welcome/picture' ? avatarRequestLimit : 256 * 1024)));
  if (arrives) return arrives;
  if (request.method !== 'POST') throw new AppError(404, 'Action not found.');
  const { rest, next } = nextOf(await readJsonBody(request, 256 * 1024));
  switch (at) {
    case 'password': return Response.json(await signInByPassword(event, v.parse(v.strictObject({ username: v.string(), password: v.string() }), rest), next));
    case 'step': return Response.json(await takeSecondStep(event, rest, next));
    case 'step/send': await sendSecondStep(rest); return Response.json({ sent: true });
    case 'email': return Response.json(await sendSignIn(event, rest));
    case 'email/code': return Response.json(await takeEmailCode(event, rest, next));
    case 'email/link': return Response.json(await takeEmailLink(event, rest, next));
    case 'passkey': checkLoginRate(`passkey:${client}`, 60); return Response.json(await askPasskey(url));
    case 'passkey/answer': { checkLoginRate(`passkey-answer:${client}`, 30); const visitor = visitorOf(event); return Response.json(await open(event, await whoByPasskey(url, rest), visitor, 'passkey', next)); }
    case 'scan': return Response.json(await askScan(event));
    case 'scan/wait': { const userId = await takeScan(rest); return Response.json(userId ? await open(event, userId, visitorOf(event), 'scan', next) : { waits: true }); }
    case 'invite': return Response.json(await previewInvite(rest.code, client));
    case 'join/passkey': {
      checkLoginRate(`register-passkey:${client}`);
      const { code, username, displayName } = v.parse(v.strictObject({ code: v.optional(v.string(), ''), username: usernameSchema, displayName: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(60)), '') }), rest);
      if (code || (await getConfig()).registrationMode === 'invite') await previewInvite(code, client);
      const [taken] = await getSql()`select 1 from users where username = ${username}`;
      if (taken) throw new AppError(409, 'That username is already in use.', 'username_taken');
      return Response.json(await askJoinPasskey(url, username, displayName || username));
    }
    case 'join': {
      const session = await registerAccount(rest, client, false, visitorOf(event), url);
      await startsFresh(session.user.id);
      return Response.json(await enter(event, session, null));
    }
    default: throw new AppError(404, 'Action not found.');
  }
}
