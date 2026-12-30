import { pruneAvatars } from '#lib/core/profile/avatar-storage.server.js';
import { canViewAnalytics } from '#lib/analytics/access.js';
import { logDiagnostic, classifyFailure } from '#lib/server/diagnostics/index.js';
import { hasWithdrawnFeatures, type Feature, type FeatureValues, type FeatureChoices, type FeaturePermissions } from '#lib/features.js';
import { invalidateFeatureSubject } from '#lib/server/config.js';
import { queueFeatureTransition } from '#lib/application/feature-transition.server.js';
import { featureChoicesSchema, getFeatureConfig, userFeatureGrant } from '#lib/server/features.js';
import type { CoastAccess } from '#lib/auth/invites.js';
import type { SQL } from 'bun';
import { firstPicture } from '#lib/auth/home-profile.js';
import { usernameSchema, passwordSchema } from '#lib/auth/registration.js';
import { collectionPreferencesSchema } from '#lib/collection/preferences.js';
import { seasonalPreferencesSchema } from '#lib/seasonal/schema.js';
import { socialNotificationSettingsSchema, socialSettingsSchema } from '#lib/social/model.js';
import * as v from 'valibot';
import { noticeSettingsSchema } from '#lib/notifications/calm.js';
import { emailChoicesSchema, emailsSince } from '#lib/emails/model.js';
import { and, eq } from 'drizzle-orm';
import { getDb, getSql } from '../db';
import { users, providerConnections, providerInstances, type UserSettings } from '../db/schema';
import { getConfig } from '../config';
import { levelOf, mayChange, mayMakeAdmin, reaches, type AdminArea, type AdminAreas, type AdminLevel } from '#lib/auth/admin-areas.js';
import { AppError } from '../security/errors';
import { forgetGates } from './gate.server.js';
import { cardPlacesSchema } from '../../card-places';
import { greyAreas } from '../../media/grey-areas';
import { describeDevice, type SignInMethod } from '#lib/auth/sign-in.js';

export interface SessionUser {
  id: string;
  username: string;
  email: string | null;
  role: 'admin' | 'user';
  settings: UserSettings;
  access?: CoastAccess;
  /** The one admin who gets everywhere and whom nobody else changes. */
  owner?: boolean;
  /** For an admin who is not the owner, on a request: what the owner lets admins get to. */
  areas?: AdminAreas;
  /** An admin whose profile was opened with a PIN. `role` says member until they confirm who they are, so nothing takes them for an admin. */
  adminLocked?: true;
}
export interface SessionResult {
  user: SessionUser;
  token: string;
  expiresAt: Date;
}
/** The browser a request comes from: its own random name out of a cookie, what it calls itself, and its address. */
export interface Visitor {
  device: string;
  agent: string | null;
  address: string | null;
}
export interface AuthenticatedSession {
  sessionId?: string;
  /** From before Coast kept which browser a sign-in is in. */
  unnamed?: true;
  linkedHomes?: boolean;
  user: SessionUser;
  token?: string;
  expiresAt: Date;
  home?: { sessionId: string; ownerId: string; profileId: string | null; choosing: boolean; ownerVerified: boolean; name?:string };
}

export const accountSchema = v.object({
  username: usernameSchema,
  password: passwordSchema,
  displayName: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(60))),
  email: v.optional(v.union([v.pipe(v.string(), v.email(), v.maxLength(254)), v.literal('')])),
});
const createAccountSchema = v.object({
  ...accountSchema.entries,
  role: v.optional(v.picklist(['admin', 'user']), 'user'),
});
const loginSchema = v.object({
  // A username, or the address someone showed to be theirs.
  username: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.maxLength(254)),
  password: v.pipe(v.string(), v.maxLength(128)),
});
const attemptWindows = new Map<string, { count: number; start: number }>();
let dummyPasswordHash: Promise<string> | undefined;
export const hashPassword = (password: string) => Bun.password.hash(password, { algorithm: 'argon2id', memoryCost: 19456, timeCost: 2 });

export function checkLoginRate(key: string, most = 10) {
  const now = Date.now();
  const previous = attemptWindows.get(key);
  if (!previous || now - previous.start > 15 * 60_000) {
    if (attemptWindows.size >= 10_000)
      for (const [entry, window] of attemptWindows)
        if (now - window.start > 15 * 60_000) attemptWindows.delete(entry);
    if (attemptWindows.size >= 10_000) throw new AppError(429, 'Please wait before trying again.');
    attemptWindows.set(key, { count: 1, start: now });
    return;
  }
  previous.count++;
  if (previous.count > most)
    throw new AppError(429, 'Too many sign-in attempts. Please wait 15 minutes.');
}

export async function hashToken(token: string): Promise<string> {
  return Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  ).toString('hex');
}
export function randomToken() {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
}
export function publicUser(
  row: Pick<typeof users.$inferSelect, 'id' | 'username' | 'email' | 'role' | 'settings'> & {access_defaults?: CoastAccess; owner?: boolean}
): SessionUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email ?? null,
    role: row.role,
    settings: row.settings || {},
    access: row.access_defaults,
    ...(row.owner && { owner: true }),
  };
}
export function requireUser(actor: SessionUser | null | undefined): SessionUser {
  if (!actor)
    throw new AppError(401, 'Your session has expired. Sign in to continue.', 'session_expired');
  return actor;
}
/** An admin, and with an area one who gets far enough into it. Work Coast does by itself carries no areas and is not held back. */
export function requireAdmin(actor: SessionUser | null | undefined, area?: AdminArea, level: AdminLevel = 'change'): SessionUser {
  const user = requireUser(actor);
  if (user.adminLocked) throw new AppError(403, 'Confirm it’s you to open Backstage.', 'admin_locked');
  if (user.role !== 'admin') throw new AppError(403, 'Coast Administrator access is required.', 'coast_admin_required');
  if (area && !user.owner && user.areas && !reaches(user.areas[area], level))
    throw new AppError(403, level === 'view' ? 'The owner has closed this part of Coast for admins.' : 'Only the owner changes this part of Coast.', 'coast_owner_required');
  return user;
}

