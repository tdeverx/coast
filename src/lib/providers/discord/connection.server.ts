// Someone's Discord account: linking it, what it may do, and letting it go. They sign in at Discord and come back, and only the
// browser that left can come back with it, so a link from someone else links and opens nothing.
import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { and, eq, inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { change, type Asker } from '#lib/server/auth/security.server.js';
import { ask } from '#lib/server/auth/challenges.server.js';
import { hashToken } from '#lib/server/auth/index.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import { discordStatuses, providerConnections, providerInstances, syncAccounts } from '#lib/server/db/schema.js';
import { decryptCredential, encryptCredential } from '#lib/server/security/credentials.js';
import { AppError } from '#lib/server/security/errors.js';
import { classifyFailure, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { connectionFor, saveConnection } from '../connections.server';
import { getInstance } from '../instances.server';
import { discordStart, discordSwitches } from './activity';
import { discordAppSchema, DiscordGone, DISCORD_URL, dropStatus, linkScopes, refreshTokens, revoke, signInScopes, tradeCode, whoAtDiscord, type DiscordApp, type DiscordTokens } from './api.server';
import { discordCallback } from './callback';

type Connection = typeof providerConnections.$inferSelect;
type Instance = typeof providerInstances.$inferSelect;
type Here = { cookies: Cookies; url: URL };
const COOKIE = 'coast_discord', minutes = 10;
const tokensSchema = v.object({ access: v.string(), refresh: v.string(), expires: v.number() });

export async function discordApp(instance: Pick<Instance, 'credentials'>): Promise<DiscordApp> {
  if (!instance.credentials) throw new AppError(409, 'The server is not set up for Discord yet.');
  return v.parse(discordAppSchema, JSON.parse(await decryptCredential(instance.credentials)));
}

// There and back.

const openSchema = v.object({ why: v.picklist(['link', 'in']), instanceId: v.string(), secret: v.string(), redirect: v.string(), sessionId: v.optional(v.string()), next: v.optional(v.nullable(v.string())) });
export type DiscordTrip = v.InferOutput<typeof openSchema> & { userId: string | null };
/** Where someone signs in at Discord. The browser keeps half of the key to coming back, and the address carries the other half. */
export async function leaveForDiscord({ cookies, url }: Here, instanceId: string, why: { link: Asker } | { next: string | null }) {
  const app = await discordApp(await getInstance(instanceId, 'discord')), verifier = randomBytes(32).toString('base64url'), redirect = url.origin + discordCallback, link = 'link' in why ? why.link : undefined;
  const asked = await ask('discord', { userId: link?.user.id ?? null, link: true, minutes, data: { why: link ? 'link' : 'in', instanceId, redirect, secret: await encryptCredential(verifier), sessionId: link?.sessionId, next: 'next' in why ? why.next : undefined } });
  cookies.set(COOKIE, asked.token, { path: discordCallback, httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: minutes * 60 });
  return { url: `${DISCORD_URL}/oauth2/authorize?${new URLSearchParams({ response_type: 'code', client_id: app.clientId, redirect_uri: redirect, state: asked.link!, scope: link ? linkScopes : signInScopes,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: link ? 'consent' : 'none' })}` };
}
/** What this browser left for. It counts once, and only where it left from. */
export async function backFromDiscord({ cookies, url }: Here): Promise<DiscordTrip | undefined> {
  const kept = cookies.get(COOKIE), state = url.searchParams.getAll('state');
  cookies.delete(COOKIE, { path: discordCallback, httpOnly: true, sameSite: 'lax', secure: false });
  if (!kept || state.length !== 1) return undefined;
  const [open] = await getSql()<{ userId: string | null; data: unknown }[]>`delete from sign_in_challenges where kind = 'discord' and link_hash = ${await hashToken(state[0]!)} and token_hash = ${await hashToken(kept)} and expires_at > now() returning user_id as "userId", data`;
  const read = v.safeParse(openSchema, open?.data);
  return read.success && url.origin + url.pathname === read.output.redirect ? { ...read.output, userId: open!.userId } : undefined;
}
/** The code Discord sent along, or nothing when someone said no there. */
export function codeOf({ searchParams }: URL): string | undefined {
  const code = searchParams.getAll('code');
  return code.length === 1 && !searchParams.has('error') && code[0]!.length <= 2048 ? code[0] || undefined : undefined;
}
/** Who it is. */
export async function meet(trip: DiscordTrip, code: string) {
  const app = await discordApp(await getInstance(trip.instanceId, 'discord')), { scope, ...tokens } = await tradeCode(app, code, await decryptCredential(trip.secret), trip.redirect);
  return { app, scope, tokens, who: await whoAtDiscord(tokens.access) };
}

export async function linkDiscord(userId: string, trip: DiscordTrip, code: string) {
  const { app, scope, tokens, who } = await meet(trip, code).catch((cause) => { throw cause instanceof DiscordGone ? new AppError(410, 'That took too long. Start linking again.') : cause; });
  // Someone can leave things out at Discord, and then there is nothing to link it for.
  if (!linkScopes.split(' ').every((one) => scope.split(' ').includes(one))) throw new AppError(400, 'Discord didn’t give Coast what it needs to show what you’re on. Start linking again.');
  try {
    return await saveConnection(userId, trip.instanceId, who.id, who.name, tokens, { ...discordStart }, false, async (tx, { id }) => {
      // Held by the lock every link waits for, so two that link the same one at once don't both.
      const taken = await tx.select({ id: providerConnections.id }).from(providerConnections).innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId))
        .where(and(eq(providerInstances.provider, 'discord'), eq(providerConnections.externalUserId, who.id), eq(providerConnections.status, 'connected'), sql`${providerConnections.userId}<>${userId}`)).limit(1);
      if (taken.length) throw new AppError(409, 'That Discord account is linked to someone else here.', 'discord_taken');
      await tx.delete(discordStatuses).where(eq(discordStatuses.connectionId, id));
    });
  } catch (cause) {
    // Taking the new key back would take the one of whoever has it linked along.
    if (!(cause instanceof AppError && cause.code === 'discord_taken')) await revoke(app, tokens.refresh).catch(() => {});
    throw cause;
  }
}

