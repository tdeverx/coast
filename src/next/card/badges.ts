// What Coast knows about a title that is worth a badge, and which of it stands where. No looks in here, those are the card's.
import type { CardBadge, Corners, Face, IconName } from 'coastal';
import type { CardFacts } from '#lib/card-facts.js';
import type { CardBadgeId, CardKind } from '#lib/card-places.js';

/** What is different for you, or now. Everything that is always true of a title is on its page, or in the line under the card. */
export type Facts = {
  /** Your own rating, 0.5 to 5. */
  rating?: number;
  /** How well it fits your taste, 0 to 100. */
  match?: number;
  /** Friends who watched, played or read it. */
  friends?: Face[];
  /** How many those are in all. Only the first few come with a face. */
  friendly?: number;
  /** Minutes left, once you have started. */
  left?: number;
  /** How far you are in it, from 0 to 1. */
  share?: number;
  /** Minutes it still takes from where you are, also when that is its start. Only for what can be played now. */
  takes?: number;
  /** Episodes that are out and that you have not seen, once you have started. */
  behind?: number;
  /** How many of its episodes or movies you have seen. */
  seen?: { done: number; of: number };
  request?: 'asked' | 'coming' | 'ready' | 'declined';
  /** The day it comes out, while that is still ahead. */
  comes?: Date;
  watched?: boolean;
  saved?: boolean;
  /** The brightest colour in its picture. */
  colour?: string;
  /** Your player is on it, or on a part of it. */
  playing?: boolean;
  /** Whose party has it on, that you are asked to. */
  party?: string;
  /** What Coast looked up because its badge has a place. */
  told?: CardFacts;
};
export type BadgeId = CardBadgeId;
export type Kind = CardKind;

/** What can be done with a title goes by this. Not all of them have a card of their own yet. */
export type Made = Kind | 'season' | 'collection' | 'track' | 'artist' | 'comic' | 'volume';

type Tone = NonNullable<CardBadge['tone']>;
/** In colour its icon has that of its `tone`. */
type One = { id: BadgeId; label: string; icon: IconName; group: 'How far you are' | 'When' | 'Yours' | 'Other people' | 'Good to know'; on: Kind[]; tone?: Tone; /** In colour until someone turns that off. */ coloured?: true };
const screen: Kind[] = ['film', 'series', 'episode'], all: Kind[] = ['film', 'series', 'episode', 'album', 'book', 'game'], most: Kind[] = ['film', 'series', 'album', 'book', 'game'];
/** All there are, as someone picks them. */
export const badges: One[] = [
  { id: 'left', label: 'Time left', icon: 'clock', group: 'How far you are', on: ['film', 'episode'], tone: 'success' },
  { id: 'behind', label: 'Episodes to go', icon: 'layers', group: 'How far you are', on: ['series'], tone: 'success' },
  { id: 'seen', label: 'How many you have seen', icon: 'layers', group: 'How far you are', on: ['film', 'series'], tone: 'success' },
  { id: 'page', label: 'Page', icon: 'book', group: 'How far you are', on: ['book'], tone: 'success' },
  { id: 'trophies', label: 'Achievements', icon: 'trophy', group: 'How far you are', on: ['game'], tone: 'warning' },
  { id: 'nearly', label: 'Nearly all achievements', icon: 'trophy', group: 'How far you are', on: ['game'], tone: 'warning' },
  { id: 'unheard', label: 'Tracks you never played', icon: 'headphones', group: 'How far you are', on: ['album'], tone: 'info' },
  { id: 'watched', label: 'Watched', icon: 'check', group: 'How far you are', on: screen, tone: 'success' },
  { id: 'stopped', label: 'When you stopped', icon: 'pause', group: 'How far you are', on: screen, tone: 'warning' },
  { id: 'comes', label: 'Release date', icon: 'calendar', group: 'When', on: all, tone: 'info' },
  { id: 'soon', label: 'Out this week', icon: 'hourglass', group: 'When', on: all, tone: 'info' },
  { id: 'new', label: 'New episodes', icon: 'layers', group: 'When', on: ['series'], tone: 'info', coloured: true },
  { id: 'back', label: 'When it comes back', icon: 'calendar', group: 'When', on: ['series'], tone: 'info' },
  { id: 'ends', label: 'When it ends', icon: 'clock', group: 'When', on: ['film', 'episode'], tone: 'info' },
  { id: 'planned', label: 'Your plan', icon: 'calendar', group: 'When', on: all, tone: 'info' },
  { id: 'rating', label: 'Your rating', icon: 'star', group: 'Yours', on: all, tone: 'warning' },
  { id: 'match', label: 'Taste match', icon: 'heart', group: 'Yours', on: most, tone: 'danger' },
  { id: 'saved', label: 'Kept for later', icon: 'bookmark', group: 'Yours', on: most, tone: 'info' },
  { id: 'request', label: 'Your request', icon: 'download', group: 'Yours', on: most, tone: 'success', coloured: true },
  { id: 'playing', label: 'Playing now', icon: 'play', group: 'Yours', on: [...screen, 'album'], tone: 'success' },
  { id: 'repeat', label: 'On repeat', icon: 'replay', group: 'Yours', on: ['album'], tone: 'success' },
  { id: 'friends', label: 'Friends', icon: 'friends', group: 'Other people', on: all },
  { id: 'ahead', label: 'Friend ahead', icon: 'rising', group: 'Other people', on: ['series'], tone: 'success' },
  { id: 'wanted', label: 'Friends want it too', icon: 'bookmark', group: 'Other people', on: [...screen, 'album'], tone: 'info' },
  { id: 'popular', label: 'Popular with friends', icon: 'fire', group: 'Other people', on: most, tone: 'warning' },
  { id: 'join', label: 'Party to join', icon: 'party', group: 'Other people', on: screen, tone: 'info', coloured: true },
  { id: 'notes', label: 'Messages from your parties', icon: 'chat', group: 'Other people', on: ['film', 'episode'], tone: 'info' },
  { id: 'subtitles', label: 'No subtitles', icon: 'translate', group: 'Good to know', on: ['film', 'episode'], tone: 'warning', coloured: true },
  { id: 'gaps', label: 'What is missing', icon: 'puzzle', group: 'Good to know', on: ['film', 'series'], tone: 'warning', coloured: true },
  { id: 'finale', label: 'Finale', icon: 'flag', group: 'Good to know', on: ['episode'], tone: 'warning' },
];
export const kinds: { id: Kind; label: string }[] = [{ id: 'film', label: 'Movies' }, { id: 'series', label: 'Shows' }, { id: 'episode', label: 'Episodes' }, { id: 'album', label: 'Albums' }, { id: 'book', label: 'Books and comics' }, { id: 'game', label: 'Games' }];
/** The ones this server has. Books, comics and games are switched on by whoever runs it. */
export const kindsOf = (has: { experimentalBooks?: boolean; experimentalComics?: boolean; experimentalGaming?: boolean }) => kinds.filter(({ id }) => (id === 'book' ? has.experimentalBooks || has.experimentalComics : id !== 'game' || has.experimentalGaming));
export const signs: Record<Kind, IconName> = { film: 'film', series: 'tv', episode: 'play', album: 'headphones', book: 'book', game: 'gamepad' };
const listed = new Map(badges.map((one) => [one.id, one]));
/** Whether it is in colour until someone says otherwise. */
export const colouredAtFirst = (id: BadgeId) => !!listed.get(id)?.coloured;

