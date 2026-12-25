// What is sent to Coast for each thing the menu can do, and what the classic menu says once that worked.
// Addresses, bodies and words are those of the classic menu, so it saves the same from either.
import type { GameStatus } from '#lib/games/model.js';
import type { WorkList } from '#lib/media/work-actions.js';
import type { ReadingState } from '#lib/reading/model.js';
import { relationshipCommand, type Relationship } from '#lib/ui/relationships.js';

/** `said` is empty where the classic menu says nothing. */
export type Ask = { path: string; body?: unknown; method?: 'PATCH' | 'DELETE'; said: string };
/** What was filled in cannot be right, so it is not sent. */
export class Wrong extends Error {}

/** A day someone picked, which has to be behind them. */
export function before(when: Date, what: string, now = Date.now()) {
  if (!Number.isFinite(when.getTime()) || when.getTime() > now) throw new Wrong(`Choose a valid ${what} date in the past.`);
  return when.toISOString();
}
const whole = (value: number, from: number, to: number) => Number.isSafeInteger(value) && value >= from && value <= to;

// Games. `game` is the version it is about, `round` one time through it.
export type Session = { minutes: number; at: Date; note?: string };
export const games = {
  start: (game: string, { platform, again }: { platform?: string; again: boolean }): Ask => ({ path: `games/${game}/playthroughs`, body: { platform: platform || undefined, repeat: again, status: 'in-progress' }, said: 'Playthrough updated.' }),
  played: (game: string, { round, platform, at }: { round?: string; platform?: string; at?: Date }): Ask => ({ path: `games/${game}/played`, body: { playthroughId: round, platform: platform || undefined, completedAt: at && before(at, 'completion') }, said: 'Marked as played.' }),
  replay: (game: string, { platform, at }: { platform?: string; at?: Date }): Ask => ({ path: `games/${game}/replay`, body: { platform: platform || undefined, startedAt: at && before(at, 'start') }, said: 'Replay started. Earlier playthroughs are kept.' }),
  turn: (round: string, status: GameStatus): Ask => ({ path: `game-playthroughs/${round}`, body: { status }, method: 'PATCH', said: status === 'completed' ? 'Playthrough marked finished.' : 'Playthrough updated.' }),
  progress: (round: string, status: GameStatus, done: number): Ask => {
    if (!(done >= 0 && done <= 100)) throw new Wrong('Enter a percentage from 0 to 100.');
    return { path: `game-playthroughs/${round}`, body: { status, progressPercent: done }, method: 'PATCH', said: 'Playthrough updated.' };
  },
  /** With the same `id` the server keeps it once, however often it is sent. */
  session: (round: string, id: string, { minutes, at, note }: Session): Ask => {
    if (!whole(minutes, 1, 1440)) throw new Wrong('Enter how long you played, from 1 to 1440 minutes.');
    return { path: `game-playthroughs/${round}/sessions`, body: { id, minutesPlayed: minutes, playedAt: before(at, 'play'), note: note || undefined }, said: 'Play session logged.' };
  },
  refresh: (instance: string, externalId: string): Ask => ({ path: 'games/import', body: { instanceId: instance, externalId }, said: 'Metadata refreshed.' }),
};

// Books and comics.
const read = (work: string, body: Record<string, unknown>, said: string): Ask => ({ path: `reading/${work}/progress`, body, said });
export const books = {
  state: (work: string, state: ReadingState) => read(work, { state }, 'Reading updated.'),
  progress: (work: string, { state, page, pages }: { state: ReadingState; page: number; pages?: number }) => {
    if (!whole(page, 0, 1_000_000) || (pages !== undefined && (!whole(pages, 1, 1_000_000) || page > pages))) throw new Wrong('Enter a valid current page and total pages. The current page cannot exceed the total.');
    return read(work, { state, page, totalPages: pages ?? null }, 'Reading progress saved.');
  },
  done: (work: string, at?: Date) => read(work, { state: 'completed', ...(at && { occurredAt: before(at, 'reading') }) }, 'Marked as read.'),
  again: (work: string, at?: Date) => read(work, { state: 'reading', restart: true, page: 0, ...(at && { occurredAt: before(at, 'reading') }) }, 'Reread started.'),
  end: (work: string, reread: string) => read(work, { endReread: reread }, 'Reread ended. Previous progress restored.'),
  unread: (work: string) => read(work, { reset: 'unread' }, 'Marked as unread. Reading history is preserved.'),
  forget: (work: string) => read(work, { reset: 'position' }, 'Reading position reset. Reading history is preserved.'),
};