/** An admin who gets far enough into an area. The owner gets everywhere; what the others get to is the owner's to say. */
export async function requireArea(actor: SessionUser | null | undefined, area: AdminArea, level: AdminLevel = 'change'): Promise<SessionUser> {
  const admin = requireAdmin(actor);
  if (admin.owner) return admin;
  const { adminAreas } = await getConfig();
  if (!reaches(levelOf(admin, adminAreas, area), level))
    throw new AppError(403, level === 'view' ? 'The owner has closed this part of Coast for admins.' : 'Only the owner changes this part of Coast.', 'coast_owner_required');
  return admin;
}
/** Someone who may change that account. Only the owner changes an admin, and nobody changes the owner here. */
export async function requireChangeOf(actor: SessionUser | null | undefined, whom: { role: string; owner?: boolean }): Promise<SessionUser> {
  const admin = await requireArea(actor, 'people');
  if (whom.owner) throw new AppError(409, 'This is the server’s owner. Hand the server over first.', 'coast_owner_required');
  if (!mayChange(admin, (await getConfig()).adminAreas, whom)) throw new AppError(403, 'Only the owner changes an admin.', 'coast_owner_required');
  return admin;
}
async function requireMakesAdmins(admin: SessionUser) {
  const config = await getConfig();
  if (!mayMakeAdmin(admin, config.adminAreas, config.adminsMakeAdmins)) throw new AppError(403, 'Only the owner makes an admin.', 'coast_owner_required');
}

export async function setupState() {
  const [row] = await getSql()<{ needs_account: boolean; needs_tmdb: boolean }[]>`
    select not exists (select 1 from users) as needs_account,
      not exists (select 1 from provider_instances where provider='tmdb' and enabled and credentials is not null) as needs_tmdb`;
  return { needsAccount: row.needs_account, needsTmdb: row.needs_tmdb };
}

/**
 * Signs someone in. With a visitor it also remembers the browser, and marks a sign-in from one this account was never in
 * before. The first browser of an account is not strange, and neither is one that only ever had sign-ins from before.
 */
