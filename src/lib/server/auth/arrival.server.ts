// What the new way in needs besides signing in itself: who is watching, setting up a new server, and an account that has only just been made.
import * as v from 'valibot';
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { authArtwork } from '#lib/auth/artwork.server.js';
import { primaryProfile } from '#lib/auth/home-profile.js';
import { registrationSchema } from '#lib/auth/registration.js';
import { setInstanceEnabled } from '#lib/application/provider-sources.server.js';
import { avatarRequestLimit, chosenAvatar, pruneAvatars, saveChosenAvatar } from '#lib/core/profile/avatar-storage.server.js';
import { configureInstance } from '#lib/providers/instances.server.js';
import { provisioningOffer, provisionOnboarding, reconnectAssignedJellyfin } from '#lib/providers/jellyfin/provisioning.server.js';
import { tmdbCredential } from '#lib/providers/tmdb/credentials.js';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { SESSION_COOKIE, setSessionCookie } from './cookies';
import { discordSaid } from './discord.server';
import { chooseHomeProfile, claimHomeProfile, homeProfilePicker, lookAtClaim } from './home-profiles.server';
import { checkLoginRate, createFirstAdmin, requireAdmin, requireUser, type SessionUser } from './index';
import { beginOnboardingImports, linkOnboarding, onboardingConnections, onboardingPending, onboardingServices, onboardingStatus, onboardingTraktServices, retryInitialImports, startOnboardingTrakt } from './onboarding';
import { enter, greets, opened, ownPath, signInPage } from './sign-in.server';
import { visitorOf } from './visitor.server';

type From = Pick<RequestEvent, 'cookies' | 'request' | 'url' | 'getClientAddress' | 'locals'>;
export type Arriving = Awaited<ReturnType<typeof arriving>>;

/** Everything the way in shows first. Whoever has nothing to do here goes on into Coast. */
export async function arriving(event: From, at: 'login' | 'setup' | 'invite' | 'register' | 'onboarding' | 'claim') {
  const { locals, url } = event, { user } = locals, choosing = locals.home?.choosing === true, next = ownPath(url.searchParams.get('next'), url);
  const admin = user?.role === 'admin';
  let way: 'in' | 'who' | 'invite' | 'register' | 'server' | 'titles' | 'waits' | 'made' | 'claim';
  if (at === 'setup') {
    if (locals.setup) way = 'server';
    else if (!user) redirect(303, '/login');
    else if (!locals.needsTmdb) redirect(303, '/for-you');
    else way = admin ? 'titles' : 'waits';
  } else if (at === 'onboarding') {
    if (!await onboardingPending(requireUser(user).id)) redirect(303, '/for-you');
    way = 'made';
  // The link says who it is for, whoever is signed in here.
  } else if (at === 'claim') way = 'claim';
  else if (choosing && user) {
    if (at !== 'login') redirect(303, '/login');
    way = 'who';
  // Someone else may come in where someone still is: who was in is out once the other one is in, and not before.
  } else if (user && !(url.searchParams.has('as') && at === 'login')) redirect(303, next);
  else way = at === 'invite' ? 'invite' : at === 'register' ? 'register' : 'in';
  const [page, arts, who] = await Promise.all([signInPage(event), authArtwork('w1280'), way === 'who' ? whoIsThere(event) : null]);
  return { ...page, said: discordSaid(url.searchParams.get('discord')), way, arts, who, next, as: url.searchParams.get('as')?.slice(0, 254) ?? null, letters: !!siteOrigin(), me: user && !choosing && way !== 'claim' ? { username: user.username, name: user.settings.profile?.displayName || user.username, face: greets(user.settings.profile?.avatar) } : null };
}

// Who is watching.

