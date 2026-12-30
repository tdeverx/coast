// Every few seconds: what is new for someone who has no page of Coast open, for each browser they asked to be told in.
// What is worth saying is the same as in the pill, by the same rules, so a choice made there counts here too.
import { and, eq, inArray, sql } from 'drizzle-orm';
import { pushMost, type Pushed } from '#lib/push/model.js';
import type { UserSettings } from '../db/schema';
import { noteOf } from '../../../next/notes/kinds';
import { whoIsIn, type SessionUser } from '../auth';
import { getDb } from '../db';
import { notifications, pushSends, pushSubscriptions } from '../db/schema';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { notificationEntries } from '../notifications/inbox';
import { decryptCredential } from '../security/credentials';
import { asksOf } from './index.server';
import { NotPushed, push, pushes, type Target } from './send.server';

/** An open page asks what is new once a minute. Longer than that without one, and nobody is there. by hand */
const away = 75;
/** Nobody needs to be woken for what is older than this many hours. by hand */
const fresh = 12;
/** Minutes until a browser that could not be told is tried again. After the last one it is let go, if its service answered. by hand */
const again = [1, 5, 15, 60, 180, 360, 720, 1440];
/** Browsers at once. by hand */
const together = 8;
/** What it is about right now is too late after ten minutes, in seconds. by hand */
const soon = 600;

type Sub = { id: string; user_id: string; session_id: string; target: string; failures: number; about: { id: string; at: string }[] };
/** What waits because they are Busy, so the same isn't looked up over and over until they are back. */
const held = new Map<string, Set<string>>();

const isBusy = ({ activityStatus, busy }: UserSettings) => activityStatus === 'busy' && !(busy?.until && new Date(busy.until).getTime() <= Date.now());
/** What came since they last looked, and was not told in that browser yet. */
const waiting = () => getDb().execute<Sub>(sql`
  select p.id, p.user_id, p.session_id, p.target, p.failures, news.about from push_subscriptions p
  join sessions s on s.id=p.session_id and s.expires_at>now() and not s.home_picker
  left join home_profiles h on h.id=s.home_profile_id
  cross join lateral (select json_agg(json_build_object('id',one.id,'at',one.at) order by one.at desc) as about from (
    select n.id, n.created_at::text as at from notifications n where n.user_id=p.user_id and n.read_at is null and n.dismissed_at is null and n.toast_hidden_at is null and n.kind<>'friend-request'
      and n.created_at>greatest(p.looked_at, now()-make_interval(hours=>${fresh}))
      and not exists(select 1 from push_sends d where d.subscription_id=p.id and d.about=n.id and d.said_at=n.created_at)
    union all select f.id, f.updated_at::text from friendships f where p.user_id in (f.user_a,f.user_b) and f.requested_by<>p.user_id and f.state='pending'
      and f.updated_at>greatest(p.looked_at, now()-make_interval(hours=>${fresh}))
      and not exists(select 1 from push_sends d where d.subscription_id=p.id and d.about=f.id and d.said_at=f.updated_at)
    order by 2 desc limit ${pushMost}) one) news
  where p.waits_until<=now() and p.looked_at<now()-make_interval(secs=>${away}) and news.about is not null and coalesce(h.member_id,s.user_id)=p.user_id`);

/** Whether each of them is said now, held back, or not worth it. */
async function sorted(user: SessionUser, ids: string[]) {
  const [entries, asks] = await Promise.all([notificationEntries(user, ids), asksOf(user, ids)]), runs = user.role === 'admin', busy = isBusy(user.settings);
  const say: string[] = [], hold: string[] = [], once: string[] = [];
  let now = false;
  const one = (id: string, passes = false) => { if (busy && !passes) { hold.push(id); return false; } say.push(id); now ||= passes; return true; };
  for (const { id } of asks) one(id);
  for (const entry of entries) {
    const told = noteOf(entry, { runs });
    if (entry.said || entry.readAt || told.out || told.side === 'backstage' && !(runs && (told.waits || told.kin === 'automation'))) continue;
    if (one(entry.id, told.passes) && told.once) once.push(entry.id);
  }
  return { say, hold, once, now };
}

