// The pages about reports: what there is to say about a title, your own, what waits for whoever answers, and one by itself.
import { sql, type SQL } from 'drizzle-orm';
import { levelOf } from '#lib/auth/admin-areas.js';
import { workCardsById } from '#lib/collection/query.server.js';
import { requestIdentity } from '#lib/providers/seerr/requests.server.js';
import { readerOf } from '#lib/providers/seerr/reader.server.js';
import type { SeerrAdapter } from '#lib/providers/seerr/adapter.server.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { removers } from './copy.server';
import { openStage, type ReportAbout, type ReportEntry, type ReportFacts, type ReportLine, type ReportLinks, type ReportPage, type ReportPerson, type ReportWhere, type Told } from './model';
import { keepers, list, nameSql } from './notes.server';
import { subjectOf } from './service.server';

// by hand: as long as something that is done is still news, and more than anyone looks through
const recent = 30, most = 200;
type Row = Told & {
  id: string; workId: string; kind: string; part: string | null; season: number | null; episode: number | null; moment: number | null; stage: ReportEntry['stage']; reason: string | null; at: string; moved: string; by: string | null;
  mine: boolean; people: ReportPerson[]; many: number; userId: string | null; device: string | null; delivery: string | null; instanceId: string | null; issueId: number | null; off: boolean;
};
const face = sql`jsonb_build_object('id', u.id, 'name', ${nameSql}, 'avatar', u.settings#>>'{profile,avatar}')`;
/** `all` shows everyone who has it, which is for whoever answers. For others only the people they get to see anyway are named. */
const rows = async (viewer: string, all: boolean, where: SQL, order = sql`r.created_at desc, r.id`) => list<Row>(getDb(), sql`
  select r.id, r.work_id as "workId", w.category, w.kind, r.part_id as part, r.season, r.episode, r.about, r.sign, r.moment, r.stage, r.reason, r.created_at as at, r.stage_at as moved, r.user_id as "userId", r.device, r.delivery,
    r.seerr_instance_id as "instanceId", r.seerr_issue_id as "issueId", r.seerr_off as off, (select ${nameSql} from users u where u.id = r.stage_by) as by,
    has.mine, has.many, has.people
  from title_reports r join works w on w.id = r.work_id cross join lateral (
    select coalesce(bool_or(p.user_id = ${viewer}), false) as mine, count(*)::int as many,
      coalesce(jsonb_agg(${face} order by p.created_at, p.user_id) filter (where ${all} or u.id = ${viewer} or social_visible(u.id, ${viewer}::uuid, 'details')), '[]') as people
    from title_report_people p join users u on u.id = p.user_id where p.report_id = r.id) has
  where has.many > 0 and ${where} order by ${order} limit ${most}`);
const iso = (at: string) => new Date(at).toISOString();
async function entries(viewer: string, all: Row[]): Promise<ReportEntry[]> {
  const cards = await workCardsById(viewer, viewer, [...new Set(all.map(({ workId }) => workId))]);
  return all.flatMap((row) => {
    const item = cards.get(row.workId);
    return item ? [{
      id: row.id, item, category: row.category, about: row.about, sign: row.sign, season: row.season, episode: row.episode, part: row.part ?? undefined, moment: row.moment ?? undefined, stage: row.stage,
      reason: row.reason ?? undefined, at: iso(row.at), moved: iso(row.moved), by: row.by ?? undefined, mine: row.mine, people: row.people, many: row.many,
    }] : [];
  });
}
async function reach(user: SessionUser) {
  const level = levelOf(user, (await getConfig()).adminAreas, 'requests');
  return { looks: level !== 'hidden', answers: level === 'change' };
}
/** Who a report goes to, by name. Nobody by name when that is only you. */
const keeperOf = async (but: string) => {
  const all = await keepers(getDb());
  return all.length ? all.find(({ id }) => id !== but)?.name ?? '' : 'Whoever runs this';
};

/** Yours: everything that still moves, and for a while what is done. */
export const ownReports = async (user: SessionUser): Promise<{ reports: ReportEntry[]; keeper: string }> => {
  const [reports, keeper] = await Promise.all([
    rows(user.id, false, sql`has.mine and (r.stage in ('told', 'looking', 'fixed') or r.stage_at > now() - make_interval(days => ${recent}))`).then((all) => entries(user.id, all)), keeperOf(user.id),
  ]);
  return { reports, keeper };
};

