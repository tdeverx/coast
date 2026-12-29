import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { requireAdmin, type SessionUser } from '#lib/server/auth/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { isUnstored, openLine, publishMessage, publishRemoval, releaseLine, reserveLine, roomFacts } from './lines.server';
import { timelinePosition, type PartyMessage, type PartyMessages, type RoomState } from './model';
import { authorized, roomState } from './service.server';

const page = 100;
type Rate = { sends: number; withinMs: number };
const rate: Rate = { sends: 5, withinMs: 5_000 };
const number = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(Number.MAX_SAFE_INTEGER));
// One emoji, however many code points it takes. The expression is built here because `v` needs a newer target.
const oneEmoji = new RegExp('^\\p{RGI_Emoji}$', 'v');
export const sendSchema = v.union([
  v.strictObject({ text: v.pipe(v.string(), v.trim(), v.minLength(1, 'Write a message first.'),
    v.maxLength(500, 'Keep a message within 500 characters.'), v.check(text => !text.includes('\0'), 'This message has an unreadable character.')) }),
  v.strictObject({ emoji: v.pipe(v.string(), v.regex(oneEmoji, 'React with one emoji.')), target: v.optional(v.pipe(v.string(), v.maxLength(60))) }),
], issue => {
  const [first] = issue.issues ?? [];
  return first && first.type !== 'strict_object' ? first.message : 'Send a text or an emoji.';
});

const sent = new Map<string, number[]>();
/** Per person, in memory. For everyone who came by one shared link together it is told another rate. */
export function requireRate(id: string, { sends, withinMs } = rate, now = Date.now()) {
  if (sent.size > 1_000) for (const [one, times] of sent) if (now - times.at(-1)! >= rate.withinMs) sent.delete(one);
  const recent = (sent.get(id) ?? []).filter(time => now - time < withinMs);
  if (recent.length >= sends) throw new AppError(429, sends === rate.sends ? 'You are sending too fast. Wait a few seconds.' : 'A lot is being said right now. Wait a few seconds.', 'rate_limited');
  sent.set(id, [...recent, now]);
}

const tails = new Map<string, Promise<unknown>>();
/** One message of a room at a time, so its lines receive the numbers in order without locking the room. */
function inOrder<T>(roomId: string, work: () => Promise<T>): Promise<T> {
  const result = (tails.get(roomId) ?? Promise.resolve()).then(work);
  const tail = result.catch(() => {});
  tails.set(roomId, tail);
  void tail.then(() => { if (tails.get(roomId) === tail) tails.delete(roomId); });
  return result;
}

async function member(userId: string, id: string) {
  const room = await authorized(userId, id);
  if (!room.viewer_joined) throw new AppError(403, 'Join the party first.');
  return room;
}

export async function sendMessage(userId: string, id: string, input: unknown): Promise<PartyMessage> {
  const data = v.parse(sendSchema, input);
  const room = await member(userId, id);
  if (room.ended_at || new Date(room.created_at).getTime() <= Date.now() - 86_400_000) throw new AppError(409, 'This session has ended.');
  if (room.settings.chat === false) throw new AppError(403, 'The host turned chat off.', 'chat_off');
  requireRate(userId);
  const facts = roomFacts(room);
  return postMessage(id, { userId, username: room.viewer_name, sender: userId, keeps: room.viewer_keeps !== 'false' }, data,
    { mediaId: facts.mediaId, second: facts.mediaId && facts.mediaType !== 'reading' ? Math.floor(timelinePosition(facts, Date.now())) : null });
}

/** Who says it: as the others see them, and as the account or the visitor of a shared link it is stored under. */
type Speaker = Pick<PartyMessage, 'userId' | 'username'> & { sender?: string; viewer?: string; keeps: boolean };
/** Keeps it and tells everyone. Whether they may say it was checked before. */
export function postMessage(id: string, from: Speaker, data: v.InferOutput<typeof sendSchema>, at: Pick<PartyMessage, 'mediaId' | 'second'>): Promise<PartyMessage> {
  const kind = 'text' in data ? 'message' as const : 'reaction' as const;
  const message: PartyMessage = {
    id: `live-${crypto.randomUUID()}`, number: null, kind, userId: from.userId, username: from.username,
    body: 'text' in data ? data.text : data.emoji, target: 'text' in data ? null : data.target ?? null, ...at,
    createdAt: new Date().toISOString(),
  };
  return inOrder(id, async () => {
    const target = await targetNumber(id, message.target);
    if (from.keeps) {
      const [row] = await getSql()`INSERT INTO synced_messages (room_id,sender_id,viewer_id,kind,body,target,media_id,media_title,second,created_at)
        VALUES (${id},${from.sender ?? null},${from.viewer ?? null},${kind},${message.body},${target},${message.mediaId},
          (SELECT CASE WHEN e.media_id IS NOT NULL THEN coalesce(show.title,m.title)||' — S'||lpad(e.season_number::text,greatest(2,length(e.season_number::text)),'0')||'E'||lpad(e.episode_number::text,greatest(2,length(e.episode_number::text)),'0')
            ELSE coalesce(m.title,music.title,book.title) END
            FROM works w LEFT JOIN media m ON m.id=w.id LEFT JOIN episodes e ON e.media_id=w.id LEFT JOIN media show ON show.id=e.show_id
            LEFT JOIN music_works music ON music.id=w.id LEFT JOIN reading_works book ON book.id=w.id WHERE w.id=${message.mediaId}::uuid),
          ${message.second},${message.createdAt}::timestamptz)
        RETURNING number`;
      message.number = Number(row.number);
      message.id = String(message.number);
    }
    publishMessage(id, message);
    return message;
  });
}
/** A reaction can point at a message that its sender does not keep. It is then stored without a target. */
async function targetNumber(roomId: string, target: string | null) {
  if (target === null) return null;
  const stored = storedNumber(target);
  if (stored !== null) {
    const [row] = await getSql()`SELECT number FROM synced_messages WHERE number=${stored} AND room_id=${roomId} AND kind='message' AND NOT hidden`;
    if (row) return stored;
  } else if (isUnstored(roomId, target)) return null;
  throw new AppError(404, 'This message is no longer in the party.');
}
function storedNumber(id: string) {
  const value = /^\d{1,16}$/.test(id) ? Number(id) : NaN;
  return Number.isSafeInteger(value) ? value : null;
}