/** Where they stand until someone moves them. What is off is still there to pick. */
export const standard: Record<Kind, Corners> = {
  film: { 'top-left': ['request', 'comes', 'left'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  series: { 'top-left': ['request', 'comes', 'behind'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  episode: { 'top-left': ['comes'], 'bottom-left': ['left', 'rating'], 'bottom-right': ['friends'] },
  album: { 'top-left': ['request', 'comes'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  book: { 'top-left': ['request', 'comes'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
  game: { 'top-left': ['request', 'comes'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] },
};

/** A match under this says little, so it is not said. From the other one on it is one for you. */
const MATCH = { some: 60, yours: 80 };
/** Within a year the day and the month say enough. */
const DAY = 24 * 60 * 60_000, YEAR = 360 * DAY, WEEK = 7;
/** So few to go is nearly all. */
const FEW = 3;
const requests: Record<NonNullable<Facts['request']>, Omit<CardBadge, 'id'>> = {
  asked: { label: 'Requested', icon: 'clock' },
  coming: { label: 'On its way', icon: 'download' },
  ready: { label: 'Ready', icon: 'checkCircle', tone: 'success' },
  declined: { label: 'Declined', icon: 'closeCircle', tone: 'danger' },
};
export const long = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
/** All of them by name, or the first few and how many more. */
const andMore = (names: string[], all = names.length) => (all > names.length ? `${names.join(', ')} and ${all - names.length} more` : and(names));
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** It is in the library: it is out, and not something that still has to come. */
export const hereOf = ({ request, comes }: Facts, now = new Date()) => (!request || request === 'ready') && !(comes && comes > now);

/** Made once: `toLocaleTimeString` makes one anew for each card. */
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const time = (date: Date) => clock.format(date);
const hour = (date: Date) => date.getHours() + date.getMinutes() / 60;
/** Midnights in between. */
const nights = (from: Date, to: Date) => Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY);
const month = (date: Date, now: Date) => (Math.abs(+date - +now) < YEAR - 30 * DAY ? date.toLocaleDateString('en-GB', { month: 'long' }) : String(date.getFullYear()));
const dayOf = (date: Date, now: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: Math.abs(+date - +now) < YEAR ? undefined : 'numeric' });
/** The day when it is near enough to be named by its weekday, else the date. */
const planOf = (at: Date, now: Date) => { const away = nights(now, at); return `${away < 1 ? 'Today' : away === 1 ? 'Tomorrow' : away < WEEK ? at.toLocaleDateString('en-GB', { weekday: 'long' }) : dayOf(at, now)} ${time(at)}`; };
const back = (at: Date, now: Date) => `Back ${nights(now, at) < 31 ? dayOf(at, now) : `in ${month(at, now)}`}`;

/** Everything there is to say about it, whether or not it has a corner. `coloured` says which of them someone wants in colour. */
export function badgesOf({ rating, match = 0, friends, friendly, left, share = 0, takes, behind, seen, request, comes, watched, saved, colour, playing, party, told = {} }: Facts, now = new Date(), coloured: (id: BadgeId) => boolean = colouredAtFirst): (CardBadge & { id: BadgeId })[] {
  const { trophies, page, fresh, ahead, planned, notes, wanted, popular, silent, finale, gaps, stopped, back: next, repeat, unheard } = told;
  const away = comes && comes > now ? nights(now, comes) : 0, ends = takes ? new Date(+now + takes * 60_000) : undefined, plan = planned ? new Date(planned) : undefined, open = trophies ? trophies.of - trophies.got : 0;
  const all: (CardBadge & { id: BadgeId } | false | undefined)[] = [
    request && { id: 'request', bare: 'tight', ...requests[request] },
    comes && comes > now && { id: 'comes', icon: 'calendar', label: dayOf(comes, now) },
    !!left && { id: 'left', sign: { value: share }, label: `${long(left)} left` },
    !!behind && { id: 'behind', sign: seen && { as: 'parts', value: seen.done, of: seen.of }, label: `${behind} to go` },
    !!rating && { id: 'rating', sign: { as: 'fill', icon: 'star', value: rating / 5 }, label: String(rating) }, // by hand: out of five stars
    match >= MATCH.some && { id: 'match', sign: { as: 'fill', icon: 'heart', value: match / 100 }, ...(match >= MATCH.yours ? { label: 'For you', bare: 'tight' as const, lit: true, colour } : { label: `${match}%` }) }, // by hand: a share
    !!friends?.length && { id: 'friends', label: andMore(friends.map(({ name }) => name), friendly), faces: friends, of: friendly },
    watched && { id: 'watched', icon: 'check', label: 'Watched', bare: true },
    saved && { id: 'saved', icon: 'bookmark', on: true, label: 'Kept for later', bare: true },
    !!seen?.done && { id: 'seen', sign: { as: 'parts', value: seen.done, of: seen.of }, label: `${seen.done} of ${seen.of}` },
    ends && { id: 'ends', sign: { as: 'clock', value: hour(ends) }, label: `Ends ${time(ends)}` },
    away > 0 && away <= WEEK && { id: 'soon', sign: { as: 'fill', icon: 'hourglass', value: away / WEEK }, label: away === 1 ? 'Tomorrow' : `${away} days` },
    !!fresh && { id: 'new', sign: { as: 'count', value: fresh }, label: `${fresh} new` },
    playing && { id: 'playing', sign: { as: 'sound' }, label: 'Playing', lit: true, bare: 'tight' },
    ahead && { id: 'ahead', icon: 'rising', label: `${ahead.name} +${ahead.by}` },
    plan && plan > now && { id: 'planned', sign: { as: 'clock', value: hour(plan) }, label: planOf(plan, now) },
    !!notes && { id: 'notes', sign: { as: 'fill', icon: 'chat', value: 1 }, label: notes === 1 ? '1 note' : `${notes} notes` },
    !!wanted && { id: 'wanted', sign: { as: 'fill', icon: 'bookmark', value: 1 }, label: wanted === 1 ? '1 wants this' : `${wanted} want this` },
    !!party && { id: 'join', icon: 'party', label: `Join ${party}` },
    popular && { id: 'popular', icon: 'fire', label: 'Popular', bare: 'tight' },
    silent && { id: 'subtitles', icon: 'translate', label: 'No subtitles', bare: 'tight' },
    finale && { id: 'finale', icon: 'flag', label: 'Finale', bare: 'tight' },
    !!gaps && { id: 'gaps', icon: 'puzzle', label: `${gaps} missing` },
    !!stopped && { id: 'stopped', icon: 'pause', label: `Since ${month(new Date(stopped), now)}` },
    !!next && new Date(next) > now && { id: 'back', icon: 'calendar', label: back(new Date(next), now) },
    page && { id: 'page', sign: { as: 'along', icon: 'book', value: page.at / page.of }, label: `Page ${page.at}` },
    trophies && { id: 'trophies', sign: { as: 'fill', icon: 'trophy', value: trophies.got / trophies.of }, label: `${trophies.got} of ${trophies.of}` },
    trophies && open > 0 && open <= FEW && { id: 'nearly', sign: { as: 'fill', icon: 'trophy', value: trophies.got / trophies.of }, label: `${open} to go` },
    repeat && { id: 'repeat', icon: 'replay', label: 'On repeat', bare: 'tight' },
    !!unheard && { id: 'unheard', sign: { as: 'count', value: unheard }, label: `${unheard} unheard` },
  ];
  // How a request went has a colour of its own. While it is still going there is none to say.
  return all.filter((one) => !!one).map((one) => ({ ...one, tone: !coloured(one.id) ? undefined : one.id === 'request' ? one.tone : listed.get(one.id)?.tone }));
}