export async function newSession(user: SessionUser, visitor?: Visitor, method: SignInMethod = 'password'): Promise<SessionResult & { sessionId: string; strange: boolean }> {
  const { sessionLifetimeDays } = await getConfig();
  const token = randomToken(), tokenHash = await hashToken(token), deviceHash = visitor && await hashToken(visitor.device);
  const expiresAt = new Date(Date.now() + sessionLifetimeDays * 86_400_000);
  const made = await getSql().begin(async (sql) => {
    const device = visitor && await keepDevice(sql, user.id, visitor, deviceHash!);
    // Who they are was shown on another device. In this one nobody did yet, so it can't change how they get in, and Backstage asks first.
    const shown = method !== 'scan';
    const strange = !!device?.fresh && !device.first && method !== 'invite';
    const [row] = await sql<{ id: string }[]>`INSERT INTO sessions (user_id, token_hash, expires_at, last_seen_at, device_id, method, address, strange_at, proved_at, proved_by, admin_locked)
      VALUES (${user.id}, ${tokenHash}, ${expiresAt}, NOW(), ${device?.id ?? null}, ${visitor ? method : null}, ${visitor?.address ?? null}, ${strange ? new Date() : null}, ${shown ? new Date() : null}, ${shown ? user.id : null}, ${!shown}) RETURNING id`;
    return { sessionId: row.id, strange };
  });
  if (made.strange) await (await import('./security.server')).tellOfSignIn(user, made.sessionId, visitor!);
  return { user, token, expiresAt, ...made };
}
/** The browser as one of the account's own, new or known. */
async function keepDevice(sql: SQL, userId: string, visitor: Visitor, tokenHash: string) {
  // Two sign-ins of one account at once must not both think that theirs is the first browser.
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${'sign-in:' + userId}, 0))`;
  const [known] = await sql`SELECT 1 FROM user_devices WHERE user_id = ${userId} LIMIT 1`;
  const { name, kind } = describeDevice(visitor.agent);
  const [row] = await sql<{ id: string; fresh: boolean }[]>`INSERT INTO user_devices (user_id, token_hash, name, kind, address)
    VALUES (${userId}, ${tokenHash}, ${name}, ${kind}, ${visitor.address})
    ON CONFLICT (user_id, token_hash) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind, address = EXCLUDED.address, last_seen_at = NOW()
    RETURNING id, (xmax = 0) AS fresh`;
  return { ...row, first: !known };
}
/** Gives a sign-in from before Coast kept browsers the one it is in. Nobody is told: it was let in long ago. */
export async function nameSession(session: AuthenticatedSession, visitor: Visitor) {
  if (!session.sessionId) return;
  const tokenHash = await hashToken(visitor.device), userId = session.home?.ownerId ?? session.user.id;
  await getSql().begin(async (sql) => {
    const [bare] = await sql`SELECT 1 FROM sessions WHERE id = ${session.sessionId!} AND user_id = ${userId} AND device_id IS NULL FOR UPDATE`;
    if (!bare) return;
    const device = await keepDevice(sql, userId, visitor, tokenHash);
    await sql`UPDATE sessions SET device_id = ${device.id}, address = ${visitor.address} WHERE id = ${session.sessionId!}`;
  });
}

export async function createFirstAdmin(input: unknown, visitor?: Visitor): Promise<SessionResult> {
  const account = v.parse(accountSchema, input);
  const passwordHash = await hashPassword(account.password);
  const user = await getSql().begin(async (sql) => {
    await sql`SELECT pg_advisory_xact_lock(73001601)`;
    const [count] = await sql`SELECT EXISTS (SELECT 1 FROM users) AS exists`;
    if (count.exists) throw new AppError(409, 'Coast has already been set up.');
    const [row] =
      await sql`INSERT INTO users (username, password_hash, email, role, owner, settings) VALUES (${account.username}, ${passwordHash}, ${account.email || null}, 'admin', true, ${{profile:{displayName:account.displayName??account.username,avatar:firstPicture()}}}::jsonb) RETURNING *`;
    return publicUser(row);
  });
  return newSession(user, visitor);
}

/** A password alone. Where a second step is on it is not enough, and this says so. */
export async function login(input: unknown, clientKey = 'local', visitor?: Visitor): Promise<SessionResult> {
  const user = await verifyPassword(input, clientKey, visitor);
  await requireNoSecondStep(user.id);
  return newSession(user, visitor);
}
/** For the places that take a password and have no room for a second step: they must not be a way around it. */
export async function requireNoSecondStep(userId: string) {
  if ((await (await import('./security.server')).secondStepsOf(userId)).length)
    throw new AppError(403, 'This account asks for a second step.', 'second_step_required');
}

export async function verifyPassword(input: unknown, clientKey: string, visitor?: Visitor): Promise<SessionUser> {
  checkLoginRate(`ip:${clientKey}`);
  const account = v.parse(loginSchema, input);
  checkLoginRate(`account:${account.username}`);
  const [row] = await getSql()`SELECT u.*, s.password_known_at FROM users u LEFT JOIN account_security s ON s.user_id = u.id
    WHERE (u.username = ${account.username} OR s.confirmed_email = ${account.username} AND lower(u.email) = s.confirmed_email)
      AND u.disabled = FALSE AND coalesce(u.membership_expires_at>now(),true)`;
  // Warm the same cached dummy for either branch, then spend one verification cost.
  const dummy = await (dummyPasswordHash ??= hashPassword('coast-nonexistent-account-dummy'));
  const hash = row?.password_hash || dummy;
  const valid = await Bun.password.verify(account.password, hash);
  if (!row || !row.password_hash || !valid)
    throw new AppError(401, 'The username or password is incorrect.');
  // Someone else has this password, so until it is changed it only opens the browsers that were theirs before.
  if (row.password_known_at) {
    const [trusted] = visitor ? await getSql()`SELECT 1 FROM user_devices WHERE user_id = ${row.id} AND token_hash = ${await hashToken(visitor.device)}` : [];
    if (!trusted) throw new AppError(403, 'This password has to be changed first, on a device you were signed in on before.', 'password_known');
  }
  return publicUser(row);
}

type SessionSnapshot = Pick<SessionUser, 'username' | 'email' | 'role' | 'settings'> & {
  id: string;
  owner: boolean;
  user_id: string;
  access_defaults: CoastAccess;
  token_hash: string;
  expires_at: Date;
  last_seen_at: Date;
  device_id: string | null;
  home_picker: boolean;
  home_profile_id: string | null;
  home_owner_verified: boolean;
  admin_locked: boolean;
  home_enabled: boolean | null;
  linked_homes: boolean;
  active_member_id: string | null;
  member_username: string;
  member_email: string | null;
  member_role: SessionUser['role'];
  member_settings: UserSettings;
  member_access: CoastAccess;
};

/** Whom a home may open at all. An admin only with a PIN and an account of their own, and never the server's owner. */
export const opensFromHome = (sql: SQL, member: string) => sql`(${sql(member)}.role='user' OR NOT ${sql(member)}.owner AND ${sql(member)}.password_hash IS NOT NULL
  AND EXISTS(SELECT 1 FROM profile_pins k WHERE k.user_id=${sql(member)}.id))`;

async function readSessionSnapshot(sql: SQL, by: string | { id: string }) {
  const [session] = await sql<SessionSnapshot[]>`SELECT s.id, s.user_id, s.token_hash, s.expires_at,
    s.last_seen_at, s.device_id, s.home_picker, s.home_profile_id, s.home_owner_verified, s.admin_locked,
    u.username, u.email, u.role, u.owner, u.settings, u.access_defaults,
    case when s.home_picker or s.home_profile_id is not null then
      coast_feature_enabled(u.id,'homeProfiles') and u.settings#>>'{features,homeProfiles}'='true'
        and u.access_defaults->>'libraryOnly' is distinct from 'true' end as home_enabled,
    CASE WHEN u.password_hash IS NOT NULL THEN EXISTS(SELECT 1 FROM home_profiles l WHERE l.member_id=u.id) ELSE false END AS linked_homes,
    member.id as active_member_id, member.username as member_username, member.email as member_email, member.role as member_role,
    member.settings as member_settings, member.access_defaults as member_access
    FROM sessions s JOIN users u ON u.id = s.user_id AND NOT u.disabled AND coalesce(u.membership_expires_at>now(),true)
    LEFT JOIN home_profiles p ON p.id=s.home_profile_id AND p.owner_id=u.id
    LEFT JOIN users member ON member.id=p.member_id AND ${opensFromHome(sql,'member')} AND NOT member.disabled
      AND coalesce(member.membership_expires_at>now(),true)
      AND (member.password_hash IS NOT NULL OR NOT p.admin_suspended AND coast_managed_schedule_open(p.policy))
    WHERE s.expires_at > NOW() AND ${typeof by === 'string' ? sql`(s.token_hash = ${by}
      OR (s.previous_token_hash = ${by} AND s.previous_valid_until > NOW()))` : sql`s.id = ${by.id}`}`;
  return session;
}
/** Who a sign-in is open for right now, for what Coast sends there by itself. Nobody while they still choose who watches. */
export async function whoIsIn(sessionId: string): Promise<SessionUser | null> {
  const identity = sessionIdentity(await readSessionSnapshot(getSql(), { id: sessionId }));
  return identity && !identity.home?.choosing ? identity.user : null;
}

function sessionIdentity(session: SessionSnapshot | undefined): AuthenticatedSession | null {
  if (!session || new Date(session.expires_at).getTime() <= Date.now()) return null;
  const expiresAt = new Date(session.expires_at);
  const owner = publicUser({ ...session, id: session.user_id });
  const unnamed = session.device_id ? {} : { unnamed: true as const };
  // A PIN opens Coast and not the server. Until they show who they are, an admin is a member for everything that asks.
  const held = (user: SessionUser): SessionUser => user.role === 'admin' && (session.admin_locked || session.home_picker)
    ? { ...user, role: 'user', owner: undefined, adminLocked: true } : user;
  if (!session.home_picker && !session.home_profile_id)
    return { user: held(owner), sessionId: session.id, expiresAt, linkedHomes: session.linked_homes, ...unnamed };
  if (!session.home_enabled || session.home_profile_id && !session.active_member_id)
    return null;
  const user = held(session.active_member_id ? publicUser({
    id: session.active_member_id, username: session.member_username, email: session.member_email,
    role: session.member_role, owner: false, settings: session.member_settings, access_defaults: session.member_access,
  }) : owner);
  return { user, sessionId: session.id, expiresAt, ...unnamed, home: {
    sessionId: session.id, ownerId: session.user_id, profileId: session.home_profile_id,
    choosing: session.home_picker, ownerVerified: session.home_owner_verified,
  } };
}

/** `renews`: whether this counts as using Coast, which keeps someone signed in for longer. */
export async function authenticateSession(
  token: string | undefined, renews = true
): Promise<AuthenticatedSession | null> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const tokenHash = await hashToken(token);
  // Ordinary requests read a fresh authentication snapshot without locking the session.
  const current = await readSessionSnapshot(getSql(), tokenHash);
  const identity = sessionIdentity(current);
  if (!identity || !renews || current.home_picker || current.token_hash !== tokenHash ||
    Date.now() - new Date(current.last_seen_at).getTime() <= 60 * 60_000) return identity;
  const { sessionLifetimeDays } = await getConfig();
  const nextToken = randomToken(), nextHash = await hashToken(nextToken);
  return getSql().begin(async (sql) => {
    // Recheck the token and account after obtaining the same lock used by profile switches.
    const [locked] = await sql`SELECT id FROM sessions WHERE id = ${current.id} FOR UPDATE`;
    if (!locked) return null;
    const session = await readSessionSnapshot(sql, tokenHash);
    const renewed = sessionIdentity(session);
    if (!renewed || session.id !== current.id || session.home_picker !== current.home_picker ||
      session.home_profile_id !== current.home_profile_id || renewed.user.id !== identity.user.id) return null;
    if (
      session.token_hash === tokenHash &&
      Date.now() - new Date(session.last_seen_at).getTime() > 60 * 60_000
    ) {
      const expiresAt = new Date(Date.now() + sessionLifetimeDays * 86_400_000);
      await sql`UPDATE sessions SET previous_token_hash = token_hash, previous_valid_until = NOW() + INTERVAL '30 seconds',
        token_hash = ${nextHash}, expires_at = ${expiresAt}, last_seen_at = NOW() WHERE id = ${session.id}`;
      if (session.device_id) await sql`UPDATE user_devices SET last_seen_at = NOW() WHERE id = ${session.device_id}`;
      return { ...renewed, token: nextToken, expiresAt };
    }
    return renewed;
  });
}

export async function logout(token: string | undefined) {
  if (!token) return;
  const hashed = await hashToken(token);
  await getSql()`DELETE FROM sessions WHERE token_hash = ${hashed} OR previous_token_hash = ${hashed}`;
  forgetGates();
}

export async function createUser(actor: SessionUser | null, input: unknown): Promise<SessionUser> {
  const admin = await requireArea(actor, 'people');
  const account = v.parse(createAccountSchema, input);
  if (account.role === 'admin') await requireMakesAdmins(admin);
  const passwordHash = await hashPassword(account.password);
  try {
    const [row] =
      await getSql()`INSERT INTO users (username, password_hash, email, role, settings) VALUES (${account.username}, ${passwordHash}, ${account.email || null}, ${account.role}, ${{profile:{avatar:firstPicture()}}}::jsonb) RETURNING *`;
    return publicUser(row);
  } catch (error) {
    if ((error as { errno?: string }).errno === '23505')
      throw new AppError(409, 'That username is already in use.');
    throw error;
  }
}

/** A password someone chose just now: they have one, and nobody else knows it. */
export async function notePassword(sql: SQL, userId: string) {
  await sql`INSERT INTO account_security (user_id, has_password, password_changed_at) VALUES (${userId}, true, NOW())
    ON CONFLICT (user_id) DO UPDATE SET has_password = true, password_changed_at = NOW(), password_known_at = NULL`;
}

export async function updatePassword(
  actor: SessionUser | null,
  currentPassword: string,
  nextPassword: unknown
): Promise<void> {
  const user = requireUser(actor);
  checkLoginRate(`password-change:${user.id}`);
  const next = v.parse(passwordSchema, nextPassword);
  const [row] = await getSql()`SELECT password_hash FROM users WHERE id = ${user.id}`;
  if (!row?.password_hash || !(await Bun.password.verify(currentPassword, row.password_hash)))
    throw new AppError(403, 'The current password is incorrect.');
  const hash = await hashPassword(next);
  await getSql().begin(async (sql) => {
    await sql`UPDATE users SET password_hash = ${hash} WHERE id = ${user.id}`;
    await notePassword(sql, user.id);
    await sql`DELETE FROM sessions WHERE user_id=${user.id}
      OR home_profile_id IN (SELECT id FROM home_profiles WHERE member_id=${user.id})`;
    await sql`UPDATE api_tokens SET revoked_at=now() WHERE user_id=${user.id} AND revoked_at IS NULL`;
  });
}

export async function listUsers(actor: SessionUser | null, before:string|null = null, memberId?: string) {
  requireAdmin(actor, 'people', 'view');
  const parsed=v.safeParse(v.pipe(v.string(),v.uuid()),before);
  const cursor=parsed.success ? parsed.output : null;
  const rows=await getSql()<{
    id:string;username:string;email:string|null;role:SessionUser['role'];settings:UserSettings;
    disabled:boolean;expired:boolean;hasLocalPassword:boolean;libraryOnly:boolean;createdAt:Date;
  }[]>`select u.id,u.username,u.email,u.role,
    jsonb_strip_nulls(jsonb_build_object(
      'profile',jsonb_build_object('displayName',u.settings#>'{profile,displayName}','avatar',u.settings#>'{profile,avatar}'),
      'features',u.settings->'features','featurePermissions',u.settings->'featurePermissions',
      'allowPlaybackSharing',u.settings->'allowPlaybackSharing',
      'personalBitrateMbps',u.settings->'personalBitrateMbps','sharedBitrateMbps',u.settings->'sharedBitrateMbps'
    )) as settings,
    u.disabled,coalesce(u.membership_expires_at<=now(),false) as expired,
    coalesce((u.access_defaults->>'libraryOnly')::boolean,false) as "libraryOnly",
    (u.password_hash is not null) as "hasLocalPassword",u.created_at as "createdAt"
    from users u where not exists(select 1 from home_profiles p where p.member_id=u.id and u.password_hash is null)
      and (${memberId ?? null}::uuid is null or u.id=${memberId ?? null}::uuid)
      and (${cursor}::uuid is null or (u.created_at,u.id)<(select created_at,id from users where id=${cursor}))
    order by u.created_at desc,u.id desc limit 31`;
  return {items:rows.slice(0,30),next:rows.length>30 ? rows[29].id : null};
}

export async function deleteUser(actor: SessionUser | null, userId: string): Promise<void> {
  const admin = requireAdmin(actor);
  if (admin.id === userId)
    throw new AppError(400, 'You cannot delete your current administrator account.');
  const previousAvatar=await getSql().begin(async (sql) => {
    await sql`SELECT pg_advisory_xact_lock(73001602)`;
    const [target] = await sql<{id:string;role:string;owner:boolean;disabled:boolean;avatar:string|null}[]>`SELECT id, role, owner, disabled, settings#>>'{profile,avatar}' AS avatar FROM users WHERE id = ${userId} FOR UPDATE`;
    if (!target) throw new AppError(404, 'Account not found.');
    await requireChangeOf(admin, target);
    if (target.role === 'admin' && !target.disabled) {
      const [count] =
        await sql`SELECT count(*)::int AS total FROM users WHERE role = 'admin' AND disabled = FALSE`;
      if (count.total <= 1) throw new AppError(409, 'Keep at least one administrator account.');
    }
    // Provider account deletion is deliberately a separate, explicit adapter operation.
    await sql`insert into account_audit(event,actor_id,subject_id) values('account.deleted',${admin.id},${userId})`;
    await sql`DELETE FROM users WHERE id = ${userId}`;
    return target.avatar as string|null;
  });
  await pruneAvatars(userId,previousAvatar).catch(cause=>{void logDiagnostic('warn','application.failed',{operation:'settings',failure:classifyFailure(cause)});});
}

