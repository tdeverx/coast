// What the questions about a title send to Coast, and how what comes back is said. No looks in here, and nothing is asked from here.
import type { JournalEntry } from '#lib/profile/journal.js';
import type { subtitleLanguages, SubtitleResult } from '#lib/playback/subtitles.js';
import type { ShareTarget, VrchatVideoCodec } from '#lib/sharing/vrchat-profile.js';
import type { CollectionTaste, TasteGroup } from '#lib/social/collection-taste.server.js';
import type { PersonalItemMatch } from '#lib/social/taste-personal-match.server.js';
import { mediumForTasteKind } from '#lib/social/taste-profile.js';
import { selectedRuleLabels } from '#lib/social/taste-selected.js';
import { tasteSignalLabel } from '#lib/social/taste.js';
import { displayLabel } from '#lib/ui/labels.js';
import type { Made } from '../badges';
import { fullDay, many, time } from '../../when';

export const heard = (kind: Made) => kind === 'album' || kind === 'track' || kind === 'artist';
export const paged = (kind: Made) => kind === 'book' || kind === 'comic';
/** Made of parts, so its history is that of all of them. */
export const grouped = (kind: Made) => kind === 'series' || kind === 'season' || kind === 'collection';
const filmed = (kind: Made) => kind === 'film' || kind === 'episode';
const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

