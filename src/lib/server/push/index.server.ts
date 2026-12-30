// The browsers someone is told in while Coast is closed, and what those ask when they are woken.
import { and, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { pushMost, type PushState, type PushTold } from '#lib/push/model.js';
import { friends } from '#lib/social/service.server.js';
import { checkLoginRate, hashToken, type SessionUser } from '../auth';
import { getDb } from '../db';
import { friendships, pushSubscriptions } from '../db/schema';
import { notificationEntries } from '../notifications/inbox';
import { encryptCredential } from '../security/credentials';
import { AppError } from '../security/errors';
import { checkedTarget, pushes, signer } from './send.server';

/** More browsers than anyone uses. The one that was asked longest ago goes for another. by hand */
const MOST = 20;
const endpointSchema = v.object({ endpoint: v.pipe(v.string(), v.maxLength(2000)) });

export async function pushState(): Promise<PushState> { return { key: pushes() ? (await signer()).publicKey : null }; }

/** Also asked again on every visit, so an address the browser changed meanwhile is the one that counts. */
export async function subscribe(user: SessionUser, sessionId: string | undefined, input: unknown) {
  if (!pushes()) throw new AppError(409, 'This Coast has no https address yet, so it can’t reach you while it’s closed.');
  if (!sessionId) throw new AppError(401, 'Your session has expired. Sign in to continue.', 'session_expired');
  checkLoginRate(`push:${user.id}`, 60);
  const target = await checkedTarget(input), endpointHash = await hashToken(target.endpoint), sealed = await encryptCredential(JSON.stringify(target)), db = getDb();
  await db.transaction(async (tx) => {
    // Whoever was signed in here before is not told here any more.
    await tx.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpointHash, endpointHash), ne(pushSubscriptions.sessionId, sessionId)));
    await tx.insert(pushSubscriptions).values({ userId: user.id, sessionId, endpointHash, target: sealed })
      .onConflictDoUpdate({ target: [pushSubscriptions.endpointHash, pushSubscriptions.userId], set: { target: sealed, lookedAt: sql`now()`, failures: 0, waitsUntil: sql`now()` } });
    const old = await tx.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id)).orderBy(desc(pushSubscriptions.lookedAt), desc(pushSubscriptions.createdAt)).offset(MOST);
    if (old.length) await tx.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, old.map(({ id }) => id)));
  });
  return { ok: true };
}
/** Not here any more: for whoever asks, and for anyone who was signed in here before. */
export async function unsubscribe(user: SessionUser, sessionId: string | undefined, input: unknown) {
  const { endpoint } = v.parse(endpointSchema, input);
  await getDb().delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpointHash, await hashToken(endpoint)), sessionId ? or(eq(pushSubscriptions.userId, user.id), ne(pushSubscriptions.sessionId, sessionId)) : eq(pushSubscriptions.userId, user.id)));
  return { ok: true };
}

/** Of these, what someone may see right now. Anything else is left out without a word. */
export async function toldOf(user: SessionUser, written: string | null): Promise<PushTold> {
  const ids = v.parse(v.pipe(v.array(v.pipe(v.string(), v.uuid())), v.maxLength(pushMost)), written ? written.split(',') : []);
  const [entries, asks] = await Promise.all([notificationEntries(user, ids), asksOf(user, ids)]);
  return { entries, asks, runs: user.role === 'admin' };
}
/** Who of these wants to be friends and still waits for an answer. */
export async function asksOf(user: SessionUser, ids: string[]) {
  if (!ids.length) return [];
  const rows = await getDb().select({ from: friendships.requestedBy }).from(friendships)
    .where(and(inArray(friendships.id, ids), eq(friendships.state, 'pending'), ne(friendships.requestedBy, user.id), or(eq(friendships.userA, user.id), eq(friendships.userB, user.id))));
  const sent = rows.flatMap(({ from }) => (from ? [from] : []));
  return sent.length ? friends(user.id, 1, 'pending', sent, true) : [];
}

/** A page of theirs just asked what is new, so what came up to now is said there. */
export async function looking(userId: string): Promise<void> {
  await getDb().update(pushSubscriptions).set({ lookedAt: sql`now()` }).where(eq(pushSubscriptions.userId, userId));
}