export async function updateUser(actor: SessionUser | null, userId: string, input: unknown) {
  const admin = requireAdmin(actor);
  const patch = v.parse(
    v.partial(
      v.object({
        email: accountSchema.entries.email,
        role: v.picklist(['admin', 'user']),
        disabled: v.boolean(),
        allowPlaybackSharing: v.boolean(),
        // Null takes the limit away again, which leaves it to the server.
        personalBitrateMbps: v.nullable(v.pipe(v.number(),v.minValue(1),v.maxValue(1000))),
        sharedBitrateMbps: v.nullable(v.pipe(v.number(),v.minValue(1),v.maxValue(1000))),
        password: passwordSchema,
      })
    ),
    input
  );
  if (
    admin.id === userId &&
    (patch.disabled || patch.role === 'user' || patch.password !== undefined)
  )
    throw new AppError(
      400,
      'Use your account settings to change your password. Another administrator must change your role or disable your account.'
    );
  const hash =
    patch.password === undefined
      ? null
      : await hashPassword(patch.password);
  // What was theirs alone ends before they are an admin. Left as it was written, it would stay for good after they are a member again.
  if (patch.role === 'admin') await (await import('./people.server')).liftExceptions(admin, userId);
  const saved = await getSql().begin(async (transaction) => {
    if (patch.role) await transaction`select pg_advisory_xact_lock_shared(hashtextextended('coast:configuration',0))`;
    await transaction`SELECT pg_advisory_xact_lock(73001602)`;
    const [target] = await transaction`SELECT * FROM users WHERE id = ${userId} FOR UPDATE`;
    if (!target) throw new AppError(404, 'Account not found.');
    // Your own email is yours to change; everything else about an account follows who may change whom.
    if (admin.id !== userId) await requireChangeOf(admin, target);
    else if (target.owner && (patch.role === 'user' || patch.disabled)) throw new AppError(409, 'This is the server’s owner. Hand the server over first.', 'coast_owner_required');
    else if (!target.owner && [patch.allowPlaybackSharing, patch.personalBitrateMbps, patch.sharedBitrateMbps].some((limit) => limit !== undefined))
      throw new AppError(403, 'Only the owner changes an admin.', 'coast_owner_required');
    // Letters about who gets in go there, so it does not move without the questions Security asks.
    if (admin.id === userId && patch.email !== undefined && (patch.email || null) !== target.email) {
      const [kept] = await transaction`SELECT 1 FROM account_security WHERE user_id = ${userId} AND confirmed_email = lower(${target.email ?? ''})`;
      if (kept) throw new AppError(409, 'Change your address under Security.', 'email_confirmed');
    }
    if (patch.role === 'admin' && target.role !== 'admin') await requireMakesAdmins(admin);
    const role = patch.role ?? target.role;
    const before = role !== target.role ? await getFeatureConfig(userId, transaction) : undefined;
    const disabled = patch.disabled ?? target.disabled;
    if (target.role === 'admin' && !target.disabled && (role !== 'admin' || disabled)) {
      const [count] =
        await transaction`SELECT count(*)::int AS total FROM users WHERE role = 'admin' AND disabled = FALSE AND id <> ${userId}`;
      if (!count.total) throw new AppError(409, 'Keep at least one active administrator account.');
    }
    const [row] =
      await transaction`UPDATE users SET email = ${patch.email === undefined ? target.email : patch.email || null}, role = ${role}, disabled = ${disabled}, settings = ${{...target.settings,...(patch.allowPlaybackSharing===undefined?{}:{allowPlaybackSharing:patch.allowPlaybackSharing,
        featurePermissions:{...target.settings.featurePermissions,sharing:patch.allowPlaybackSharing}}),...(patch.personalBitrateMbps===undefined?{}:{personalBitrateMbps:patch.personalBitrateMbps??undefined}),...(patch.sharedBitrateMbps===undefined?{}:{sharedBitrateMbps:patch.sharedBitrateMbps??undefined})}}::jsonb, password_hash = ${hash ?? target.password_hash} WHERE id = ${userId} RETURNING *`;
    if (role === 'admin' && target.membership_expires_at)
      throw new AppError(409,'Clear membership expiry before granting administrator access.');
    // The shared admin policy applies by role. Keep the underlying account grants for a later demotion.
    if (role === 'admin' && target.role !== 'admin') {
      await transaction`UPDATE users SET group_id = NULL WHERE id = ${userId}`;
      await transaction`DELETE FROM access_exceptions WHERE user_id = ${userId}`;
      await askForPin(transaction, userId);
    }
    if(disabled && !target.disabled){
      await transaction`UPDATE registration_invites SET revoked_at=NOW()
        WHERE created_by=${userId} AND member_issued AND revoked_at IS NULL AND claim_count<max_uses`;
      await transaction`UPDATE playback_sessions SET state='stopped',cleanup_pending=true
        WHERE user_id=${userId} AND state IN ('active','paused','prepared') AND expires_at>now()`;
    }
    await transaction`insert into account_audit(event,actor_id,subject_id) values(${disabled!==target.disabled ? disabled ? 'account.suspended' : 'account.restored' : 'account.updated'},${admin.id},${userId})`;
    if (hash) await notePassword(transaction, userId);
    if (role !== target.role || disabled !== target.disabled || hash) {
      await transaction`DELETE FROM sessions WHERE user_id=${userId}
        OR home_profile_id IN (SELECT id FROM home_profiles WHERE member_id=${userId})`;
      await transaction`UPDATE api_tokens SET revoked_at=now() WHERE user_id=${userId} AND revoked_at IS NULL`;
    }
    if (before) await applyFeatureWithdrawal(transaction, admin.id, userId, before.features);
    return { ...publicUser(row), disabled: row.disabled, hasLocalPassword: !!row.password_hash };
  });
  invalidateFeatureSubject(userId);
  return saved;
}

