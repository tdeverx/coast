// Once a minute: what is new on the server, for each webhook that wants to hear of it, and then what is on its way.
// It reads what Coast keeps anyway, so nothing that happens has to know about webhooks. Names of people never go along.
import { and, asc, eq, lte, sql } from 'drizzle-orm';
import type { News, NewsKind } from '#lib/webhooks/model.js';
import { getDb, type Database } from '../db';
import { serverWebhooks, serverWebhookSends } from '../db/schema';
import { notifyAdministrators } from '../notifications';
import { NotSent, send } from './send.server';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof serverWebhooks.$inferSelect;
type Found = { keys: string[]; news: News; upto?: string };
/** Minutes until the same is tried again. After the last one it is let go. by hand */
const again = [1, 5, 15, 60, 360];
const noteOf = (id: string) => `admin-attention:webhook:${id}`;
/** Takes back what the admins were told about one, once it works or is gone. */
export const solved = async (id: string) => { await getDb().execute(sql`delete from notifications where source_key=${noteOf(id)}`); };
const many = (count: number, one: string, more: string) => (count === 1 ? one : `${count} ${more}`);

/** Says of what can be played here for the first time that it arrived. Goes on without any webhook, so a new one doesn't hear of what is old. */
export async function markArrivals() {
  await getDb().execute(sql`update provider_items set arrived_at=now() where id in (
    select i.id from provider_items i where i.arrived_at is null and i.kind in ('movie','episode')
      and exists(select 1 from availability a where a.provider_item_id=i.id and a.state='available') limit 5000)`);
}
/** Waits until nothing came for ten minutes, or an hour at the most, so a whole season is one message. */
async function arrivals(tx: Tx, since: string): Promise<Found | undefined> {
  const [span] = await tx.execute<{ last: string | null; ready: boolean | null }>(sql`select max(arrived_at)::text as last, (max(arrived_at)<now()-interval '10 minutes' or min(arrived_at)<now()-interval '1 hour') as ready
    from provider_items where arrived_at>${since}::timestamptz`);
  if (!span?.last || !span.ready) return undefined;
  // Another file of something that was here already is not news.
  const titles = await tx.execute<{ id: string; title: string; year: number | null; episodes: number; total: number }>(sql`with fresh as (
      select distinct i.media_id from provider_items i where i.arrived_at>${since}::timestamptz and i.arrived_at<=${span.last}::timestamptz
        and not exists(select 1 from provider_items other where other.media_id=i.media_id and other.arrived_at<=${since}::timestamptz)),
    titles as (select coalesce(e.show_id,f.media_id) as id, count(e.media_id)::int as episodes from fresh f left join episodes e on e.media_id=f.media_id group by 1)
    select m.id, m.title, m.year, t.episodes, (count(*) over())::int as total from titles t join media m on m.id=t.id where not m.catalogue_excluded order by m.title, m.id limit 11`);
  const first = titles[0], total = first?.total ?? 0;
  if (!first) return { keys: [], upto: span.last, news: { kind: 'arrivals', title: '', lines: [], path: '/' } };
  const lines = Array.from(titles, ({ title, year, episodes }) => (episodes ? `${title}, ${many(episodes, '1 episode', 'episodes')}` : year ? `${title} (${year})` : title));
  // More than are shown are only counted.
  return { keys: [], upto: span.last, news: { kind: 'arrivals', title: total === 1 ? 'New on the server' : `${total} new on the server`, lines: [...lines, ...Array<string>(Math.max(0, total - lines.length)).fill('')], path: total === 1 ? `/media/${first.id}` : '/library' } };
}
/** Asked for and not answered yet. The minute is for the ones that need no answer, and for one that is still on its way to Seerr. */
async function requests(tx: Tx, webhook: string, since: string): Promise<Found | undefined> {
  const found = await tx.execute<{ id: string; media: string; title: string; year: number | null; uhd: boolean }>(sql`select r.id, r.media_id as media, m.title, m.year, r.is_4k as uhd from media_requests r join media m on m.id=r.media_id
    where r.state='pending' and not r.joined and not r.home_waits
      and greatest(r.created_at,(select r.updated_at from home_profiles h join users u on u.id=h.member_id and u.password_hash is null where h.member_id=r.user_id))>greatest(${since}::timestamptz, now()-interval '2 days') and r.created_at<now()-interval '1 minute' and ${unsaid(webhook, sql`'request:'||r.id`)} order by r.created_at, r.id`);
  if (!found.length) return undefined;
  return { keys: found.map(({ id }) => `request:${id}`), news: { kind: 'requests', title: many(found.length, 'A new request', 'new requests'), lines: found.map(({ title, year, uhd }) => `${title}${year ? ` (${year})` : ''}${uhd ? ', 4K' : ''}`), path: found.length === 1 ? `/media/${found[0]!.media}` : '/backstage' } };
}
/** What needs an admin: a job or a service that failed, a backup that didn't work, someone who asks for more access. Only what went wrong, not for whom. */
async function trouble(tx: Tx, webhook: string, since: string): Promise<Found | undefined> {
  const found = await tx.execute<{ key: string; title: string; path: string }>(sql`with all_of_it as (
      select 'note:'||n.source_key||':'||min(n.created_at)::text as key, min(n.title) as title, '/backstage' as path, min(n.created_at) as at from notifications n join users u on u.id=n.user_id and u.role='admin'
        where n.kind='external-action' and (n.source_key like 'job-attention:%' or n.source_key like 'admin-attention:%') and n.source_key not like 'admin-attention:day:%' and n.source_key not like 'admin-attention:webhook:%' group by n.source_key
      union all select 'ask:'||id, 'Someone asks for more access', '/backstage/people', created_at from access_asks where settled_at is null
      union all select 'backup:'||(value->>'attemptedAt'), case when value->>'state'='failed' then 'The backup didn’t work' else 'The backup is there, but something with it went wrong' end, '/backstage/server', (value->>'attemptedAt')::timestamptz
        from system_settings where key='backup-job' and value->>'attemptedAt' is not null and (value->>'state'='failed' or value->>'state'='completed' and value->>'error' is not null))
    select key, title, path from all_of_it t where at>greatest(${since}::timestamptz, now()-interval '2 days') and ${unsaid(webhook, sql`t.key`)} order by at, key`);
  if (!found.length) return undefined;
  return { keys: found.map(({ key }) => key), news: { kind: 'trouble', title: found.length === 1 ? found[0]!.title : `${found.length} things need an admin`, lines: found.length === 1 ? [] : found.map(({ title }) => title), path: found.length === 1 ? found[0]!.path : '/backstage' } };
}
const unsaid = (webhook: string, key: ReturnType<typeof sql>) => sql`not exists(select 1 from server_webhook_sends said where said.webhook_id=${webhook} and ${key}=any(said.keys))`;