export type WhoIsThere = Awaited<ReturnType<typeof whoIsThere>>;
export type Watcher = { id: string; name: string; face?: string; lock?: boolean; /** Only the account itself opens it, so whoever it is signs in. */ account?: string };
/** Everyone in the home of this browser, and who of them is in now. It says nothing about what they watch or may see. */
export async function whoIsThere({ locals: { user, home } }: Pick<From, 'locals'>) {
  if (!user || !home) throw new AppError(401, 'Sign in to choose a profile.');
  const [people, arts, [mine]] = await Promise.all([homeProfilePicker(home.ownerId, false, home), authArtwork('w1280'), getSql()<{ fresh: boolean; username: string }[]>`
    select s.home_picker and s.home_fresh as fresh, u.username from sessions s join users u on u.id = s.user_id where s.id = ${home.sessionId}`]);
  const now = home.profileId ?? primaryProfile;
  return {
    me: now, choosing: home.choosing, arts,
    people: people.filter(({ unavailable }) => !unavailable).map((one): Watcher => {
      const owner = one.id === primaryProfile, known = owner && !!mine?.fresh;
      return { id: one.id, name: one.name, face: one.artwork?.image, lock: (one.locked && !known) || undefined, account: owner && one.passwordRequired && !known ? mine?.username : undefined };
    }),
  };
}
const chosen = v.strictObject({ id: v.string(), pin: v.optional(v.string()) });
async function goInAs(event: From, raw: unknown, next: string | null) {
  const { cookies, url, locals: { home } } = event, { id, pin } = v.parse(chosen, raw), token = cookies.get(SESSION_COOKIE);
  if (!home || !token) throw new AppError(401, 'Sign in to choose a profile.');
  const session = await chooseHomeProfile(home, token, id, pin ?? null, undefined, visitorOf(event));
  setSessionCookie(cookies, session.token, session.expiresAt, url);
  const [member] = await getSql()<{ id: string }[]>`select coalesce((select member_id from home_profiles where id = home_profile_id), user_id) as id from sessions where id = ${home.sessionId}`;
  return opened(event, member!.id, next);
}

// A new server.

/** `read` is what they filled in. Nothing of it is read for a browser that asks too often. */
export async function makeOwner(event: From, read: () => Promise<unknown>) {
  const { cookies, url, getClientAddress } = event;
  if (!event.locals.setup) throw new AppError(409, 'Coast is already configured.');
  checkLoginRate(`setup:${getClientAddress()}`);
  const { email, ...account } = v.parse(v.looseObject({ email: v.optional(v.string()) }), await read());
  const session = await createFirstAdmin({ ...v.parse(registrationSchema, account), email: email || undefined }, visitorOf(event));
  setSessionCookie(cookies, session.token, session.expiresAt, url);
  return session;
}
export async function useTmdb(event: From, raw: unknown) {
  const admin = requireAdmin(event.locals.user);
  if (!event.locals.needsTmdb) throw new AppError(409, 'TMDB is already configured.');
  checkLoginRate(`setup-tmdb:${admin.id}`);
  const credential = tmdbCredential(raw);
  if (!credential.apiKey && !credential.accessToken) throw new AppError(400, 'Enter your TMDB API key or read access token.');
  const [existing] = await getSql()`select id,name,enabled from provider_instances where provider='tmdb' order by enabled desc,id limit 1`;
  const saved = await configureInstance(admin.id, { provider: 'tmdb', name: existing?.name ?? 'TMDB', id: existing?.id, ...credential }, event.request.signal);
  if (existing && !existing.enabled) await setInstanceEnabled(admin.id, saved.id, true);
}

// An account that has only just been made.