/** Someone in a home who becomes an admin can't be opened there without a PIN, so they are told to set one. */
async function askForPin(sql: SQL, userId: string) {
  const [home] = await sql<{ id: string }[]>`SELECT p.id FROM home_profiles p WHERE p.member_id=${userId} AND NOT EXISTS(SELECT 1 FROM profile_pins k WHERE k.user_id=p.member_id)`;
  if (home) await (await import('../notifications')).notify({ userId, kind: 'home-invitation', level: 'persistent', sourceKey: `home-pin:${userId}`, title: 'Set a PIN for your home',
    body: 'You are an admin now, and the home you’re in can only open an admin with a PIN.', data: { destination: '/settings/account?view=profile' } }, sql as ReturnType<typeof getSql>);
}

const isTimeZone = (zone: string) => { try { return !!new Intl.DateTimeFormat('en', { timeZone: zone }); } catch { return false; } };
const userSettingsPatchSchema = v.partial(v.object({
  syncConflictWinner: v.union([
    v.literal('manual'),
    v.literal('coast'),
    v.pipe(v.string(), v.uuid()),
  ]),
  clearPlaysOnUnwatch: v.boolean(),
  skipSingleProfilePicker: v.boolean(),
  features: featureChoicesSchema,
  social: socialSettingsSchema,
  socialNotifications: socialNotificationSettingsSchema,
  collection: collectionPreferencesSchema,
  cards: cardPlacesSchema,
  // The new interface: the strip of friends beside a closed sidebar, who stands first among them, and where the player's controls stand.
  miniSidebar: v.boolean(),
  pinnedFriends: v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(60), v.check((ids) => new Set(ids).size === ids.length, 'A friend is pinned once.')),
  playerPillSide: v.picklist(['middle', 'right', 'left']),
  timeZone: v.pipe(v.string(), v.maxLength(64), v.check(isTimeZone, 'Send a time zone by its name, such as Europe/London.')),
  action: v.picklist(['watch','listen','play','read']),
  shareDemand: v.boolean(),
  listenThreshold: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  fullWidth: v.boolean(),
  liquidGlass: v.boolean(),
  seasonalEffects: seasonalPreferencesSchema,
  originalTitles: v.boolean(),
  monochromeMissing: v.boolean(),
  monochromeExcept: v.pipe(v.array(v.picklist(greyAreas)), v.maxLength(greyAreas.length), v.check((areas) => new Set(areas).size === areas.length, 'An area is named once.')),
  sanitizeOddReadingPages: v.boolean(),
  region: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/)),
  theme: v.optional(v.picklist(['dark', 'light', 'system'])),
  notificationLevel: v.nullable(v.picklist(['normal', 'persistent'])),
  notificationsSilenced: v.boolean(),
  // How much they hear of each kind of thing, and from whom less.
  notices: noticeSettingsSchema,
  emails: emailChoicesSchema,
  subtitleLanguages: v.array(v.string()),
  subtitlesAlways: v.boolean(),
  subtitlePrompt: v.boolean(),
  preferOriginalAudio: v.boolean(),
  autoplayNext: v.boolean(),
  autoplayCountdownSeconds: v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(120)),
}));