async function gather(id: string) {
  await getDb().transaction(async (tx) => {
    const [hook] = await tx.select().from(serverWebhooks).where(and(eq(serverWebhooks.id, id), eq(serverWebhooks.on, true))).for('update');
    if (!hook) return;
    const { kinds } = hook, look: Record<NewsKind, (since: string) => Promise<Found | undefined>> = { arrivals: (since) => arrivals(tx, since), requests: (since) => requests(tx, id, since), trouble: (since) => trouble(tx, id, since) };
    for (const kind of Object.keys(kinds) as NewsKind[]) {
      const found = await look[kind](kinds[kind]!);
      if (!found) continue;
      if (found.news.title) await tx.insert(serverWebhookSends).values({ webhookId: id, keys: found.keys, news: found.news });
      if (found.upto) await tx.update(serverWebhooks).set({ kinds: { ...kinds, [kind]: found.upto } }).where(eq(serverWebhooks.id, id));
    }
  });
}
/** Sends what waits, the oldest first. When one doesn't get there the rest waits too, so the order stays. */
async function deliver(hook: Row): Promise<number> {
  const db = getDb(), due = await db.select().from(serverWebhookSends).where(and(eq(serverWebhookSends.webhookId, hook.id), eq(serverWebhookSends.state, 'waiting'))).orderBy(asc(serverWebhookSends.createdAt), asc(serverWebhookSends.id)).limit(5);
  let sent = 0;
  for (const one of due) {
    if (one.nextAt > new Date()) break;
    try {
      await send(hook, one.news, one.id, one.createdAt);
      await db.update(serverWebhookSends).set({ state: 'sent' }).where(eq(serverWebhookSends.id, one.id));
      await db.update(serverWebhooks).set({ sentAt: new Date(), wrong: null }).where(eq(serverWebhooks.id, hook.id));
      if (hook.wrong) { await solved(hook.id); hook.wrong = null; }
      sent++;
    } catch (cause) {
      // An address that is no longer allowed says so itself.
      const { message, never, wait } = cause instanceof NotSent ? cause : new NotSent((cause as Error).name === 'AppError' ? (cause as Error).message : 'Coast couldn’t send it.', (cause as Error).name === 'AppError');
      const minutes = never ? undefined : again[one.attempts];
      await db.update(serverWebhookSends).set(minutes === undefined ? { state: 'dropped' } : { attempts: one.attempts + 1, nextAt: new Date(Date.now() + Math.min(86_400_000, Math.max(minutes * 60_000, (wait ?? 0) * 1000))) }).where(eq(serverWebhookSends.id, one.id));
      const [still] = await db.update(serverWebhooks).set({ wrong: message }).where(eq(serverWebhooks.id, hook.id)).returning({ id: serverWebhooks.id });
      if (minutes === undefined && still) await notifyAdministrators({ kind: 'external-action', level: 'persistent', sourceKey: noteOf(hook.id), title: `${hook.name} doesn’t get its news`, body: message, data: { destination: `/backstage/services/webhook-${hook.id}` } });
      break;
    }
  }
  return sent;
}

/** Says how many messages went out. */
export async function webhookRound(): Promise<number> {
  const db = getDb();
  await markArrivals();
  const hooks = await db.select().from(serverWebhooks).where(eq(serverWebhooks.on, true));
  if (!hooks.length) return 0;
  await db.delete(serverWebhookSends).where(and(sql`${serverWebhookSends.state}<>'waiting'`, lte(serverWebhookSends.createdAt, sql`now()-interval '7 days'`)));
  for (const { id } of hooks) await gather(id);
  // One that is slow doesn't hold up the others.
  return (await Promise.all(hooks.map(deliver))).reduce((all, one) => all + one, 0);
}