// Planning. In your own time, not in the server's.
const two = (number: number) => String(number).padStart(2, '0');
export const dayOf = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
const YEAR = 365 * 24 * 60 * 60_000;
/** This evening, or tomorrow's once it is too late for that. */
export function evening(now: Date) {
  const at = new Date(now); at.setHours(20, 30, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return { date: dayOf(at), time: `${two(at.getHours())}:${two(at.getMinutes())}` };
}
export const latest = (now: Date) => dayOf(new Date(+now + YEAR));
/** Something with a party can be planned for these, as the classic menu has it. */
export const partied = (kind: Made) => filmed(kind) || kind === 'track';
/** As many as the server takes along. */
const GUESTS = 20;
/** Why this cannot be planned, before the server says so. */
export function planWrong(at: Date, now: Date, friends: string[]) {
  if (Number.isNaN(+at)) return 'Choose a date and a time.';
  if (at <= now) return 'Choose a time that is still to come.';
  if (+at >= +now + YEAR) return 'Plan within the next year.';
  return friends.length > GUESTS ? `Choose up to ${GUESTS} friends.` : undefined;
}
export const planBody = (workId: string, at: Date, party: boolean, friends: string[]) => ({ workId, startsAt: at.toISOString(), party, friends: party ? friends : [] });

// Links that play without signing in.
/** VRChat only plays films and episodes. Everything else gets a link for a browser. */
export const targetOf = (kind: Made, target: ShareTarget): ShareTarget => (filmed(kind) ? target : 'website');
export type LinkSet = { source: string; hours: string; codec: VrchatVideoCodec; after: boolean; track: boolean; /** They see whose it is. */ signed: boolean; /** Everyone at the same time, from then on, as `20:30`. */ together?: string };
/** The next time a clock says that: later today, or else tomorrow. */
export function nextAt(time: string, now = new Date()) {
  const [hours = 0, minutes = 0] = time.split(':').map(Number), at = new Date(now);
  at.setHours(hours, minutes, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at;
}
/** What a book cannot do is not sent at all. */
export const linkBody = (workId: string, kind: Made, target: ShareTarget, { source, hours, codec, after, track, signed, together }: LinkSet, now = new Date()) => ({
  workId, connectionId: source, hours: Number(hours), target: targetOf(kind, target),
  ...(!paged(kind) && { videoCodec: targetOf(kind, target) === 'vrchat' ? codec : 'h264' as const, autoRevoke: after, trackProgress: filmed(kind) && track }),
  // A screen in VRChat has no page to show any of this on.
  ...(targetOf(kind, target) === 'website' && { page: 'next' as const, signed, ...(together && filmed(kind) && { together: true, startsAt: nextAt(together, now).toISOString() }) }),
});

// What an admin writes over what the providers say.
type Fields = { title?: string | null; overview?: string | null; posterPath?: string | null; backdropPath?: string | null };
export type Edited = { override?: Fields | null; locks?: string[]; snapshots?: { provider: string; updatedAt: string }[] };
export type Written = { name: string; story: string; poster: string; backdrop: string; locks: string[] };
export const writtenOf = ({ override, locks }: Edited): Written => ({ name: override?.title ?? '', story: override?.overview ?? '', poster: override?.posterPath ?? '', backdrop: override?.backdropPath ?? '', locks: locks ?? [] });
/** An empty line goes back to what the providers say. */
export const writtenBody = ({ name, story, poster, backdrop, locks }: Written) => ({ values: { title: name || null, overview: story || null, posterPath: poster || null, backdropPath: backdrop || null }, locks });
export const locked = (locks: string[], what: string, on: boolean) => (on ? [...new Set([...locks, what])] : locks.filter((one) => one !== what));

// How well it fits someone's taste.
export type Match = PersonalItemMatch | CollectionTaste;
type Line = { id: string; label: string; value: string; line?: string };
const rated: Partial<Record<Made, string>> = { film: 'movie', series: 'show', volume: 'comic' };
export const groupOf = (kind: Made): TasteGroup | undefined => (kind === 'collection' ? 'collection' : kind === 'volume' ? 'reading-group' : undefined);
export function tastePath(id: string, kind: Made, admin: boolean) {
  const query = new URLSearchParams({ workId: id.replace(/^reading-group:/, '') }), group = groupOf(kind);
  if (group) query.set('group', group);
  if (!admin) query.set('breakdown', 'true');
  return `${admin ? 'admin/taste-score' : 'profile/taste-match'}?${query}`;
}
const round = (value: number) => Math.round(value * 10) / 10;
const points = (value: number) => { const much = round(value); return `${much > 0 ? '+' : much < 0 ? '−' : ''}${Math.abs(much).toLocaleString('en-GB')}`; };
/** What the score adds up from, from where it starts to where it ends. */
export function partsOf(match: Match, kind: Made): Line[] {
  if (match.score === null) return [];
  if ('members' in match) {
    const { breakdown } = match;
    return !breakdown ? [] : [
      { id: 'average', label: 'Average of scored titles', value: breakdown.average === null ? '—' : `${round(breakdown.average)}%` },
      ...(kind === 'collection' ? [{ id: 'bonus', label: 'What you watched of it', value: points(breakdown.bonus), line: many(breakdown.watched, 'title') }] : []),
    ];
  }
  const moves = match.reasons?.filter(reason => reason.points !== undefined && Math.abs(reason.points) >= .05);
  if (moves?.length) {
    // Use tenths throughout, so the displayed numbers sum exactly even
    // after the scale and several individually rounded contributions.
    const changes = moves.map(move => Math.round(move.points! * 10));
    const base = (match.score * 10 - changes.reduce((sum, n) => sum + n, 0)) / 10;
    return [
      { id: 'base', label: 'Starts at', value: `${base}%`, line: match.reason || undefined },
      ...moves.map(({ key, short, line }, i) => ({ id: key!, label: short, line, value: points(changes[i]! / 10) })),
    ];
  }
  const medium = mediumForTasteKind(rated[kind] ?? kind);
  return [
    ...(match.base == null ? [] : [{ id: 'base', label: 'Starts at', value: `${round(match.base)}%`, line: match.reason || undefined }]),
    ...match.signals.map(({ id, dimension, name, groupExample, contribution, works, rated, affinity }) => {
      const family = dimension === 'combination' ? 'Combination' : dimension === 'creators' ? 'Creators' : tasteSignalLabel(dimension, medium);
      return { id: `${dimension} ${id} ${groupExample ?? ''}`, label: groupExample ? `${family} overall` : name, value: points(contribution), line: join([family, many(works, 'title'), `${rated} rated`, `${Math.round(affinity)}% affinity`, groupExample && `Strongest: ${groupExample}`]) };
    }),
    ...(match.native != null && match.rule && match.rule !== 'personal' ? [{ id: 'native', label: 'Before adjustment', value: `${match.native}%`, line: `Then: ${selectedRuleLabels[match.rule]}` }] : []),
    ...(match.learned != null && match.learned !== match.score ? [{ id: 'said', label: 'What you said', value: points(match.score - match.learned) }] : []),
  ];
}
/** What it was made from, for an admin. */
export function madeFrom(match: Match): Line[] {
  if ('members' in match) return [{ id: 'members', label: 'Titles compared', value: `${match.members.matched} of ${match.members.sampled}`, line: match.members.sampled < match.members.total ? `Picked from ${match.members.total}` : undefined }];
  return match.score === null ? [] : [{ id: 'sure', label: 'How sure', value: `${match.confidence}%` }];
}
/** The titles a collection was looked at by. */
export const sampledOf = (match: Match): Line[] => ('members' in match ? match.breakdown?.titles ?? [] : []).map(({ id, title, score, confidence }) => ({ id, label: title, value: score === null ? 'No match' : `${score}%`, line: confidence === null ? undefined : `${confidence}% sure` }));
/** Why there is no score. */
export function unscored(match: Match | null, kind: Made) {
  if (match && 'pending' in match && match.pending) return 'Your taste profile is being prepared.';
  return groupOf(kind) ? 'Coast needs enough history to match at least two titles and half of what it looks at.' : 'Coast needs more in common between this title and what you watch, play, read and listen to.';
}

// Every time it was watched, read, listened to or played.
export type Past = { id: string; what: string; when?: string; note?: string; from?: string };
export type PastPage = { items: Past[]; page: number; pages: number };
export type PastKind = 'screen' | 'music' | 'reading' | 'game';
export const pastKind = (kind: Made): PastKind | undefined => (heard(kind) ? 'music' : paged(kind) ? 'reading' : kind === 'game' ? 'game' : kind === 'volume' ? undefined : 'screen');
type Paged = { page: number; pages: number };
export type Screened = Paged & { items: Pick<JournalEntry, 'eventId' | 'title' | 'kind' | 'seasonNumber' | 'episodeNumber' | 'action' | 'positionSeconds' | 'dateKnown' | 'watchedAt' | 'source' | 'rewatched'>[] };
export type Listened = Paged & { items: { id: string; title: string; occurredAt: string; dateKnown: boolean; source: string }[] };
export type Opened = Paged & { items: { id: string; state: string; page: number; totalPages: number | null; occurredAt: string }[] };
export type Played = Paged & { sessions: { id: string; minutesPlayed: number; playedAt: string; note: string | null }[] };
const sourced = (source: string) => (source === 'playback' || source === 'mix' || source.startsWith('coast') ? 'Coast' : source === 'trakt' || source === 'jellyfin' ? displayLabel(source) : 'Imported');
/** `whole`: it is made of parts, so each line says which one it was. */
export const screened = ({ items, page, pages }: Screened, whole: boolean): PastPage => ({ page, pages, items: items.map((one) => {
  const did = one.action === 'unwatch' ? 'Marked as not watched' : one.action === 'progress' ? `Progress${one.positionSeconds == null ? '' : ` · ${Math.floor(one.positionSeconds / 60)} min`}` : one.rewatched ? 'Watched again' : 'Watched';
  const which = one.kind === 'episode' && one.seasonNumber != null && one.episodeNumber != null && `Season ${one.seasonNumber}, episode ${one.episodeNumber}`;
  return { id: one.eventId, what: whole ? one.title : did, when: one.dateKnown === false ? undefined : one.watchedAt, from: sourced(one.source), note: whole ? join([which, did]) : undefined };
}) });
export const listened = ({ items, page, pages }: Listened): PastPage => ({ page, pages, items: items.map((one) => ({ id: one.id, what: one.title, when: one.dateKnown ? one.occurredAt : undefined, from: displayLabel(one.source) })) });
export const opened = ({ items, page, pages }: Opened): PastPage => ({ page, pages, items: items.map((one) => ({ id: one.id, what: join([displayLabel(one.state), !!one.page && `Page ${one.page}${one.totalPages ? ` of ${one.totalPages}` : ''}`]), when: one.occurredAt })) });
export const played = ({ sessions, page, pages }: Played): PastPage => ({ page, pages, items: sessions.map((one) => ({ id: one.id, what: `${one.minutesPlayed} minutes played`, when: one.playedAt, note: one.note ?? undefined })) });
export const pastLine = ({ when, from, note }: Past) => join([when ? `${fullDay(when, 'short')}, ${time(when)}` : 'Date unknown', from, note]);
/** Where entries are taken out, and what goes along. What was watched goes in one, so all of it does or none. The rest goes one by one. `before` is when the server read the history: it refuses when that changed. */
export function removalsOf(kind: PastKind, target: string, entries: string[], before: string): { path: string; body: object }[] {
  if (kind === 'screen') return [{ path: `media/${target}/history`, body: { eventIds: entries, all: false, excludedIds: [], expectedCount: entries.length, before } }];
  return entries.map((entry) => ({ path: kind === 'game' ? `game-playthroughs/${target}/sessions/${entry}` : `${kind}/${target}/history/${entry}`, body: {} }));
}
export type Removed = { removed?: number | boolean; queued?: number };
export const removedSays = (kind: PastKind, { removed, queued }: Removed) => (kind === 'screen' ? `Removed ${many(Number(removed ?? 0), 'entry', 'entries')} from history.${queued ? ' Connected-service updates queued.' : ''}` : `${Number(removed) > 1 ? `${removed} history entries` : 'History entry'} removed. Current progress is preserved.`);

// Subtitles that are not there yet.
type Language = (typeof subtitleLanguages)[number];
/** Which version of a film it is about. */
export type Edition = { edition?: string; editionName?: string };
export const subtitlesPath = (id: string, edition: Edition) => `media/${id}/subtitles?${new URLSearchParams(Object.entries(edition).filter((one): one is [string, string] => one[1] !== undefined))}`;
export const ordered = (all: Language[], preferred?: string) => [...all.filter(({ code }) => code === preferred), ...all.filter(({ code }) => code !== preferred)];
export const narrowed = (all: SubtitleResult[], { name, exact, spoken }: { name: string; exact: boolean; spoken: boolean }) => all.filter((one) => (!exact || one.exact) && (!spoken || !one.forced) && one.name.toLowerCase().includes(name.trim().toLowerCase()));
export const subtitleLine = ({ format, exact, sdh, forced, translated, downloads }: SubtitleResult) => join([format?.toUpperCase(), exact && 'Exact match', sdh && 'SDH', forced && 'Forced', translated && 'Machine translated', !!downloads && `${downloads.toLocaleString('en-GB')} downloads`]);