export async function updateUserSettings(actor: SessionUser | null, input: unknown) {
  const user = requireUser(actor);
  const settings = v.parse(userSettingsPatchSchema, input);
  if (
    settings.syncConflictWinner !== undefined &&
    !['manual', 'coast'].includes(settings.syncConflictWinner) &&
    settings.syncConflictWinner !== user.settings.syncConflictWinner
  ) {
    const [connection] = await getDb()
      .select({ id: providerConnections.id })
      .from(providerConnections)
      .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
      .where(
        and(
          eq(providerConnections.id, settings.syncConflictWinner),
          eq(providerConnections.userId, user.id),
          eq(providerConnections.status, 'connected'),
          eq(providerInstances.enabled, true)
        )
      );
    if (!connection) throw new AppError(400, 'Choose one of your connected accounts.');
  }
  // Both the administrator and member write the same preference under the same lock.
  await getSql().begin(async tx => {
    await tx`select pg_advisory_xact_lock_shared(hashtextextended('coast:configuration',0))`;
    const [current] = await tx<{role:SessionUser['role'];owner:boolean;settings:UserSettings;access:CoastAccess}[]>`select role,owner,settings,access_defaults as access from users where id=${user.id} for update`;
    if (!current) throw new AppError(404, 'Account not found.');
    const before = settings.features ? await getFeatureConfig(user.id, tx) : undefined;
    const config = before ? await getConfig(tx) : undefined;
    if (config && Object.keys(settings.features ?? {}).some(key =>
      !(key==='requests' && before?.homeRequestsGranted) && !userFeatureGrant(config, current, key as Feature)))
      throw new AppError(403, 'One of these features is unavailable to your account.', 'feature_disabled');
    const { social, socialNotifications, notices, emails, ...preferences } = settings;
    const mails = emails && { ...current.settings.emails, ...emails };
    const patch = {
      ...preferences,
      ...(notices ? { notices: { ...current.settings.notices, ...notices, ...(notices.how ? { how: { ...current.settings.notices?.how, ...notices.how } } : {}) } } : {}),
      ...(mails ? { emails: mails, emailsSince: emailsSince(current.settings.emails, current.settings.emailsSince, mails) } : {}),
      ...(settings.features ? { features: { ...current.settings.features, ...settings.features } } : {}),
      ...(social || socialNotifications ? { social: {
        ...current.settings.social,
        ...social,
        notifications: { ...current.settings.social?.notifications, ...social?.notifications, ...socialNotifications },
      } } : {}),
    };
    await tx`update users set settings=settings||${patch}::jsonb where id=${user.id}`;
    if (before) await applyFeatureWithdrawal(tx, user.id, user.id, before.features, patch.features);
  });
  invalidateFeatureSubject(user.id);
  return settings;
}