/** Newer than `after`, oldest first. Without a number, the latest ones. `visitors` says who the visitors of a shared link are. */
export async function messagesAfter(id: string, after?: number, visitors?: Map<string, Pick<PartyMessage, 'userId' | 'username'>>): Promise<PartyMessages> {
  const sql = getSql();
  const rows = await sql`SELECT s.number,s.kind,s.sender_id,s.viewer_id,u.username,s.body,s.target,s.media_id,s.second,s.hidden,s.created_at
    FROM synced_messages s LEFT JOIN users u ON u.id=s.sender_id WHERE s.room_id=${id} AND s.number>${after ?? 0}
    ORDER BY CASE WHEN ${after === undefined} THEN -s.number ELSE s.number END LIMIT ${page + 1}`;
  const more = after !== undefined && rows.length > page;
  const taken = rows.slice(0, page);
  if (after === undefined) taken.reverse();
  return {
    messages: taken.filter((row: any) => !row.hidden).map((row: any): PartyMessage => ({
      id: String(row.number), number: Number(row.number), kind: row.kind, userId: row.sender_id, username: row.username, ...visitors?.get(row.viewer_id), body: row.body,
      target: row.target === null ? null : String(row.target), mediaId: row.media_id, second: row.second, createdAt: new Date(row.created_at).toISOString(),
    })),
    last: taken.length ? Number(taken.at(-1)!.number) : after ?? 0,
    more,
  };
}
export async function readMessages(userId: string, id: string, after: string | null): Promise<PartyMessages> {
  await member(userId, id);
  return messagesAfter(id, numberOf(after));
}
export const numberOf = (after: string | null) => after === null ? undefined : v.parse(number, Number(after));

/** The host takes something out of the live chat. It stays stored. */
export async function hideMessage(userId: string, id: string, messageId: string) {
  const room = await authorized(userId, id);
  if (room.host_id !== userId) throw new AppError(403, 'Only the host can remove a message.');
  const stored = storedNumber(messageId);
  if (stored !== null) {
    const [row] = await getSql()`UPDATE synced_messages SET hidden=TRUE WHERE number=${stored} AND room_id=${id} RETURNING number`;
    if (!row) throw new AppError(404, 'This message is no longer in the party.');
  } else if (!isUnstored(id, messageId)) throw new AppError(404, 'This message is no longer in the party.');
  publishRemoval(id, messageId);
  return { hidden: true };
}
/** The host deletes something from their own party for good. One that its sender does not keep only leaves the live chat. */
export async function deleteAsHost(userId: string, id: string, messageId: string) {
  const room = await authorized(userId, id);
  if (room.host_id !== userId) throw new AppError(403, 'Only the host can delete a message.');
  return takeMessage(id, messageId);
}
/** Whether they may was checked before. */
export async function takeMessage(id: string, messageId: string) {
  const stored = storedNumber(messageId);
  if (stored !== null) {
    const [row] = await getSql()`DELETE FROM synced_messages WHERE number=${stored} AND room_id=${id} RETURNING number`;
    if (!row) throw new AppError(404, 'This message is no longer in the party.');
  } else if (!isUnstored(id, messageId)) throw new AppError(404, 'This message is no longer in the party.');
  publishRemoval(id, messageId);
  return { deleted: true };
}
/** Besides the host of its party, only an administrator deletes a stored message. */
export async function deleteMessage(actor: SessionUser | null, messageId: string) {
  requireAdmin(actor, 'people');
  const [row] = await getSql()`DELETE FROM synced_messages WHERE number=${storedNumber(messageId) ?? 0} RETURNING room_id`;
  if (!row) throw new AppError(404, 'Message not found.');
  publishRemoval(row.room_id, messageId);
  return { deleted: true };
}

/** The two-second heartbeat. Only a browser whose line is down names the last number it saw. */
export async function heartbeat(userId: string, id: string, input: unknown): Promise<RoomState & { chat?: PartyMessages }> {
  const { after } = v.parse(v.object({ after: v.optional(number) }), input);
  const room = await roomState(userId, id, input);
  if (after === undefined || !room.participants.some(person => person.userId === userId && person.joined)) return room;
  return { ...room, chat: await messagesAfter(id, after) };
}

/** The newest number a browser that comes back already has. */
export function lastSeen(request: Request) {
  const seen = [request.headers.get('last-event-id'), new URL(request.url).searchParams.get('after')].filter(value => value);
  return seen.length ? Math.max(...seen.map(value => v.parse(number, Number(value)))) : undefined;
}
/** After these checks the line holds no database connection. */
export async function partyEvents(userId: string, id: string, request: Request): Promise<Response> {
  const after = lastSeen(request);
  const line = reserveLine(userId, id);
  try {
    const room = await roomState(userId, id);
    if (room.ended) throw new AppError(409, 'This session has ended.');
    if (!room.participants.some(person => person.userId === userId && person.joined)) throw new AppError(403, 'Join the party first.');
    return openLine(line, await messagesAfter(id, after), request.signal);
  } catch (error) {
    releaseLine(line);
    throw error;
  }
}
