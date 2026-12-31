// An issue in Seerr for every report about a movie or a show, kept in step both ways: that it is there, what was said, and whether it is open.
// Everything compares what both sides have, so doing it twice, or after something failed halfway, does no harm. Coast's report is the one that counts:
// without rights in Seerr, or without a record of the title there, it is only here.
import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { seerrAllows, seerrIssueKind, seerrIssueOpen, SeerrPermission, type SeerrAdapter, type SeerrIssue, type SeerrIssueUser } from '#lib/providers/seerr/adapter.server.js';
import { getSeerr } from '#lib/providers/seerr/connection.server.js';
import { readerOf } from '#lib/providers/seerr/reader.server.js';
import { requestIdentity } from '#lib/providers/seerr/requests.server.js';
import { linkedPlace } from '#lib/catalogue/show-links.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { enqueueAction, type OutboxAction } from '#lib/server/queue/index.js';
import { lineLength, lineOf, openStage, ownWords, whereOf, type AboutId, type Stage } from './model';
import { list, nameSql, tellKeepers, tellPeople, type Tx } from './notes.server';

const kinds: Record<AboutId, number> = { picture: seerrIssueKind.video, sound: seerrIssueKind.audio, subtitles: seerrIssueKind.subtitles, pages: seerrIssueKind.other, lyrics: seerrIssueKind.other, other: seerrIssueKind.other };
// by hand: how much of what changed is looked at in one go, how often, and how long something that is done may still change
const page = 50, pages = 10, every = 2 * 60_000, days = 60;

type Row = {
  id: string; workId: string; category: string; kind: string; title: string; userId: string | null; about: AboutId; sign: string; season: number | null; episode: number | null; moment: number | null; device: string | null;
  stage: Stage; stageBy: string | null; instanceId: string | null; issueId: number | null; open: boolean | null; updated: string | null; off: boolean;
};
const rowSql = sql`select r.id, r.work_id as "workId", w.category, w.kind, coalesce(m.title, 'This title') as title, r.user_id as "userId", r.about, r.sign, r.season, r.episode, r.moment, r.device,
  r.stage, r.stage_by as "stageBy", r.seerr_instance_id as "instanceId", r.seerr_issue_id as "issueId", r.seerr_open as open, r.seerr_updated as updated, r.seerr_off as off
  from title_reports r join works w on w.id = r.work_id left join media m on m.id = w.id`;
const load = async (id: string) => (await list<Row>(getDb(), sql`${rowSql} where r.id = ${id}::uuid`))[0];

type Account = { userId: string; instanceId: string; connectionId: string; accountGeneration: string; permissions: number };
/** The accounts someone has in Seerr already. Nobody gets one because of a report. */
const accounts = async (userId: string, instanceId?: string | null) => list<Account>(getDb(), sql`select c.user_id as "userId", c.instance_id as "instanceId", c.id as "connectionId", c.account_generation as "accountGeneration",
    coalesce((c.settings->>'seerrPermissions')::int, 0) as permissions
  from provider_connections c join provider_instances i on i.id = c.instance_id and i.provider = 'seerr' and i.enabled join users u on u.id = c.user_id and not u.disabled
  where c.user_id = ${userId} and c.status = 'connected' and c.account_generation is not null ${instanceId ? sql`and i.id = ${instanceId}` : sql``} order by i.created_at, i.id`);
const manages = (permissions: number) => seerrAllows(permissions, SeerrPermission.MANAGE_ISSUES);
const reports = (permissions: number) => manages(permissions) || seerrAllows(permissions, SeerrPermission.CREATE_ISSUES);

