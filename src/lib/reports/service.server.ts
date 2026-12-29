// Telling that something is wrong with a title, having it too, talking about it, and how far it is. Coast keeps every report by itself.
// For movies and shows an issue in Seerr is kept in step afterwards, and nothing here waits for that.
import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { levelOf } from '#lib/auth/admin-areas.js';
import { describeDevice } from '#lib/auth/sign-in.js';
import { workCardsById } from '#lib/collection/query.server.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { requireWorkFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { aboutsOf, lineLength, lineOf, openStage, ownWords, wordsLength, type AboutId, type Place, type Stage } from './model';
import { list, nameSql, tellKeepers, tellPeople, untell, type Tx } from './notes.server';
import { mirrorLater } from './seerr.server';

/** How long a new report can be taken back before Seerr hears of it, in seconds. by hand: twice as long as the button shows, and a little */
const settles = 15;
const id = v.pipe(v.string(), v.uuid());
const words = (length: number) => v.pipe(v.string(), v.trim(), v.minLength(1, 'Write something first.'), v.maxLength(length, `Keep it under ${length} letters.`));
const newReport = v.strictObject({
  id, about: v.picklist(['picture', 'sound', 'subtitles', 'pages', 'lyrics', 'other']), sign: v.pipe(v.string(), v.maxLength(40)),
  words: v.optional(words(wordsLength)), moment: v.optional(v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1_000_000))),
});
const nextStep = v.variant('action', [
  v.strictObject({ action: v.picklist(['join', 'leave', 'look', 'fixed', 'good', 'wrong', 'back']), text: v.optional(words(lineLength)) }),
  v.strictObject({ action: v.literal('say'), text: words(lineLength) }),
  v.strictObject({ action: v.literal('no'), text: words(lineLength) }),
]);
export type NextStep = v.InferInput<typeof nextStep>;

export type Subject = Place & { workId: string; category: string; partId: string | null };
/** What a report is about: an episode or a season stands under its show, a game under its first edition. */
export async function subjectOf(db: Pick<Tx, 'execute'>, workId: string): Promise<Subject> {
  const [row] = await list<Subject & { kind: string }>(db, sql`select coalesce(e.show_id, s.show_id, g.group_root_id, w.id) as "workId", w.category, w.kind,
      case when coalesce(e.show_id, s.show_id) is not null then w.id end as "partId", coalesce(e.season_number, s.season_number) as season, e.episode_number as episode
    from works w left join episodes e on e.media_id = w.id left join seasons s on s.media_id = w.id left join games g on g.id = w.id where w.id = ${workId}::uuid`);
  if (!row || !aboutsOf(row.category).length || ['collection', 'artist'].includes(row.kind)) throw new AppError(404, 'Nothing can be reported about this.');
  return row;
}

type Saved = { id: string; workId: string; category: string; about: AboutId; sign: string; season: number | null; episode: number | null; stage: Stage; userId: string | null };
/** Held until the end, so that two answers at once come one after the other. */
async function held(tx: Tx, reportId: string): Promise<Saved & { name: string }> {
  const [row] = await list<Saved & { name: string }>(tx, sql`select r.id, r.work_id as "workId", w.category, r.about, r.sign, r.season, r.episode, r.stage, r.user_id as "userId",
      coalesce(m.title, g.title, mw.title, rw.title, 'This title') as name
    from title_reports r join works w on w.id = r.work_id left join media m on m.id = w.id left join games g on g.id = w.id
      left join music_works mw on mw.id = w.id left join reading_works rw on rw.id = w.id where r.id = ${reportId}::uuid for update of r`);
  if (!row) throw new AppError(404, 'This report is no longer there.');
  return row;
}
const nameOf = async (tx: Tx, userId: string) => (await list<{ name: string }>(tx, sql`select ${nameSql} as name from users u where u.id = ${userId}`))[0]!.name;
const add = (tx: Tx, reportId: string, userId: string, body: string) => tx.execute(sql`insert into title_report_words(report_id, user_id, body) values(${reportId}, ${userId}, ${body})`);
const join = (tx: Tx, reportId: string, userId: string) => tx.execute(sql`insert into title_report_people(report_id, user_id) values(${reportId}, ${userId}) on conflict do nothing`);