/** Account, role and shared admin changes use the same effective permissions
 * and cutoff. Nothing is queued for someone who lost no active feature. */
export async function applyFeatureWithdrawal(tx: ReturnType<typeof getSql>, actorId: string, userId: string,
  before: FeatureValues, choices?: FeatureChoices) {
  const next = await getFeatureConfig(userId, tx);
  if (before.homeProfiles && !next.features.homeProfiles) await closeWithdrawnHome(tx, userId);
  if (hasWithdrawnFeatures(before, next.features))
    await queueFeatureTransition(tx, actorId, next, userId, choices, next.features);
}

/** Ends what is open in someone's home: the devices it is shared on, and whatever its managed profiles play. */
export async function closeWithdrawnHome(tx: ReturnType<typeof getSql>,ownerId:string) {
  await tx`DELETE FROM sessions WHERE user_id=${ownerId} AND (home_picker OR home_profile_id IS NOT NULL)`;
  const stopped = await tx`UPDATE playback_sessions s SET state='stopped',updated_at=now()
    FROM home_profiles p JOIN users u ON u.id=p.member_id AND u.password_hash IS NULL
    WHERE s.user_id=u.id AND p.owner_id=${ownerId} AND s.state<>'stopped' AND s.expires_at>now()
    RETURNING s.*`;
  for (const session of stopped) await tx`INSERT INTO outbox_actions(user_id,connection_id,account_generation,kind,payload)
    VALUES (${session.user_id},${session.connection_id},${session.account_generation},'jellyfin.scrobble',
      ${{sessionId:session.id,event:'stop',positionSeconds:session.position_seconds,paused:true,_jobPurpose:'playback'}}::jsonb)`;
}