/** Everything that still needs someone, what most people have first. */
export async function waitingReports(user: SessionUser): Promise<{ reports: ReportEntry[]; answers: boolean }> {
  const { looks, answers } = await reach(user);
  if (!looks) throw new AppError(403, 'Only administrators can browse all reports.');
  return { reports: await entries(user.id, await rows(user.id, true, sql`r.stage in ('told', 'looking')`, sql`has.many desc, r.created_at, r.id`)), answers };
}

/** What can be told about a title, and what others told about it already. */
export async function reportAbout(user: SessionUser, id: string): Promise<ReportAbout> {
  const db = getDb(), subject = await subjectOf(db, id), item = (await workCardsById(user.id, user.id, [subject.workId])).get(subject.workId);
  if (!item) throw new AppError(404, 'This title is unavailable in your library.');
  let { season, episode } = subject, part = subject.partId;
  if (item.kind === 'show' && !part) {
    // Told about the show: most likely about what they watched last.
    const [last] = await list<{ id: string; season: number; episode: number }>(db, sql`select e.media_id as id, e.season_number as season, e.episode_number as episode from tracking_state t join episodes e on e.media_id = t.media_id
      where t.user_id = ${user.id} and e.show_id = ${subject.workId} and t.last_watched_at is not null order by t.last_watched_at desc, e.season_number desc, e.episode_number desc limit 1`);
    if (last) ({ id: part, season, episode } = last);
  }
  const wheres: ReportWhere[] = [];
  if (item.kind === 'show') {
    if (part && episode != null) wheres.push({ id: part, season, episode });
    const [whole] = season == null ? [] : await list<{ id: string }>(db, sql`select media_id as id from seasons where show_id = ${subject.workId} and season_number = ${season} limit 1`);
    if (whole) wheres.push({ id: whole.id, season });
    wheres.push({ id: subject.workId });
    // From the page of the show itself it is about all of it, until they say otherwise.
    if (id === subject.workId) wheres.reverse();
  }
  const [known, keeper] = await Promise.all([rows(user.id, false, sql`r.work_id = ${subject.workId} and r.stage in ('told', 'looking')`, sql`has.many desc, r.created_at desc, r.id`).then((all) => entries(user.id, all)), keeperOf(user.id)]);
  return { item, category: subject.category, wheres, known, keeper };
}

const played = { direct: 'As it is', hls: 'Repackaged', transcode: 'Converted' } as Record<string, string>;
const languages = new Intl.DisplayNames(['en'], { type: 'language' });
const languageOf = (code?: string | null) => { try { return code && code !== 'und' ? languages.of(code) : undefined; } catch { return undefined; } };
/** The file as the library of whoever told it has it, or else the one of whoever looks. */
async function factsOf(row: Row, viewer: string): Promise<ReportFacts> {
  const [file] = await list<{ container: string | null; height: number | null; width: number | null; bitrate: number | null; streams: { Type?: string; Language?: string | null; IsExternal?: boolean }[] | null }>(getDb(), sql`
    select a.container, a.height, a.width, a.bitrate, coalesce(a.source->'MediaStreams', a.source#>'{MediaSources,0,MediaStreams}') as streams from availability a
    where a.media_id = ${row.part ?? row.workId} and a.state = 'available' and a.user_id in (${row.userId ?? viewer}::uuid, ${viewer}::uuid) order by a.user_id = ${row.userId ?? viewer}::uuid desc, a.verified_at desc limit 1`);
  const sharp = file?.width || file?.height ? ((file.width ?? 0) >= 3200 ? '4K' : `${file.height}p`) : undefined;
  const tracks = Array.isArray(file?.streams) ? file.streams.filter(({ Type }) => Type === 'Subtitle') : undefined;
  const named = [...new Set(tracks?.flatMap(({ Language }) => languageOf(Language) ?? []))];
  return {
    file: [sharp, file?.container?.split(',')[0]?.toUpperCase(), file?.bitrate && `${Math.round(file.bitrate / 100_000) / 10} Mbit/s`].filter(Boolean).join(', ') || undefined,
    subtitles: tracks && (tracks.length ? `${named.slice(0, 2).join(', ') || 'Unnamed'}${named.length > 2 ? ` and ${named.length - 2} more` : ''}` : 'None'),
    device: [row.device, row.delivery && played[row.delivery]?.toLowerCase()].filter(Boolean).join(', ') || undefined,
    seerr: row.issueId ? 'yes' : 'no',
  };
}

