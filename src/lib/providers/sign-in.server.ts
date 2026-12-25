import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.js';
import { providerConnections, users, type providerInstances } from '#lib/server/db/schema.js';
import { notifyMany, resurfaceNotification } from '#lib/server/notifications/index.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type SignIn = {
  connection: typeof providerConnections.$inferSelect;
  instance: typeof providerInstances.$inferSelect;
};
const personKey = (connectionId: string) => `connection-sign-in:${connectionId}`;
const adminKey = (connectionId: string) => `admin-attention:sign-in:${connectionId}`;

/** Hold an account whose saved sign-in was refused. Its token, settings and data
 * stay; a sign-in saved while the refusal was on its way is left alone. */
export async function holdRefusedSignIn(tx: Tx, { connection, instance }: SignIn) {
  const [held] = await tx.update(providerConnections).set({ status: 'error', updatedAt: new Date() })
    .where(and(
      eq(providerConnections.id, connection.id), eq(providerConnections.status, 'connected'),
      eq(providerConnections.accountGeneration, connection.accountGeneration),
      eq(providerConnections.credentials, connection.credentials!),
    )).returning({ userId: providerConnections.userId });
  if (!held) return;
  const [person] = await tx.select({ username: users.username }).from(users).where(eq(users.id, held.userId));
  const admins = await tx.execute<{ id: string }>(sql`select id from users where role='admin' and id<>${held.userId}
    and not disabled and coalesce(membership_expires_at>now(),true)`);
  const note = {
    kind: 'external-action', level: 'persistent' as const,
    data: { actorId: held.userId, subjectId: connection.id, destination: '/settings/connections' },
  };
  const notes = [
    { ...note, userId: held.userId, sourceKey: personKey(connection.id), title: `Sign in to ${instance.name} again`,
      body: `${instance.name} refused your saved sign-in. Updates are paused until you sign in again. Nothing was removed.` },
    ...admins.map(({ id }) => ({ ...note, userId: id, sourceKey: adminKey(connection.id),
      title: `${person.username} needs to sign in to ${instance.name} again`,
      body: `${instance.name} refused this account’s saved sign-in. Its updates are paused until then. Nothing was removed.` })),
  ];
  // It was connected until now, so an older note belongs to a refusal that was solved.
  for (const key of [personKey(connection.id), adminKey(connection.id)]) await resurfaceNotification(tx, held.userId, key);
  await notifyMany(notes, tx);
}

/** Signing in answers these notes. They stay in the history as read. */
export async function settleSignInNotes(tx: Tx, userId: string, connectionId: string) {
  await tx.execute(sql`update notifications set dismissed_at=now(),read_at=coalesce(read_at,now())
    where dismissed_at is null and (user_id=${userId} and source_key=${personKey(connectionId)}
      or user_id in (select id from users where role='admin') and source_key=${adminKey(connectionId)})`);
}
