// The webhooks of this server, as an admin sets them up. One only counts once a message got through, so what is kept is known to work.
import { asc, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { formats, newsKinds, type News, type NewsKind, type Webhook } from '#lib/webhooks/model.js';
import { requireArea, type SessionUser } from '../auth';
import { getDb } from '../db';
import { serverWebhooks, serverWebhookSends } from '../db/schema';
import { encryptCredential, decryptCredential } from '../security/credentials';
import { AppError } from '../security/errors';
import { solved } from './round.server';
import { checked, NotSent, send, type Target } from './send.server';

const most = 10;
type Row = typeof serverWebhooks.$inferSelect;
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100)), address = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2048));
// It goes into a header, where nothing but plain letters can be.
const secret = v.pipe(v.string(), v.trim(), v.maxLength(1024), v.regex(/^[\x21-\x7e]*$/, 'That key has something in it that a key can’t have.'));
const kinds = v.pipe(v.array(v.picklist(newsKinds)), v.maxLength(newsKinds.length));
const added = v.strictObject({ name, format: v.picklist(formats), address, secret: v.optional(secret), home: v.boolean(), kinds });
/** `address`, `secret` and `home` are tried out first. An empty key takes it away. */
const changed = v.partial(v.strictObject({ name, address, secret, home: v.boolean(), kinds, on: v.boolean() }));

const seen = ({ id, name, format, host, secret, home, on, kinds, sentAt, wrong }: Row): Webhook => ({ id, name, format, host, hasSecret: !!secret, home, on, kinds: newsKinds.filter((kind) => kinds[kind]), sentAt: sentAt?.toISOString() ?? null, wrong });
const from = (kinds: readonly NewsKind[], before: Row['kinds'] = {}): Row['kinds'] => { const now = new Date().toISOString(); return Object.fromEntries(kinds.map((kind) => [kind, before[kind] ?? now])); };
const hello = (name: string): News => ({ kind: 'test', title: 'Coast can write here', lines: [`This is a test for ${name}. News of your server comes here from now on.`], path: '/backstage/services' });

async function attempt(target: Target, name: string) {
  try { await send(target, hello(name), crypto.randomUUID()); }
  catch (cause) { if (cause instanceof NotSent) throw new AppError(422, cause.message, 'webhook_failed'); throw cause; }
}
async function one(id: string): Promise<Row> {
  const [row] = await getDb().select().from(serverWebhooks).where(eq(serverWebhooks.id, id));
  if (!row) throw new AppError(404, 'This webhook is no longer there.');
  return row;
}
const needsKey = (format: Row['format'], secret: string | null) => { if (format === 'gotify' && !secret) throw new AppError(400, 'Enter the token of the app you made for Coast in Gotify.'); };

export async function webhooks(actor: SessionUser | null): Promise<Webhook[]> {
  await requireArea(actor, 'services', 'view');
  return (await getDb().select().from(serverWebhooks).orderBy(asc(serverWebhooks.createdAt), asc(serverWebhooks.id))).map(seen);
}
export async function addWebhook(actor: SessionUser | null, raw: unknown): Promise<Webhook> {
  await requireArea(actor, 'services');
  const { name, format, address, secret, home, kinds } = v.parse(added, raw), db = getDb();
  needsKey(format, secret || null);
  const url = await checked({ format, home }, address), target: Target = { format, home, address: await encryptCredential(url.href), secret: secret ? await encryptCredential(secret) : null };
  const full = async (tx: Pick<typeof db, '$count'>) => { if (await tx.$count(serverWebhooks) >= most) throw new AppError(409, 'There are ten already. Remove one first.'); };
  await full(db);
  await attempt(target, name);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('coast:server-webhooks',0))`);
    await full(tx);
    const [row] = await tx.insert(serverWebhooks).values({ ...target, name, host: url.host, kinds: from(kinds), sentAt: new Date() }).returning();
    return seen(row!);
  });
}
export async function changeWebhook(actor: SessionUser | null, id: string, raw: unknown): Promise<Webhook> {
  await requireArea(actor, 'services');
  const input = v.parse(changed, raw), before = await one(id), moves = input.address !== undefined || input.secret !== undefined || input.home !== undefined;
  let where: Partial<Row> = {};
  if (moves) {
    const old = new URL(await decryptCredential(before.address)), home = input.home ?? before.home, url = await checked({ format: before.format, home }, input.address ?? old.href);
    // A key belongs to the server it was typed for. Another one never gets to see it.
    if (input.secret === undefined && before.secret && url.origin !== old.origin) throw new AppError(400, 'Enter the key for this address too.');
    const secret = input.secret === undefined ? before.secret : input.secret ? await encryptCredential(input.secret) : null;
    needsKey(before.format, secret);
    where = { address: await encryptCredential(url.href), host: url.host, home, secret, wrong: null, sentAt: new Date() };
    await attempt({ format: before.format, home, address: where.address!, secret }, input.name ?? before.name);
  }
  const row = await getDb().transaction(async (tx) => {
    const [now] = await tx.select().from(serverWebhooks).where(eq(serverWebhooks.id, id)).for('update');
    if (!now) throw new AppError(404, 'This webhook is no longer there.');
    const on = input.on ?? now.on, chosen = input.kinds ?? newsKinds.filter((kind) => now.kinds[kind]);
    // What happened while it was paused stays unsaid.
    if (!on) await tx.delete(serverWebhookSends).where(sql`${serverWebhookSends.webhookId}=${id} and ${serverWebhookSends.state}='waiting'`);
    const [next] = await tx.update(serverWebhooks).set({ ...where, name: input.name ?? now.name, on, kinds: from(chosen, on && !now.on ? {} : now.kinds) }).where(eq(serverWebhooks.id, id)).returning();
    return next!;
  });
  if (moves || input.on === false) await solved(id);
  return seen(row);
}
export async function tryWebhook(actor: SessionUser | null, id: string): Promise<Webhook> {
  await requireArea(actor, 'services');
  const row = await one(id);
  await attempt(row, row.name);
  await getDb().update(serverWebhooks).set({ wrong: null, sentAt: new Date() }).where(eq(serverWebhooks.id, id));
  await solved(id);
  return seen(await one(id));
}
export async function removeWebhook(actor: SessionUser | null, id: string) {
  await requireArea(actor, 'services');
  await getDb().delete(serverWebhooks).where(eq(serverWebhooks.id, id));
  await solved(id);
}