/** One of them: your own, or anyone's for whoever looks after them. */
export async function oneReport(user: SessionUser, id: string): Promise<ReportPage> {
  const { looks, answers } = await reach(user), [row] = await rows(user.id, looks, sql`r.id = ${id}::uuid`);
  if (!row || (!row.mine && !looks)) throw new AppError(404, 'This report is no longer there.');
  const [entry] = await entries(user.id, [row]);
  if (!entry) throw new AppError(404, 'This title is unavailable in your library.');
  const [lines, facts, keeper, may, [queued]] = await Promise.all([
    list<{ id: string; text: string; at: string; mine: boolean; name: string | null; avatar: string | null; sees: boolean }>(getDb(), sql`select l.id, l.body as text, l.created_at as at, coalesce(l.user_id = ${user.id}, false) as mine,
        coalesce(${nameSql}, l.name) as name, u.settings#>>'{profile,avatar}' as avatar, ${looks} or l.user_id is null or u.role = 'admin' or social_visible(l.user_id, ${user.id}::uuid, 'details') as sees
      from title_report_words l left join users u on u.id = l.user_id where l.report_id = ${id} order by l.created_at, l.id`),
    looks ? factsOf(row, user.id) : undefined, keeperOf(user.id), looks && answers && row.kind === 'movie' ? removers(user.id) : [],
    looks && !row.issueId ? list(getDb(), sql`select 1 from outbox_actions where kind = 'seerr.report' and state in ('pending', 'running') and payload->>'reportId' = ${id} limit 1`) : [],
  ]);
  if (facts && queued) facts.seerr = 'soon';
  return {
    ...entry, answers, keeper, facts, copies: may.length > 0 && openStage(row.stage),
    lines: lines.map(({ id, text, at, mine, name, avatar, sees }): ReportLine => ({ id, text, at: iso(at), mine, from: sees && name ? { name, avatar } : undefined })),
  };
}

/** Where to look after it outside of Coast. Only Seerr knows the way to Radarr and Sonarr, so this is asked for apart and may be empty. */
export async function reportLinks(user: SessionUser, id: string, reader: (instanceId: string) => Promise<SeerrAdapter> = readerOf): Promise<ReportLinks> {
  if (!(await reach(user)).looks) throw new AppError(403, 'Only administrators can do this.');
  const [row] = await list<{ workId: string; kind: string; instanceId: string | null; url: string | null; issueId: number | null }>(getDb(), sql`select r.work_id as "workId", w.kind, i.id as "instanceId", i.base_url as url, r.seerr_issue_id as "issueId"
    from title_reports r join works w on w.id = r.work_id
      left join lateral (select i.id, i.base_url from provider_instances i where i.provider = 'seerr' and i.enabled and (r.seerr_instance_id is null or i.id = r.seerr_instance_id) order by i.created_at limit 1) i on true
    where r.id = ${id}::uuid`);
  if (!row) throw new AppError(404, 'This report is no longer there.');
  const identity = row.instanceId && ['movie', 'show'].includes(row.kind) ? await requestIdentity(row.workId) : undefined;
  // The address someone set for the server, with the thing itself, as Jellyfin's own pages have it.
  const [here] = await list<{ url: string; item: string }>(getDb(), sql`select i.base_url as url, p.external_id as item from title_reports r join availability a on a.media_id = coalesce(r.part_id, r.work_id) and a.state = 'available'
      join provider_items p on p.id = a.provider_item_id join provider_instances i on i.id = p.instance_id and i.provider = 'jellyfin' and i.enabled where r.id = ${id}::uuid order by a.user_id = ${user.id} desc limit 1`);
  const jellyfin = here && `${here.url}/web/#/details?id=${encodeURIComponent(here.item)}`;
  if (!identity || !row.instanceId) return { jellyfin };
  const movie = identity.kind === 'movie', seerr = row.issueId ? `${row.url}/issues/${row.issueId}` : `${row.url}/${movie ? 'movie' : 'tv'}/${identity.id}`;
  const info = await reader(row.instanceId).then((adapter) => adapter.details(identity.kind, identity.id)).then(({ mediaInfo }) => mediaInfo, () => undefined);
  const arr = info?.serviceUrl ?? info?.serviceUrl4k;
  return { seerr, arr: arr ? { name: movie ? 'Radarr' : 'Sonarr', url: arr } : undefined, jellyfin: info?.mediaUrl ?? jellyfin };
}