/** Puts it in the queue, where it has somewhere to go. `waits` leaves time to take a new one back. */
export async function mirrorLater(id: string, actor: string, waits?: number): Promise<void> {
  try {
    if (!(await getConfig()).enableRequests) return;
    const row = await load(id);
    if (!row || row.off || !['movie', 'show'].includes(row.kind)) return;
    const [account] = row.userId ? (await accounts(row.userId, row.instanceId)).filter(({ permissions }) => reports(permissions)) : [];
    // An issue that is there is kept in step even when whoever told it has left.
    if (!account && !row.issueId) return;
    await enqueueAction({ userId: account?.userId ?? row.userId ?? actor, connectionId: account?.connectionId, kind: 'seerr.report', payload: { reportId: id }, compactionKey: `report:${id}`, waits: row.issueId ? undefined : waits });
  } catch (cause) {
    // The report is safe here. The next change to it brings Seerr along.
    void logDiagnostic('warn', 'job.failed', { operation: 'reports', stage: 'report-queue', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });
  }
}

const clock = (seconds: number) => {
  const two = (part: number) => String(part).padStart(2, '0'), hours = Math.floor(seconds / 3600);
  return `${hours ? `${hours}:${two(Math.floor(seconds / 60) % 60)}` : Math.floor(seconds / 60)}:${two(seconds % 60)}`;
};
/** What Seerr has no field for goes in the words: what was noticed, the moment, the device and a special. */
export function messageOf(one: Pick<Row, 'category' | 'about' | 'sign' | 'season' | 'episode' | 'moment' | 'device'>, words?: string): string {
  const noticed = one.sign === ownWords ? undefined : lineOf({ category: one.category, about: one.about, sign: one.sign });
  const more = [one.season === 0 ? whereOf(one) : undefined, one.moment === null ? undefined : `At ${clock(one.moment)}`, one.device && `On ${one.device}`].filter(Boolean).join(', ');
  return [noticed, words, more].filter(Boolean).join('\n');
}

type Word = { id: string; userId: string | null; body: string; name: string; sees: boolean; first: boolean };
/** What was said here and isn't there yet. */
const unsent = async (db: Pick<Tx, 'execute'>, id: string) => list<Word>(db, sql`select l.id, l.user_id as "userId", l.body, coalesce(${nameSql}, l.name, 'Somebody') as name,
    l.user_id is null or coalesce(u.role = 'admin' or social_visible(l.user_id, r.user_id, 'details'), false) as sees, l.user_id = r.user_id and l.created_at = r.created_at as first
  from title_report_words l join title_reports r on r.id = l.report_id left join users u on u.id = l.user_id where l.report_id = ${id} and l.seerr_comment_id is null order by l.created_at, l.id`);
/** Said for somebody who can't say it there themselves, with their name, unless whoever told it doesn't get to see that. */
const passedOn = ({ name, sees, body }: Word) => `${sees ? name : 'Somebody else who has this'}: ${body}`;

const personOf = async (db: Pick<Tx, 'execute'>, instanceId: string, who?: SeerrIssueUser | null) => (who ? (await list<{ id: string; name: string }>(db, sql`select u.id, ${nameSql} as name
  from provider_connections c join users u on u.id = c.user_id where c.instance_id = ${instanceId} and c.external_user_id = ${String(who.id)} order by c.status = 'connected' desc limit 1`))[0] : undefined);

