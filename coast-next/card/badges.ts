// What Coast knows about a title that is worth a badge, and which of it stands where. No looks in here, those are the card's.
import type { CardBadge, Corners, Face, IconName } from '../../coastal';

/** What is different for you, or now. Everything that is always true of a title is on its page, or in the line under the card. */
export type Facts = {
  /** Your own rating, 0.5 to 5. */
  rating?: number;
  /** How well it fits your taste, 0 to 100. */
  match?: number;
  /** Friends who watched, played or read it. */
  friends?: Face[];
  /** Minutes left, once you have started. */
  left?: number;
  /** Episodes that are out and that you have not seen, once you have started. */
  behind?: number;
  request?: 'asked' | 'coming' | 'ready' | 'declined';
  /** The day it came into the library. */
  added?: Date;
  /** The day it comes out, while that is still ahead. */
  comes?: Date;
  watched?: boolean;
  saved?: boolean;
  /** The brightest colour in its picture. */
  colour?: string;
};
export type BadgeId = 'request' | 'comes' | 'new' | 'left' | 'behind' | 'rating' | 'match' | 'friends' | 'watched' | 'saved';
export type Kind = 'film' | 'series' | 'episode' | 'album';

/** What can be done with a title goes by this. Not all of them have a card of their own yet. */
export type Made = Kind | 'season' | 'collection' | 'track' | 'artist' | 'book' | 'comic' | 'volume' | 'game';

/** All there are, as someone picks them. */
export const badges: { id: BadgeId; label: string; icon: IconName; on: Kind[] }[] = [
  { id: 'request', label: 'Your request', icon: 'download', on: ['film', 'series', 'album'] },
  { id: 'comes', label: 'Release date', icon: 'calendar', on: ['film', 'series', 'episode', 'album'] },
  { id: 'new', label: 'New', icon: 'plus', on: ['film', 'series', 'episode', 'album'] },
  { id: 'left', label: 'Time left', icon: 'clock', on: ['film', 'episode'] },
  { id: 'behind', label: 'Episodes to go', icon: 'layers', on: ['series'] },
  { id: 'rating', label: 'Your rating', icon: 'star', on: ['film', 'series', 'episode', 'album'] },
  { id: 'match', label: 'Taste match', icon: 'sparkle', on: ['film', 'series', 'album'] },
  { id: 'friends', label: 'Friends', icon: 'friends', on: ['film', 'series', 'episode', 'album'] },
  { id: 'watched', label: 'Watched', icon: 'check', on: ['film', 'series', 'episode'] },
  { id: 'saved', label: 'Kept for later', icon: 'bookmark', on: ['film', 'series', 'album'] },
];
export const kinds: { id: Kind; label: string }[] = [{ id: 'film', label: 'Films' }, { id: 'series', label: 'Series' }, { id: 'episode', label: 'Episodes' }, { id: 'album', label: 'Albums' }];
export const signs: Record<Kind, IconName> = { film: 'film', series: 'party', episode: 'play', album: 'headphones' };

/** Where they stand until someone moves them. What is off is still there to pick. */
export const standard: Record<Kind, Corners> = {
  film: { 'top-left': ['request', 'comes', 'left'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  series: { 'top-left': ['request', 'comes', 'behind'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  episode: { 'top-left': ['comes'], 'bottom-left': ['left', 'rating'], 'bottom-right': ['friends'] },
  album: { 'top-left': ['request', 'comes'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
};

/** A match under this says little, so it is not said. From the other one on it is one for you. */
const MATCH = { some: 60, yours: 80 };
/** For this long it is new. */
const NEW = 14 * 24 * 60 * 60_000;
/** Within a year the day and the month say enough. */
const YEAR = 360 * 24 * 60 * 60_000;
const requests: Record<NonNullable<Facts['request']>, Omit<CardBadge, 'id'>> = {
  asked: { label: 'Requested', icon: 'clock' },
  coming: { label: 'On its way', icon: 'download' },
  ready: { label: 'Ready', icon: 'checkCircle', tone: 'success' },
  declined: { label: 'Declined', icon: 'closeCircle', tone: 'danger' },
};
export const long = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** It is in the library: it is out, and not something that still has to come. */
export const hereOf = ({ request, comes }: Facts, now = new Date()) => (!request || request === 'ready') && !(comes && comes > now);

/** Everything there is to say about it, whether or not it has a corner. */
export function badgesOf({ rating, match = 0, friends, left, behind, request, added, comes, watched, saved, colour }: Facts, now = new Date()): (CardBadge & { id: BadgeId })[] {
  const all: (CardBadge & { id: BadgeId } | false | undefined)[] = [
    request && { id: 'request', bare: 'tight', ...requests[request] },
    comes && comes > now && { id: 'comes', icon: 'calendar', label: comes.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: +comes - +now < YEAR ? undefined : 'numeric' }) },
    added && added <= now && +now - +added < NEW && { id: 'new', label: 'New' },
    !!left && { id: 'left', label: `${long(left)} left` },
    !!behind && { id: 'behind', label: `${behind} to go` },
    !!rating && { id: 'rating', icon: 'star', on: true, label: String(rating) },
    match >= MATCH.some && (match >= MATCH.yours ? { id: 'match', icon: 'sparkle', label: 'For you', bare: 'tight', lit: true, colour } : { id: 'match', icon: 'sparkle', label: `${match}%` }),
    !!friends?.length && { id: 'friends', label: and(friends.map(({ name }) => name)), faces: friends },
    watched && { id: 'watched', icon: 'check', label: 'Watched', bare: true },
    saved && { id: 'saved', icon: 'bookmark', on: true, label: 'Kept for later', bare: true },
  ];
  return all.filter((one) => !!one);
}

/** What a line in a list says about it, where there is room for one: what waits for you before what may be something for you. Whatever only repeats what you did is left out. */
const lines: BadgeId[] = ['request', 'comes', 'new', 'behind', 'left', 'match'];
export function lineBadge(facts: Facts, now = new Date()) {
  const all = badgesOf({ ...facts, match: (facts.match ?? 0) < MATCH.yours ? 0 : facts.match }, now);
  return lines.map((id) => all.find((badge) => badge.id === id)).find(Boolean);
}