/** A permission can also be taken away again with null, which leaves the answer to the server. */
const featureGrantsSchema = v.partial(v.strictObject(Object.fromEntries(Object.keys(featureChoicesSchema.entries).map(key => [key, v.nullable(v.boolean())])) as Record<Feature, v.NullableSchema<v.BooleanSchema<undefined>, undefined>>));
const memberFeaturesSchema = v.strictObject({
  permissions: v.optional(featureGrantsSchema, {}),
  preferences: v.optional(featureChoicesSchema, {}),
});

export async function updateMemberFeatures(actor: SessionUser | null, userId: string, input: unknown) {
  const admin = requireAdmin(actor);
  const { permissions, preferences } = v.parse(memberFeaturesSchema, input);
  const result = await getSql().begin(async tx => {
    await tx`select pg_advisory_xact_lock_shared(hashtextextended('coast:configuration',0))`;
    const [current] = await tx<{role:SessionUser['role'];owner:boolean;settings:UserSettings;access:CoastAccess}[]>`select role,owner,settings,access_defaults as access from users where id=${userId} for update`;
    if (!current) throw new AppError(404, 'Account not found.');
    if (admin.id !== userId) await requireChangeOf(admin, current);
    else if (!current.owner) throw new AppError(403, 'Only the owner changes an admin.', 'coast_owner_required');
    const before = await getFeatureConfig(userId, tx);
    if ((permissions.analyticsDashboard || preferences.analyticsDashboard) && !canViewAnalytics(current)) {
      throw new AppError(403, 'Only Coast administrators can use the analytics dashboard.', 'feature_disabled');
    }
    const config = await getConfig(tx);
    const featurePermissions = Object.fromEntries(Object.entries({ ...current.settings.featurePermissions, ...permissions }).filter(([, granted]) => granted !== null)) as FeaturePermissions;
    const features = { ...current.settings.features, ...preferences };
    for (const key of Object.keys(permissions) as Feature[]) {
      if (permissions[key] === true && features[key] === undefined && !userFeatureGrant(config, current, key)) features[key] = false;
    }
    await tx`update users set settings=settings||${{ featurePermissions, features }}::jsonb where id=${userId}`;
    await applyFeatureWithdrawal(tx, admin.id, userId, before.features, features);
    return { permissions: featurePermissions, preferences: features };
  });
  invalidateFeatureSubject(userId);
  return result;
}

const resettablePreferences = ['action','syncConflictWinner','clearPlaysOnUnwatch','collection','listenThreshold','fullWidth','liquidGlass',
  'seasonalEffects','originalTitles','monochromeMissing','sanitizeOddReadingPages','region','theme','notificationLevel','notificationsSilenced',
  'subtitleLanguages','subtitlesAlways','subtitlePrompt','preferOriginalAudio','autoplayNext','autoplayCountdownSeconds','skipSingleProfilePicker'] as const;

export async function resetUserSettings(actor: SessionUser | null) {
  const user = requireUser(actor);
  return getSql().begin(async tx => {
    const [current] = await tx<{settings:UserSettings}[]>`select settings from users where id=${user.id} for update`;
    if (!current) throw new AppError(404, 'Account not found.');
    const preferences = Object.fromEntries(resettablePreferences.filter(key => Object.hasOwn(current.settings, key))
      .map(key => [key, current.settings[key]]));
    await tx`update users set settings=settings-${tx.array([...resettablePreferences], 'TEXT')}::text[] where id=${user.id}`;
    invalidateFeatureSubject(user.id);
    return { preferences };
  });
}

export async function undoSettingsReset(actor: SessionUser | null, input: unknown) {
  const user = requireUser(actor);
  const previous = v.parse(v.pick(userSettingsPatchSchema, resettablePreferences), input);
  // Settings written since the reset take precedence over the undo.
  await getSql()`update users set settings=${previous}::jsonb||settings where id=${user.id}`;
  invalidateFeatureSubject(user.id);
}