// What it may do.

const switchesSchema = v.partial(v.strictObject(v.entriesFromList(discordSwitches, v.boolean())));
export async function setDiscord(asker: Asker, connectionId: string, raw: unknown) {
  const next = v.parse(switchesSchema, raw), { connection } = await connectionFor(asker.user.id, connectionId, 'discord'), db = getSql();
  const save = async (sql: typeof db) => {
    const [saved] = await sql`update provider_connections set settings = settings || ${next}::jsonb, updated_at = now() where id = ${connectionId} and status = 'connected' and account_generation = ${connection.accountGeneration} returning id`;
    if (!saved) throw new AppError(409, 'Your Discord account changed. Look at it again.');
  };
  // One more way in, so it asks who they are first. Without it, whoever finds Coast open could leave a door behind.
  if (next.signsIn) await change(asker, save as Parameters<typeof change>[1]); else await save(db);
  return { ok: true };
}

/** A key that still works. `stale` is one Discord just turned down. Refreshing gives a new pair, so only one at a time does it. */
export async function accessOf(connectionId: string, app: DiscordApp, stale?: string): Promise<string> {
  const good = (tokens: DiscordTokens) => tokens.access !== stale && tokens.expires > Date.now() + 60_000, read = async (sealed: string | null | undefined) => {
    if (!sealed) throw new DiscordGone('unlinked');
    return v.parse(tokensSchema, JSON.parse(await decryptCredential(sealed)));
  };
  const [first] = await getDb().select({ credentials: providerConnections.credentials }).from(providerConnections).where(eq(providerConnections.id, connectionId)), known = await read(first?.credentials);
  if (good(known)) return known.access;
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`discord-refresh:${connectionId}`},0))`);
    const [now] = await tx.select({ credentials: providerConnections.credentials }).from(providerConnections).where(eq(providerConnections.id, connectionId)), kept = await read(now?.credentials);
    if (good(kept)) return kept.access;
    const fresh = await refreshTokens(app, kept.refresh), { scope: _, ...tokens } = fresh;
    await tx.update(providerConnections).set({ credentials: await encryptCredential(JSON.stringify(tokens)), updatedAt: new Date() }).where(eq(providerConnections.id, connectionId));
    return tokens.access;
  });
}

// Letting go.

type Leaves = { connection: Connection; app: DiscordApp | undefined; status: string | null };
/** All that is needed to say goodbye at Discord, before it is gone here. */
async function leaving(where: ReturnType<typeof eq>): Promise<Leaves[]> {
  const rows = await getDb().select({ connection: providerConnections, instance: providerInstances, status: discordStatuses.token }).from(providerConnections)
    .innerJoin(providerInstances, eq(providerInstances.id, providerConnections.instanceId)).leftJoin(discordStatuses, eq(discordStatuses.connectionId, providerConnections.id)).where(and(where, eq(providerInstances.provider, 'discord')));
  return Promise.all(rows.map(async ({ connection, instance, status }) => ({ connection, status, app: await discordApp(instance).catch(() => undefined) })));
}
/** Takes the status down and the permission back. Discord ends the first by itself after twenty minutes, and people can do the second there. */
async function goodbye({ connection: { credentials }, app, status }: Leaves) {
  if (!credentials || !app) return;
  try {
    const tokens = v.parse(tokensSchema, JSON.parse(await decryptCredential(credentials)));
    if (status) await dropStatus(tokens.access, await decryptCredential(status)).catch(() => false);
    await revoke(app, tokens.refresh);
  } catch (cause) { logDiagnostic('warn', 'application.failed', { operation: 'security', failure: classifyFailure(cause) }); }
}
/** Nothing of a Discord account stays behind here, not even its name. */
async function forget(connectionId: string) {
  await getDb().transaction(async (tx) => {
    const [gone] = await tx.delete(providerConnections).where(eq(providerConnections.id, connectionId)).returning({ account: providerConnections.syncAccountId });
    if (gone?.account) await tx.delete(syncAccounts).where(and(eq(syncAccounts.id, gone.account), eq(syncAccounts.provider, 'discord')));
  });
}
export async function unlinkDiscord(connectionId: string) {
  const all = await leaving(eq(providerConnections.id, connectionId));
  await forget(connectionId);
  for (const one of all) await goodbye(one);
}
/** Someone took Coast off their account at Discord. */
export const lostDiscord = forget;
/** Before the server lets its app go: gives back what says goodbye for everyone who linked an account, for once that is done. */
export async function partFromDiscord(instanceId: string): Promise<() => Promise<void>> {
  const all = await leaving(eq(providerConnections.instanceId, instanceId));
  return async () => {
    const accounts = all.flatMap(({ connection }) => connection.syncAccountId ?? []);
    if (accounts.length) await getDb().delete(syncAccounts).where(and(inArray(syncAccounts.id, accounts), eq(syncAccounts.provider, 'discord')));
    for (const one of all) await goodbye(one);
  };
}
