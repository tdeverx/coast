import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '#lib/server/db/index.js';
import { requireFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { lockClub, requireClub, speaker } from './access.server';
import type { Chat, Message } from './model';
import { felt } from './words.server';

const text = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000));
/** by hand: a few screens of it at a time */
const SCREENS = 50, MOST = 1000;

/** The group chat, the last `many` of it. It is about nothing in particular, so none of it waits. */
export async function clubChat(viewer: string, club: string, asked: number): Promise<Chat> {
  await requireFeature(viewer, 'social');
  await requireClub(getDb(), viewer, club);
  const many = Math.min(MOST, Math.max(1, asked) * SCREENS);
  const rows = Array.from(await getDb().execute<{ line: Message }>(sql`
    select ${speaker(viewer)} - 'id' || jsonb_build_object('id', s.id, 'body', s.body, 'createdAt', s.created_at, 'reactions', ${felt(viewer, sql`r.message_id = s.id`)}) as line
    from (select m.* from club_messages m join users u on u.id = m.user_id where m.club_id = ${club} and not u.disabled order by m.created_at desc, m.id desc limit ${many + 1}) s join users u on u.id = s.user_id
    order by s.created_at desc, s.id desc`));
  return { messages: rows.slice(0, many).map(({ line }) => line).toReversed(), more: rows.length > many && many < MOST };
}

export async function chatInClub(viewer: string, club: string, raw: unknown) {
  const { body } = v.parse(v.strictObject({ body: text }), raw);
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    const [saved] = await tx.execute<{ id: string }>(sql`insert into club_messages(club_id, user_id, body) values (${club}, ${viewer}, ${body}) returning id`);
    // Whoever writes has seen what was there.
    await tx.execute(sql`update club_members set chat_read_at = now() where club_id = ${club} and user_id = ${viewer}`);
    return saved!;
  });
}

const gone = () => new AppError(404, 'This message is unavailable.');
export async function editChat(viewer: string, club: string, id: string, raw: unknown) {
  const { body } = v.parse(v.strictObject({ body: text }), raw);
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    const [saved] = await tx.execute<{ id: string }>(sql`update club_messages set body = ${body}, edited_at = now() where id = ${id} and club_id = ${club} and user_id = ${viewer} returning id`);
    if (!saved) throw gone();
    return saved;
  });
}
export async function unchat(viewer: string, club: string, id: string) {
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    const [saved] = await tx.execute<{ id: string }>(sql`delete from club_messages where id = ${id} and club_id = ${club} and user_id = ${viewer} returning id`);
    if (!saved) throw gone();
    return saved;
  });
}
