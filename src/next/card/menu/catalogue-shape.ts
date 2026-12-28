// What the server says about a game, a book, a comic or music, in the shape the menu of a title reads.
import type { GameStatus } from '#lib/games/model.js';
import type { ReadingState } from '#lib/reading/model.js';
import type { GameActionState, WorkActionState } from '#lib/media/work-actions.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { displayLabel } from '#lib/ui/labels.js';
import { readingVolumeId } from '#lib/ui/pages/detail.js';
import type { CatalogueKind, Thing } from './catalogue-offers';

export type RoundState = 'planned' | 'playing' | 'paused' | 'done' | 'dropped';
export type Reading = 'planned' | 'reading' | 'paused' | 'done' | 'dropped';
/** One time through a game. */
export type Round = { id: string; platform: string; state: RoundState; done: number; since?: Date; again?: boolean };
/** One time it was read, listened to or played. Without `when` nobody knows the day. */
export type Past = { id: string; what: string; when?: Date; from?: string; note?: string };
export type Edition = { id: string; label: string; line?: string };
export type CheckedIn = { id: string; /** What it is about: of an artist that is a track. */ workId: string; what?: string; /** Can be finished by hand. */ manual: boolean; until: Date };
/** Everything the menu shows of it. */
export type CatalogueNow = {
  rating?: number; saved: boolean; collected: boolean; liked: boolean; queued: boolean; reaction?: string;
  watched?: boolean; last?: Date; again?: Date; /** Playing or reading it again, also when the day is not known. */ replaying: boolean; hidden: boolean; paused: boolean;
  rounds: Round[]; round?: string; platform?: string; edition?: string;
  page?: number; pages?: number; reading?: Reading; /** Something is open in the reader, so it goes on from there. */ bookmark: boolean;
  unknown: boolean; checkedIn?: CheckedIn; past?: Past[];
};

const rounds: Record<GameStatus, RoundState> = { planned: 'planned', 'in-progress': 'playing', paused: 'paused', completed: 'done', dropped: 'dropped' };
const readings: Record<ReadingState, Reading> = { planned: 'planned', reading: 'reading', paused: 'paused', completed: 'done', dropped: 'dropped' };
const back = <Key extends string, Value extends string>(map: Record<Key, Value>) => Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key])) as Record<Value, Key>;
/** The server's word for it. */
export const statusOf = back(rounds), readingStateOf = back(readings);
export const readingSays: Record<Reading, string> = { planned: 'Planned', reading: 'Reading', paused: 'Paused', done: 'Finished', dropped: 'Dropped' };
export const roundSays: Record<RoundState, string> = { planned: 'Planned', playing: 'Playing', paused: 'Paused', done: 'Finished', dropped: 'Dropped' };

const made: Partial<Record<string, CatalogueKind>> = { game: 'game', book: 'book', comic: 'comic', album: 'album', track: 'track', artist: 'artist' };
/** The title behind a card. Nothing for what is watched, which has a menu of its own, nor for an audiobook that is no book Coast knows. */
export function thingOf(item: ShelfItem): Thing | undefined {
  if (!('href' in item) || !item.href || item.listens && !item.workId) return undefined;
  const kind = readingVolumeId(item) ? 'volume' : made[item.kind], { id, title: name, workId, connectionId, available, href } = item;
  return kind && { id, kind, name, workId, connectionId, available, href };
}
const queried = (href: string, values: Record<string, string>) => { const url = new URL(href, 'http://coast'); for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value); return url.pathname + url.search; };
/** The pages the menu leads to. */
export const pagesOf = ({ kind, workId, href = '' }: Thing) => ({
  issues: kind === 'volume' ? queried(href, { section: 'issues' }) : undefined,
  history: queried(kind !== 'volume' && workId ? `/media/${workId}` : href, { section: 'activity', relationship: 'consumed' }),
});

/** A time through a game, as the list has it. */
export type RoundRow = { id: string; platform: string | null; status: GameStatus; progressPercent: number; createdAt: string };
export type RoundRows = { items: RoundRow[]; hasMore: boolean };
type Version = { id: string; title: string; platforms: string[]; releaseDate?: string | null; variantKind?: string | null; catalogueFacts?: { editionTitle?: string } };
/** What the menu needs of a game's page. */
export type GameDetail = {
  id: string; releaseDate?: string | null; selectedVersionId: string; selectedVersion: Version; versions: Version[];
  catalogueFacts?: { releaseDates?: { date?: string; platform?: string }[] };
  identities?: { provider: string; externalId: string }[];
  playthroughs: { id: string; repeat: boolean; startedAt: string | null; completedAt: string | null }[];
};