/** Takes over what changed in Seerr. The first comment is the report itself. */
export async function takeIssue(id: string, issue: SeerrIssue): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [row] = await list<Row>(tx, sql`${rowSql} where r.id = ${id}::uuid for update of r`);
    if (!row?.instanceId || row.issueId !== issue.id) return;
    const known = new Set((await list<{ id: number }>(tx, sql`select seerr_comment_id as id from title_report_words where report_id = ${id} and seerr_comment_id is not null`)).map((one) => one.id));
    const waiting = await unsent(tx, id), [, ...comments] = issue.comments.toSorted((one, other) => one.id - other.id);
    for (const comment of comments) {
      const body = comment.message.trim().slice(0, lineLength);
      if (known.has(comment.id) || !body) continue;
      // Sent from here, but the answer never came back.
      const own = waiting.findIndex((word) => comment.message === word.body || comment.message === passedOn(word));
      if (own >= 0) {
        await tx.execute(sql`update title_report_words set seerr_comment_id = ${comment.id} where id = ${waiting.splice(own, 1)[0]!.id}`);
        continue;
      }
      const from = await personOf(tx, row.instanceId, comment.user), name = from?.name ?? comment.user?.displayName ?? comment.user?.username ?? comment.user?.jellyfinUsername ?? 'Somebody in Seerr';
      const added = await tx.execute(sql`insert into title_report_words(report_id, user_id, name, body, seerr_comment_id, created_at)
        values(${id}, ${from?.id ?? null}::uuid, ${from ? null : name}::text, ${body}, ${comment.id}, least(${comment.createdAt}::timestamptz, now())) on conflict do nothing returning id`);
      if (!added.length) continue;
      const news = { id, workId: row.workId, title: `${name} about ${row.title}`, shy: `Somebody about ${row.title}`, body, by: from?.id };
      await tellPeople(tx, news);
      await tellKeepers(tx, news);
    }
    const open = issue.status === seerrIssueOpen;
    if (open !== row.open && open !== openStage(row.stage)) {
      const by = await personOf(tx, row.instanceId, issue.modifiedBy);
      await tx.execute(sql`update title_reports set stage = ${open ? 'told' : 'fixed'}, reason = null, stage_at = now(), stage_by = ${by?.id ?? null}::uuid, updated_at = now() where id = ${id}`);
      const news = { id, workId: row.workId, by: by?.id };
      if (open) await tellKeepers(tx, { ...news, title: `${row.title} is still wrong`, body: 'It was opened again in Seerr' });
      else await tellPeople(tx, { ...news, title: `Is ${row.title} right again?`, body: by ? `${by.name} says it’s fixed` : 'It was marked as fixed' });
    }
    await tx.execute(sql`update title_reports set seerr_open = ${open}, seerr_updated = ${issue.updatedAt} where id = ${id}`);
  });
}

type Resolve = typeof getSeerr;
type Reader = (instanceId: string) => Promise<SeerrAdapter>;
/** Brings one report and its issue together. */
export async function executeReport(action: OutboxAction, resolve: Resolve = getSeerr, reader: Reader = readerOf): Promise<void> {
  const { reportId } = v.parse(v.looseObject({ reportId: v.pipe(v.string(), v.uuid()) }), action.payload), db = getDb();
  let row = await load(reportId);
  if (!row || row.off) return;
  const off = () => db.execute(sql`update title_reports set seerr_off = true, seerr_issue_id = null, seerr_open = null where id = ${reportId}`);
  if (!row.issueId) {
    // Taken back or answered before it got there.
    if (!row.userId || !openStage(row.stage) || !action.connectionId || !action.accountGeneration) return;
    const [mine] = (await accounts(row.userId)).filter(({ connectionId }) => connectionId === action.connectionId);
    if (!mine) return;
    const { adapter, account } = await resolve(row.userId, mine.instanceId, { connectionId: action.connectionId, accountGeneration: action.accountGeneration });
    if (!reports(account.permissions)) return;
    const identity = await requestIdentity(row.workId), special = row.season === 0;
    // A season that is a show of its own is one there too. Seerr may still only know the show it is a season of.
    const place = identity?.kind === 'show' ? await linkedPlace(row.workId, row.season ?? undefined) : undefined;
    let season = special ? 0 : row.season ?? 0, mediaId = place && (await adapter.details('show', Number(place.tmdbId))).mediaInfo?.id;
    if (place && mediaId) season = place.seasonNumber;
    else mediaId = identity && (await adapter.details(identity.kind, identity.id)).mediaInfo?.id;
    if (!identity || !mediaId) {
      await off();
      return;
    }
    const first = (await unsent(db, reportId)).find((word) => word.first);
    const issue = await adapter.report({ mediaId, kind: kinds[row.about], message: messageOf(row, first?.body), season, episode: special ? 0 : row.episode ?? 0 }, account.id);
    await db.transaction(async (tx) => {
      await tx.execute(sql`update title_reports set seerr_instance_id = ${mine.instanceId}, seerr_issue_id = ${issue.id}, seerr_open = ${issue.status === seerrIssueOpen}, seerr_updated = ${issue.updatedAt} where id = ${reportId}`);
      const opener = issue.comments.toSorted((one, other) => one.id - other.id)[0];
      if (first && opener) await tx.execute(sql`update title_report_words set seerr_comment_id = ${opener.id} where id = ${first.id}`);
    });
    row = await load(reportId);
    if (!row?.issueId) return;
  }
  const { instanceId, issueId } = row;
  if (!instanceId || !issueId) return;
  const server = await reader(instanceId);
  /** Whoever did it does it there too, if they may. Otherwise the server does it for them. */
  const as = async (userId: string | null): Promise<{ adapter: SeerrAdapter; own: boolean }> => {
    const [one] = userId ? (await accounts(userId, instanceId)).filter(({ permissions }) => (userId === row!.userId ? reports(permissions) : manages(permissions))) : [];
    if (one) {
      const { adapter, account } = await resolve(one.userId, instanceId, one);
      if (userId === row!.userId ? reports(account.permissions) : manages(account.permissions)) return { adapter, own: true };
    }
    return { adapter: server, own: false };
  };
  try {
    await takeIssue(reportId, await server.issue(issueId));
    for (const word of await unsent(db, reportId)) {
      const { adapter, own } = await as(word.userId), before = new Set((await server.issue(issueId)).comments.map(({ id }) => id));
      const said = own ? word.body : passedOn(word), answer = await adapter.comment(issueId, said);
      const made = answer.comments.findLast(({ id, message }) => !before.has(id) && message === said);
      if (made) await db.execute(sql`update title_report_words set seerr_comment_id = ${made.id} where id = ${word.id} and seerr_comment_id is null`);
    }
    const now = await load(reportId);
    if (!now) return;
    const open = openStage(now.stage);
    if (open !== now.open) {
      const answer = await (await as(now.stageBy)).adapter.settle(issueId, open);
      await db.execute(sql`update title_reports set seerr_open = ${open}, seerr_updated = ${answer.updatedAt} where id = ${reportId}`);
    }
  } catch (error) {
    // Removed there, by itself or with its title. What is here stays.
    if ((error as { status?: number }).status !== 404) throw error;
    await off();
  }
}

