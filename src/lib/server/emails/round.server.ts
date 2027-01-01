// Once a minute: what happened that someone wants an email about, and then what is on its way. Like the webhooks, it reads what Coast keeps anyway.
import { and, asc, eq, inArray, lte, sql } from 'drizzle-orm';
import { emailKinds, type EmailChoices, type EmailState, type EmailKind, type EmailsSince } from '#lib/emails/model.js';
import { getConfig } from '../config';
import { getDb } from '../db';
import { emailSends } from '../db/schema';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '../diagnostics';
import { getFeatureConfig } from '../features';
import { mailMessage, mailReady, onlyThisOne } from '../mail/index.server';
import { requireUser, type SessionUser } from '../auth';
import type { Message } from '../mail/pieces';
import { siteOrigin } from '../security/site';
import { daily, dueHour, kinds, mayHave, write, type About, type Found, type Reader } from './kinds.server';
import { newsOf } from './news.server';
import { dayAt, lastIssue, zoneOf } from './times';
import { fittingNews } from './words';

/** Minutes until the same is tried again. After the last one it is let go. by hand */
const again = [1, 5, 15, 60, 360];
/** by hand: how many go out in one round, so a mail server isn't asked for too much at once */
const MOST = 30, FRESH = 48 * 3_600_000;
type Chosen = Reader & { kinds: EmailKind[]; news: EmailChoices['news'] };