/** Its versions, the one it is about first called so. */
export const editionsOf = ({ id, versions }: GameDetail): Edition[] => versions.map((one) => ({
  id: one.id, line: one.platforms.join(' · ') || undefined,
  label: one.variantKind === 'playtest' ? 'Playtest' : one.catalogueFacts?.editionTitle ?? (one.id === id ? 'Original' : one.title),
}));
const first = (all: string[], one?: string | null) => (one ? [one, ...all.filter((other) => other !== one)] : all);
/** The day it came out on one platform, or at all. */
const releaseOf = (detail: GameDetail | undefined, platform?: string) => detail && (detail.catalogueFacts?.releaseDates?.find((one) => one.platform === platform)?.date ?? detail.selectedVersion.releaseDate ?? detail.releaseDate);
/** The game the menu is about, once someone chose a version or a platform. The first platform is the one that is meant. */
export function gameOf(base: GameActionState | null | undefined, detail: GameDetail | undefined, { edition, platform }: { edition?: string; platform?: string } = {}): GameActionState | null {
  let game = base ?? null;
  if (edition && detail?.selectedVersionId === edition) {
    const playthrough = base?.gameId === edition ? base.playthrough : null, platforms = first(detail.selectedVersion.platforms, playthrough?.platform);
    game = { gameId: edition, releaseDate: releaseOf(detail, platforms[0]), platforms, playthrough };
  }
  return game && platform ? { ...game, releaseDate: releaseOf(detail, platform) ?? game.releaseDate, platforms: first(game.platforms, platform) } : game;
}

/** Every time through it that is known, the newest first. How the one it is about stands is newer than the list. */
export function roundsOf(rows: RoundRow[], game: GameActionState | null, detail?: GameDetail): Round[] {
  const now = game?.playthrough;
  const all: Round[] = rows.map(({ id, platform, status, progressPercent, createdAt }) => ({ id, platform: platform || 'Playthrough', state: rounds[status], done: progressPercent, since: new Date(createdAt), again: detail?.playthroughs.find((one) => one.id === id)?.repeat }));
  if (!now) return all;
  const one = { id: now.id, platform: now.platform || 'Playthrough', state: rounds[now.status], done: now.progressPercent, again: now.repeat };
  return all.some(({ id }) => id === now.id) ? all.map((round) => (round.id === now.id ? { ...round, ...one } : round)) : [one, ...all];
}

/** What else was read, each only once someone asked for it. */
export type Rest = { unknown?: boolean; rows?: RoundRow[]; detail?: GameDetail; edition?: string; platform?: string; reaction?: string; past?: Past[]; checkedInTo?: string; reread?: { startedAt: string | null; completedAt: string | null } | null };
const date = (text?: string | null) => (text ? new Date(text) : undefined);
export function nowOf(state: WorkActionState | undefined, { unknown = false, rows = [], detail, edition, platform, reaction, past, checkedInTo, reread }: Rest = {}): CatalogueNow {
  const has = (what: string) => !!state?.reasons.some(({ relationship, origin }) => origin === 'direct' && relationship === what);
  const game = gameOf(state?.game, detail, { edition, platform }), all = roundsOf(rows, game, detail), reading = state?.reading ?? undefined, active = state?.activeCheckin;
  const round = all.find(({ id }) => id === game?.playthrough?.id), at = detail?.playthroughs.find(({ id }) => id === round?.id);
  const replaying = game ? !!round?.again && round.state !== 'done' && round.state !== 'dropped' : !!reading?.rereadId;
  const finished = detail?.playthroughs.map(({ completedAt }) => completedAt ?? '').sort().at(-1);
  return {
    rating: state?.rating ?? undefined, saved: has('watchlist'), collected: has('collected'), liked: has('favourite'), queued: !!state?.queued, reaction,
    // A reread starts from a book you had finished.
    watched: state && (game ? all.some(({ state }) => state === 'done') : reading ? reading.state === 'completed' || replaying : undefined),
    last: date(game ? finished : reread?.completedAt) ?? past?.reduce<Date | undefined>((last, { when }) => (state?.game || reading || !when || (last && last > when) ? last : when), undefined),
    again: replaying ? date(game ? at?.startedAt : reread?.startedAt) : undefined, replaying,
    hidden: round?.state === 'dropped' || reading?.state === 'dropped', paused: round?.state === 'paused' || reading?.state === 'paused',
    rounds: all, round: round?.id, platform: game?.platforms[0], edition: edition ?? game?.gameId ?? detail?.selectedVersionId,
    page: reading?.page, pages: reading?.totalPages ?? undefined, reading: reading && readings[reading.state], bookmark: !!reading?.hasBookmark,
    unknown, past, checkedIn: active ? { id: active.id, workId: active.workId, what: checkedInTo, manual: active.mode === 'manual', until: new Date(active.expiresAt) } : undefined,
  };
}

export type ReadingRow = { id: string; state: ReadingState; page: number; totalPages: number | null; occurredAt: string };
export type SessionRow = { id: string; minutesPlayed: number; playedAt: string; note: string | null };
export type ListenRow = { id: string; title: string; occurredAt: string; dateKnown?: boolean; source?: string };
export const pastOfReading = ({ id, state, page, totalPages, occurredAt }: ReadingRow): Past => ({ id, what: `${readingSays[readings[state]]}${page ? ` · Page ${page}${totalPages ? ` of ${totalPages}` : ''}` : ''}`, when: new Date(occurredAt) });
export const pastOfSession = ({ id, minutesPlayed, playedAt, note }: SessionRow): Past => ({ id, what: `${minutesPlayed} minutes played`, when: new Date(playedAt), note: note ?? undefined });
export const pastOfListen = ({ id, title, occurredAt, dateKnown, source }: ListenRow): Past => ({ id, what: title, when: dateKnown === false ? undefined : new Date(occurredAt), from: source && displayLabel(source) });