let looked = 0;
const upTo = new Map<string, string>();
/** Asks Seerr now and then what changed, because it has only one address to tell others. */
export async function followIssues(now = Date.now(), reader: Reader = readerOf): Promise<number> {
  if (now - looked < every || !(await getConfig()).enableRequests) return 0;
  looked = now;
  const linked = await list<{ id: string; instanceId: string; issueId: number; updated: string | null }>(getDb(), sql`select r.id, r.seerr_instance_id as "instanceId", r.seerr_issue_id as "issueId", r.seerr_updated as updated
    from title_reports r join provider_instances i on i.id = r.seerr_instance_id and i.enabled
    where r.seerr_issue_id is not null and not r.seerr_off and (r.stage in ('told', 'looking') or r.stage_at > now() - make_interval(days => ${days}))`);
  let taken = 0;
  for (const [instanceId, all] of Map.groupBy(linked, (one) => one.instanceId)) {
    const server = await reader(instanceId), byIssue = new Map(all.map((one) => [one.issueId, one]));
    // The first time after a start, everything since the one that was in step the longest ago.
    const from = Date.parse(upTo.get(instanceId) ?? '') || Math.min(...all.map(({ updated }) => Date.parse(updated ?? '') || 0));
    let newest: string | undefined;
    for (let at = 0; at < pages; at += 1) {
      const some = await server.issues(at * page, page);
      newest ??= some[0]?.updatedAt;
      for (const issue of some) {
        const one = byIssue.get(issue.id);
        if (!one || one.updated === issue.updatedAt) continue;
        await takeIssue(one.id, await server.issue(issue.id));
        taken += 1;
      }
      const last = some.at(-1);
      if (some.length < page || !last || Date.parse(last.updatedAt) < from) break;
    }
    if (newest) upTo.set(instanceId, newest);
  }
  return taken;
}