/** Whoever chose an email and can get it: an account that is in use, with an address it showed to be its own. */
export async function readers(only?: string[]): Promise<Chosen[]> {
  const origin = siteOrigin()!, [{ adminAreas: areas }, all] = await Promise.all([getConfig(), getDb().execute<{ id: string; email: string; name: string; admin: boolean; owner: boolean; zone: string | null; emails: EmailChoices; since: EmailsSince | null }>(sql`
    select u.id,u.email,u.username as name,u.role='admin' as admin,u.owner,u.settings->>'timeZone' as zone,u.settings->'emails' as emails,u.settings->'emailsSince' as since from users u join account_security s on s.user_id=u.id and s.confirmed_email=lower(u.email)
    where not u.disabled and (u.membership_expires_at is null or u.membership_expires_at>now()) and (jsonb_array_length(coalesce(u.settings#>'{emails,kinds}','[]'::jsonb))>0 or coalesce(u.settings#>>'{emails,news}','off')<>'off')
      and ${only ? sql`u.id in (select jsonb_array_elements_text(${JSON.stringify(only)}::jsonb)::uuid)` : sql`true`} order by u.id`)]);
  return Array.from(all, ({ id, email, name, admin, owner, zone, emails, since }) => ({ id, email, name, admin, owner, areas, zone: zoneOf(zone ?? undefined), kinds: emails.kinds ?? [], news: emails.news, since: since ?? {}, next: true, at: (path: string) => new URL(path, origin).href }));
}
/** Puts down what someone is told. What was put down already isn't again, also when two rounds run at once. */
export async function putDown(kind: EmailKind | 'news', all: Found[]) {
  if (!all.length) return;
  await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('email-sends'))`);
    for (const { user, keys, about } of all) {
      const [said] = await tx.execute<{ all: boolean }>(sql`select ${sql.param(keys, emailSends.keys)}::text[] <@ coalesce(array_agg(key),'{}') as all from (select unnest(keys) as key from email_sends where user_id=${user} and kind=${kind}) told`);
      if (!said?.all) await tx.insert(emailSends).values({ userId: user, kind, keys, about });
    }
  });
}
async function gather(all: Chosen[], now: Date) {
  const today = new Set(Array.from(await getDb().execute<{ user: string; kind: string; at: string }>(sql`select user_id as user,kind,max(created_at)::text as at from email_sends where created_at>now()-interval '2 days' group by user_id,kind`), ({ user, kind, at }) => { const reader = all.find(({ id }) => id === user); return reader ? `${user} ${kind} ${dayAt(new Date(at), reader.zone)}` : ''; }));
  for (const kind of emailKinds) {
    const want = all.filter((reader) => reader.kinds.includes(kind) && reader.since[kind] && mayHave(reader, kind) && dueHour(reader, kind, now) && !(daily[kind] !== undefined && today.has(`${reader.id} ${kind} ${dayAt(now, reader.zone)}`)));
    // What goes wrong with one kind doesn't keep the others back.
    if (want.length) await kinds[kind].find(want).then((found) => putDown(kind, found)).catch((cause) => failed(cause));
  }
  await putDown('news', all.flatMap(({ id, news: every, zone, since }) => {
    if (!every || every === 'off' || !since.news) return [];
    const { day, at } = lastIssue(every, zone, now);
    return at.getTime() > Date.parse(since.news) && at.getTime() > now.getTime() - FRESH ? [{ user: id, keys: [`${every}:${day}`], about: { is: 'news', every, day } satisfies About }] : [];
  }));
}
const failed = (cause: unknown) => void logDiagnostic('warn', 'job.failed', { operation: 'mail', stage: 'emails', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });

/** What an email says to someone, now. */
export async function letterFor(reader: Reader, about: About): Promise<Message | undefined> {
  const { features } = await getFeatureConfig(reader.id), origin = siteOrigin()!;
  // Some pages are only in the new interface. Whoever uses the classic one is led to where the same is there.
  const facing: Reader = { ...reader, next: features.newInterface, at: (path, classic = path) => new URL(features.newInterface ? path : classic, origin).href };
  if (about.is !== 'news') return write(about, facing);
  const news = await newsOf(facing, about.every, about.day);
  return news && fittingNews(news);
}
async function deliver(): Promise<number> {
  const db = getDb(), due = await db.select().from(emailSends).where(and(eq(emailSends.state, 'waiting'), lte(emailSends.nextAt, sql`now()`))).orderBy(asc(emailSends.createdAt), asc(emailSends.id)).limit(MOST);
  if (!due.length) return 0;
  const who = new Map((await readers([...new Set(due.map(({ userId }) => userId))])).map((one) => [one.id, one]));
  let sent = 0;
  for (const { id, userId, kind, about, attempts } of due) {
    // Held for a while, so that another round doesn't send it too.
    const [mine] = await db.update(emailSends).set({ nextAt: sql`now()+interval '10 minutes'` }).where(and(eq(emailSends.id, id), eq(emailSends.state, 'waiting'), lte(emailSends.nextAt, sql`now()`))).returning({ id: emailSends.id });
    if (!mine) continue;
    const reader = who.get(userId), wants = reader && (kind === 'news' ? about.is === 'news' && reader.news === about.every : reader.kinds.includes(kind) && mayHave(reader, kind));
    const done = (state: 'sent' | 'dropped') => db.update(emailSends).set({ state }).where(eq(emailSends.id, id));
    let written = false;
    try {
      const letter = wants ? await letterFor(reader, about) : undefined;
      if (!letter) { await done('dropped'); continue; }
      written = true;
      await mailMessage(reader!.email, letter);
      await done('sent');
      sent++;
    } catch (cause) {
      const minutes = again[attempts];
      failed(cause);
      await db.update(emailSends).set(minutes === undefined ? { state: 'dropped' } : { attempts: attempts + 1, nextAt: new Date(Date.now() + minutes * 60_000) }).where(eq(emailSends.id, id));
      // Without the mail server there is no use in trying the rest right now.
      if (written && !onlyThisOne(cause)) break;
    }
  }
  return sent;
}
/** Says how many went out. */
export async function emailRound(now = new Date()): Promise<number> {
  if (!(await mailReady())) return 0;
  // Long enough that nothing is told twice.
  await getDb().delete(emailSends).where(and(inArray(emailSends.state, ['sent', 'dropped']), lte(emailSends.createdAt, sql`now()-interval '100 days'`)));
  const all = await readers();
  if (all.length) await gather(all, now);
  return deliver();
}
/** The ones an admin writes to everybody. Says how many get it by email. */
export async function mailNotice(from: string, says: { title: string; body: string; picks: string[] }, key: string): Promise<number> {
  if (!(await mailReady())) return 0;
  const all = (await readers()).filter(({ id, kinds: chosen }) => id !== from && chosen.includes('notices'));
  await putDown('notices', all.map(({ id }) => ({ user: id, keys: [key], about: { is: 'notice', from, ...says } })));
  return all.length;
}
/** How many would get it. */
export const wantsNotices = async (from: string) => (await mailReady()) ? (await readers()).filter(({ id, kinds: chosen }) => id !== from && chosen.includes('notices')).length : undefined;
/** Whether someone would get what they choose. */
export async function emailState(actor: SessionUser | null): Promise<EmailState> {
  const { id } = requireUser(actor);
  if (!(await mailReady())) return { state: 'none' };
  const [own] = await getDb().execute(sql`select 1 from users u join account_security s on s.user_id=u.id and s.confirmed_email=lower(u.email) where u.id=${id}`);
  return { state: own ? 'ready' : 'confirm' };
}