async function pending({ user }: App.Locals): Promise<SessionUser> {
  const who = requireUser(user);
  if (!await onboardingPending(who.id)) throw new AppError(409, 'Your account is already set up.', 'welcomed');
  return who;
}
/** What still has to be connected, what can be, and how far bringing it in is. */
export async function welcome(user: SessionUser) {
  const [status, offer, services, trakt, has] = await Promise.all([onboardingStatus(user.id), provisioningOffer(user.id), onboardingServices(user.id), user.access?.libraryOnly ? [] : onboardingTraktServices(), onboardingConnections(user.id)]);
  const { requiredProvider: needs, linked, traktLinked, reconnect, complete, phase } = status;
  const enough = !reconnect && (needs === 'none' || needs !== 'trakt' && linked || needs !== 'jellyfin' && traktLinked);
  return {
    // An account Coast makes starts empty, so nothing of theirs comes along.
    brings: !!has.jellyfinId && !has.jellyfinMade || !!has.traktId,
    complete, phase, needs, enough, reconnect, face: greets(user.settings.profile?.avatar),
    // The invite says who makes the Jellyfin account: Coast, or whoever joins may choose.
    jellyfin: { linked, name: has.jellyfinName || undefined, services, makes: offer && !linked ? { choice: has.inviteAccount === 'choice', state: offer.state } : null, assigned: !!offer?.managedReconnect },
    trakt: { linked: traktLinked, name: has.traktName, services: trakt },
    imports: status.imports.map(({ kind, label, state, stage, processed, total, error }) => ({ kind, label, state, stage, processed, total, error })),
  };
}
export type Welcome = Awaited<ReturnType<typeof welcome>>;
/** The picture of an account that cannot open its settings yet. */
async function wear(user: SessionUser, raw: unknown) {
  const { face } = v.parse(v.strictObject({ face: v.pipe(v.string(), v.maxLength(avatarRequestLimit)) }), raw), picked = chosenAvatar(face);
  let before: string | null = null;
  const avatar = await getSql().begin(async (sql) => {
    const [row] = await sql<{ avatar: string | null }[]>`select settings#>>'{profile,avatar}' as avatar from users where id = ${user.id} for update`;
    before = row?.avatar ?? null;
    const avatar = await saveChosenAvatar(user.id, picked, before);
    await sql`update users set settings = settings || jsonb_build_object('profile', coalesce(settings->'profile', '{}'::jsonb) || ${{ avatar }}::jsonb) where id = ${user.id}`;
    return avatar;
  });
  if (before !== avatar) await pruneAvatars(user.id, before).catch(() => {});
  return { face: greets(avatar) ?? null };
}

/** What is under `/api/v1/sign-in/` for someone who is on their way in. Says nothing about an address that is not one of these. */
export async function handleArrival(event: From, path: string[], body: () => Promise<{ rest: Record<string, unknown>; next: string | null }>): Promise<Response | undefined> {
  const { method } = event.request, { locals, url } = event, at = `${method} ${path.join('/')}`;
  switch (at) {
    case 'GET who': return Response.json(await whoIsThere(event));
    case 'POST who': { const { rest, next } = await body(); return Response.json(await goInAs(event, rest, next)); }
    case 'POST setup/account': { const { user } = await makeOwner(event, async () => (await body()).rest); await opened(event, user.id, null); return Response.json({ username: user.username, face: greets(user.settings.profile?.avatar) }); }
    case 'POST setup/tmdb': { await useTmdb(event, (await body()).rest.key); return Response.json({ arts: await authArtwork('w1280') }); }
    case 'POST setup/open': { const user = requireAdmin(locals.user); return Response.json(await opened(event, user.id, null)); }
    case 'GET welcome': return Response.json(await welcome(requireUser(locals.user)));
    case 'POST welcome/picture': return Response.json(await wear(locals.user && await onboardingPending(locals.user.id) ? locals.user : await pending(locals), (await body()).rest));
    case 'POST welcome/jellyfin': { const user = await pending(locals); await linkOnboarding(user.id, (await body()).rest); return Response.json(await welcome(user)); }
    case 'POST welcome/make': { const user = await pending(locals); await provisionOnboarding(user.id); return Response.json(await welcome(user)); }
    case 'POST welcome/again': { const user = await pending(locals), { kind } = (await body()).rest; if (kind === 'assigned') await reconnectAssignedJellyfin(user.id); else await retryInitialImports(user.id, String(kind ?? '')); return Response.json(await welcome(user)); }
    case 'POST welcome/trakt': {
      const user = await pending(locals);
      if (user.access?.libraryOnly) throw new AppError(403, 'Unavailable to library-only accounts.');
      return Response.json(await startOnboardingTrakt(user.id, (await body()).rest, { origin: url.origin, sessionId: locals.home?.sessionId ?? '' }));
    }
    case 'POST claim/look': checkLoginRate(`claim:${event.getClientAddress()}`, 60); return Response.json(await lookAtClaim((await body()).rest.code));
    // A profile in a home becomes an account. They are in with it right away.
    case 'POST claim': {
      checkLoginRate(`claim:${event.getClientAddress()}`, 60);
      const session = await claimHomeProfile((await body()).rest, visitorOf(event));
      return Response.json({ went: await enter(event, session, null) });
    }
    case 'POST welcome/open': {
      const user = requireUser(locals.user);
      if (await onboardingPending(user.id)) { const { complete } = await beginOnboardingImports(user.id); if (!complete) return Response.json(await welcome(user)); }
      return Response.json(await opened(event, user.id, null));
    }
  }
}