// Music.
export const music = {
  /** With the same `batch` the server keeps it once, however often it is sent. */
  log: (work: string, batch: string, { album = false, at }: { album?: boolean; at?: Date } = {}): Ask => ({ path: `music/${work}/log`, body: { batchId: batch, ...(at && { occurredAt: before(at, 'listening') }) }, said: album ? 'Album logged.' : 'Listen logged.' }),
  forget: (work: string): Ask => ({ path: `music/${work}/reset-position`, body: {}, said: 'Playback position reset. Listening history is preserved.' }),
};

// Any of them.
export const any = {
  rate: (work: string, value: number | null): Ask => ({ path: 'ratings', body: { mediaId: work, value }, said: value === null ? 'Rating removed.' : `Rated ${value} stars.` }),
  react: (work: string, emoji: string | null): Ask => ({ path: 'social/reactions', body: { targetKind: 'work', targetId: work, emoji }, said: 'Saved.' }),
  keep: (work: string, what: Relationship, on: boolean): Ask => ({ ...relationshipCommand(work, what, on), said: on ? 'Saved to Collection.' : 'Relationship removed. History is preserved.' }),
  /** Out of the list, or in it. A playlist takes it again each time. */
  list: (work: string, { id, playlist, entries }: WorkList): Ask => (entries[0] && !playlist
    ? { path: `lists/${id}/items`, body: { entryId: entries[0].id }, method: 'DELETE', said: 'List updated.' }
    : { path: `lists/${id}/items`, body: { mediaId: work }, said: 'List updated.' }),
  newList: (work: string, name: string): Ask => {
    const called = name.trim();
    if (!called || called.length > 120) throw new Wrong('Enter a name of up to 120 characters.');
    return { path: 'lists', body: { name: called, mediaId: work }, said: `Added to ${called}.` };
  },
  move: (list: string, entry: string, by: -1 | 1): Ask => ({ path: `lists/${list}/move`, body: { entryId: entry, direction: by }, said: 'Entry moved.' }),
  remove: (list: string, entry: string): Ask => ({ path: `lists/${list}/items`, body: { entryId: entry }, method: 'DELETE', said: 'Entry removed.' }),
  background: (work: string, on: boolean): Ask => ({ path: 'profile', body: { action: 'background', mediaId: on ? work : null }, said: on ? 'Profile background set.' : 'Profile background cleared.' }),
  /** `artist`: whose track it is. */
  checkIn: (work: string, artist?: string): Ask => ({ path: 'social/checkins', body: { workId: work, ...(artist && { artistWorkId: artist }) }, said: 'Checked in.' }),
  /** What is said goes by what the server made of it. */
  checkOut: (checkin: string, action: 'finish' | 'cancel'): Ask => ({ path: `social/checkins/${checkin}`, body: { action }, said: '' }),
  recommend: (work: string, friend: string): Ask => ({ path: 'social/recommendations', body: { recipientId: friend, workId: work }, said: '' }),
  plan: (work: string, at: Date, friends?: string[]): Ask => {
    if (!Number.isFinite(at.getTime())) throw new Wrong('Choose a date and time.');
    return { path: 'planning', body: { workId: work, startsAt: at.toISOString(), party: !!friends, friends: friends ?? [] }, said: '' };
  },
  link: (work: string, { from, hours, closes = false }: { from: string; hours: number; closes?: boolean }, reads: boolean): Ask => {
    if (!whole(hours, 1, 24)) throw new Wrong('Choose from 1 to 24 hours.');
    return { path: 'sharing', body: { workId: work, connectionId: from, hours, target: 'website', ...(!reads && { videoCodec: 'h264', autoRevoke: closes, trackProgress: false }) }, said: '' };
  },
  unlink: (share: string): Ask => ({ path: `sharing/${share}`, method: 'DELETE', said: '' }),
  /** `of` is the title, and for a game the time through it. */
  forgetPast: (kind: 'reading' | 'game' | 'music', of: string, id: string): Ask => ({ path: kind === 'game' ? `game-playthroughs/${of}/sessions/${id}` : `${kind}/${of}/history/${id}`, body: {}, method: 'DELETE', said: 'History entry removed. Current progress is preserved.' }),
};