async function tell(sub: Sub, load?: Parameters<typeof push>[3]): Promise<number> {
  const db = getDb(), key = sub.id, user = await whoIsIn(sub.session_id);
  if (!user || user.id !== sub.user_id) return 0;
  if (!isBusy(user.settings)) held.delete(key);
  const known = held.get(key), about = known ? sub.about.filter(({ id }) => !known.has(id)) : sub.about;
  if (!about.length) return 0;
  const { say, hold, once, now } = await sorted(user, about.map(({ id }) => id));
  if (hold.length) held.set(key, new Set([...known ?? [], ...hold]));
  const done = about.filter(({ id }) => !hold.includes(id));
  if (!done.length) return 0;
  // Put down before it goes out: rather once too few than the same thing twice.
  const rows = done.map(({ id, at }) => ({ subscriptionId: sub.id, about: id, saidAt: sql`${at}::timestamptz` }));
  const claimed = new Set((await db.insert(pushSends).values(rows).onConflictDoNothing().returning({ about: pushSends.about })).map((row) => row.about));
  const ids = say.filter((id) => claimed.has(id));
  if (!ids.length) return 0;
  try {
    await push(JSON.parse(await decryptCredential(sub.target)) as Target, { ids } satisfies Pushed, { now, seconds: now ? soon : fresh * 3600 }, load);
  } catch (cause) {
    const { gone, wait = 0, status } = cause instanceof NotPushed ? cause : new NotPushed(), next = again[Math.min(sub.failures, again.length - 1)]!;
    // Only a service that answers can say that a browser is lost. When Coast itself has no internet, nobody is forgotten.
    if (gone || status && sub.failures >= again.length) { await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id)); held.delete(key); return 0; }
    await db.transaction(async (tx) => {
      await tx.delete(pushSends).where(and(eq(pushSends.subscriptionId, sub.id), inArray(pushSends.about, ids)));
      await tx.update(pushSubscriptions).set({ failures: sub.failures + 1, waitsUntil: sql`now()+make_interval(secs=>${Math.min(86_400, Math.max(wait, next * 60))})` }).where(eq(pushSubscriptions.id, sub.id));
    });
    logDiagnostic('warn', 'application.failed', { operation: 'notifications', failure: classifyFailure(cause) });
    return 0;
  }
  if (sub.failures) await db.update(pushSubscriptions).set({ failures: 0 }).where(eq(pushSubscriptions.id, sub.id));
  // Said, so a page they open later doesn't say it again.
  const heard = once.filter((id) => claimed.has(id));
  if (heard.length) await db.update(notifications).set({ toastHiddenAt: sql`coalesce(${notifications.toastHiddenAt},now())` }).where(inArray(notifications.id, heard));
  return 1;
}

/** Tells everyone who waits, and says how many browsers were told. */
export async function pushRound(load?: Parameters<typeof push>[3]): Promise<number> {
  if (!pushes()) return 0;
  const subs = Array.from(await waiting(), (sub) => sub as Sub);
  let told = 0;
  for (let at = 0; at < subs.length; at += together) {
    // One that fails is no reason for the others to wait.
    const all = await Promise.allSettled(subs.slice(at, at + together).map((sub) => tell(sub, load)));
    for (const one of all) if (one.status === 'fulfilled') told += one.value; else logDiagnostic('warn', 'application.failed', { operation: 'notifications', failure: classifyFailure(one.reason) });
  }
  return told;
}
export async function tidy() {
  await getDb().execute(sql`delete from push_sends where said_at<now()-make_interval(hours=>${fresh * 2})`);
}

let timer: ReturnType<typeof setInterval> | undefined, going = false, tidied = 0;
export function stopPushes() { clearInterval(timer); timer = undefined; held.clear(); }
export function startPushes() {
  stopPushes();
  // by hand: soon enough for a party that starts, and it asks the database one small question while nobody waits
  timer = setInterval(() => {
    if (going) return;
    going = true;
    void (async () => { await pushRound(); if (Date.now() - tidied > 3_600_000) { tidied = Date.now(); await tidy(); } })()
      .catch((cause) => logDiagnostic('warn', 'application.failed', { operation: 'notifications', failure: classifyFailure(cause) })).finally(() => { going = false; });
  }, 10_000);
  timer.unref?.();
}