/** Tells it. When someone told the very same already and it still needs somebody, this is one more person who has that. */
export async function report(user: SessionUser, input: unknown, agent?: string | null): Promise<{ id: string; joined: boolean }> {
  const given = v.parse(newReport, input), db = getDb(), subject = await subjectOf(db, given.id);
  const about = aboutsOf(subject.category).find((one) => one.id === given.about);
  if (!about || (given.sign === ownWords ? !given.words : !about.signs.some((sign) => sign.id === given.sign))) throw new AppError(400, 'Choose what you noticed.');
  const card = (await workCardsById(user.id, user.id, [subject.workId])).get(subject.workId);
  if (!card) throw new AppError(404, 'This title is unavailable in your library.');
  const moment = given.moment === undefined || subject.category !== 'screen' ? null : Math.floor(given.moment);
  const made = await db.transaction(async (tx) => {
    await requireWorkFeature(tx, user.id, subject.workId);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`report:${subject.workId}`}, 0))`);
    // Own words are never the same as those of somebody else.
    const [same] = given.sign === ownWords ? [] : await list<{ id: string; has: boolean }>(tx, sql`select r.id, exists(select 1 from title_report_people p where p.report_id = r.id and p.user_id = ${user.id}) as has
      from title_reports r where r.work_id = ${subject.workId} and r.season is not distinct from ${subject.season}::int and r.episode is not distinct from ${subject.episode}::int
        and r.about = ${given.about} and r.sign = ${given.sign} and r.stage in ('told', 'looking') and exists(select 1 from title_report_people p where p.report_id = r.id) order by r.created_at limit 1`);
    const name = await nameOf(tx, user.id);
    if (same) {
      if (!same.has) await join(tx, same.id, user.id);
      if (given.words) {
        await add(tx, same.id, user.id, given.words);
        const news = { id: same.id, workId: subject.workId, title: `${name} about ${card.title}`, shy: `Somebody about ${card.title}`, body: given.words, by: user.id };
        await tellPeople(tx, news);
        await tellKeepers(tx, news);
      }
      await tx.execute(sql`update title_reports set moment = coalesce(moment, ${moment}::int), updated_at = now() where id = ${same.id}`);
      return { id: same.id, joined: true };
    }
    // How it played, from the last time they had it on. Only today's says something about what they noticed.
    const [played] = subject.category !== 'screen' ? [] : await list<{ delivery: string }>(tx, sql`select s.delivery from playback_sessions s
      where s.user_id = ${user.id} and s.media_id = ${subject.partId ?? subject.workId} and s.share_id is null and s.updated_at > now() - interval '12 hours' order by s.updated_at desc limit 1`);
    const device = agent ? describeDevice(agent).name : null;
    const [row] = await list<{ id: string }>(tx, sql`insert into title_reports(work_id, part_id, season, episode, user_id, about, sign, moment, device, delivery)
      values(${subject.workId}, ${subject.partId}::uuid, ${subject.season}::int, ${subject.episode}::int, ${user.id}, ${given.about}, ${given.sign}, ${moment}::int, ${device}::text, ${played?.delivery ?? null}::text) returning id`);
    await join(tx, row!.id, user.id);
    if (given.words) await add(tx, row!.id, user.id, given.words);
    const says = lineOf({ category: subject.category, about: given.about, sign: given.sign, season: subject.season, episode: subject.episode });
    await tellKeepers(tx, { id: row!.id, workId: subject.workId, title: `Something is wrong with ${card.title}`, body: `${name}: ${given.sign === ownWords ? given.words : says}`, by: user.id });
    return { id: row!.id, joined: false };
  });
  await mirrorLater(made.id, user.id, made.joined ? undefined : settles);
  return made;
}

/** The next thing with a report. Whoever has it joins, leaves, talks and has the last word. Whoever answers does the rest. */
export async function step(user: SessionUser, reportId: string, input: unknown): Promise<{ gone?: boolean }> {
  const given = v.parse(nextStep, input), { action } = given;
  const answers = levelOf(user, (await getConfig()).adminAreas, 'requests') === 'change';
  const card = action === 'join' ? await list<{ workId: string }>(getDb(), sql`select work_id as "workId" from title_reports where id = ${reportId}::uuid`).then(async ([row]) => row && (await workCardsById(user.id, user.id, [row.workId])).get(row.workId)) : undefined;
  if (action === 'join' && !card) throw new AppError(404, 'This title is unavailable in your library.');
  const result = await getDb().transaction(async (tx) => {
    // Whether someone may is settled before anything is held.
    if (card) await requireWorkFeature(tx, user.id, ('workId' in card ? card.workId : undefined) ?? card.id);
    const one = await held(tx, reportId), [mine] = await tx.execute(sql`select 1 from title_report_people where report_id = ${reportId} and user_id = ${user.id}`);
    const name = await nameOf(tx, user.id), says = lineOf(one), news = { id: one.id, workId: one.workId, by: user.id };
    const move = (stage: Stage, reason?: string) => tx.execute(sql`update title_reports set stage = ${stage}, reason = ${reason ?? null}::text, stage_at = now(), stage_by = ${user.id}, updated_at = now() where id = ${reportId}`);
    if (action === 'join') {
      if (!openStage(one.stage)) throw new AppError(409, 'This one is done already.');
      await join(tx, reportId, user.id);
      return {};
    }
    if (['leave', 'good', 'wrong'].includes(action) ? !mine : action === 'say' ? !mine && !answers : !answers) throw mine || answers ? new AppError(403, 'Only administrators can do this.') : new AppError(404, 'This report is no longer there.');
    if (action === 'leave') {
      await tx.execute(sql`delete from title_report_people where report_id = ${reportId} and user_id = ${user.id}`);
      await tx.execute(sql`delete from notifications where user_id = ${user.id} and source_key = ${`report:${reportId}`}`);
      const [left] = await tx.execute(sql`select 1 from title_report_people where report_id = ${reportId}`);
      if (left) return {};
      // Nobody has it any more. Seerr is told where it knows about it, otherwise there is nothing to keep.
      await untell(tx, reportId);
      const [known] = await tx.execute(sql`select 1 from title_reports where id = ${reportId} and seerr_issue_id is not null`);
      if (!known) await tx.execute(sql`delete from title_reports where id = ${reportId}`);
      else if (openStage(one.stage)) await move('good');
      return { gone: true };
    }
    if (action === 'say') {
      await add(tx, reportId, user.id, given.text);
      const said = { ...news, title: `${name} about ${one.name}`, shy: answers ? undefined : `Somebody about ${one.name}`, body: given.text };
      await tellPeople(tx, said);
      await tellKeepers(tx, said);
    } else if (action === 'good') {
      if (one.stage !== 'fixed') throw new AppError(409, 'Nobody said that it’s fixed yet.');
      await move('good');
      await tellKeepers(tx, { ...news, title: `${one.name} is right again`, body: `${name} checked` });
    } else if (action === 'wrong') {
      if (openStage(one.stage)) throw new AppError(409, 'This is being looked at already.');
      await move('told');
      await add(tx, reportId, user.id, given.text ?? 'Still wrong');
      await tellKeepers(tx, { ...news, title: `${one.name} is still wrong`, body: `${name}: ${given.text ?? says}` });
    } else if (action === 'look') {
      if (!openStage(one.stage)) throw new AppError(409, 'This one is answered already.');
      await move('looking');
      if (given.text) {
        await add(tx, reportId, user.id, given.text);
        await tellPeople(tx, { ...news, title: `${name} about ${one.name}`, body: given.text });
      }
    } else if (action === 'back') {
      if (openStage(one.stage)) return {};
      await move('looking');
      await tx.execute(sql`delete from notifications where source_key = ${`report:${reportId}`}`);
    } else {
      if (!openStage(one.stage)) throw new AppError(409, 'This one is answered already.');
      if (given.text) await add(tx, reportId, user.id, given.text);
      await move(action, action === 'no' ? given.text : undefined);
      await tellPeople(tx, action === 'no' ? { ...news, title: `${one.name} stays as it is`, body: given.text! } : { ...news, title: `Is ${one.name} right again?`, body: given.text ?? `${name} says it’s fixed` });
      await tx.execute(sql`delete from notifications where source_key = ${`report-told:${reportId}`}`);
    }
    return {};
  });
  await mirrorLater(reportId, user.id);
  return result;
}
