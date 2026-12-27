// Every idea for a badge with its number, on a made-up title it could belong to. Whether Coast has what it takes was read in its database and its code, not tried.
import type { CardBadge, Corners, Face, SignOf } from '../../coastal';
import { from } from '../for-you/media';
import { people } from '../hub/people';

const [salt, ferry, amber, under, motel, kestrel, tide, ember, paper, glass, sun, winter] = from(0);
const who = (...ids: string[]): Face[] => ids.map((id) => people.find((one) => one.id === id)!).map(({ name, face }) => ({ name, art: face }));

export type Shape = 'poster' | 'wide' | 'square' | 'circle';
/** `has`: Coast keeps all it takes, only the badge is missing. `part`: something small has to be stored or asked for first. `none`: it needs something Coast can't do yet. `look`: it is only about how badges stand. */
export type Data = 'has' | 'part' | 'none' | 'look';
export const says: Record<Data, string> = { has: 'Coast has the data', part: 'Coast has part of it', none: 'Not in Coast yet', look: 'Only how it looks' };
export type Idea = {
  number: number; name: string; art: string; shape: Shape; data: Data;
  /** What it reads, or what is missing. */
  from: string;
  /** One of my picks. */
  mine?: boolean;
  /** What it says, from 0 to 1 along the slider for those that show how much. */
  badges: (at: number) => CardBadge[];
};
type Title = NonNullable<typeof salt>;
const on = (title: Title | undefined, shape: Shape = 'poster') => ({ art: (shape === 'poster' ? title!.tall : title!.wide)!, shape });
const person = (id: string) => ({ art: who(id)[0]!.art!, shape: 'circle' as const });
const badge = (label: string, more: Partial<CardBadge> = {}, id = 'top'): CardBadge => ({ id, label, ...more });
const much = (sign: (at: number) => SignOf, label: (at: number) => string, more: Partial<CardBadge> = {}) => (at: number) => [badge(label(at), { sign: sign(at), ...more })];
const just = (label: string, more: Partial<CardBadge> = {}) => () => [badge(label, more)];
const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const percent = (at: number) => `${Math.round(at * 100)}%`;
/** The quarter of an hour it ends at, from 20:00 to midnight. */
const quarter = (at: number) => 20 * 60 + Math.round(at * 16) * 15;

const signs: Omit<Idea, 'number'>[] = [
  { name: 'Time left', ...on(ferry), data: 'has', mine: true, from: 'Where you stopped and how long it is', badges: much((value) => ({ value }), (at) => (at < 1 ? `${Math.max(1, Math.round((1 - at) * 98))} min` : 'Watched')) },
  { name: 'Episodes', ...on(motel), data: 'has', mine: true, from: 'Which episodes you have seen. Works for movies in a set and issues of a comic too', badges: much((at) => ({ as: 'parts', of: 8, value: Math.round(at * 8) }), (at) => `${Math.round(at * 8)} of 8`) },
  { name: 'When it ends', ...on(salt), data: 'has', mine: true, from: 'How long it is, what is left of it, and the time now', badges: much((at) => ({ as: 'clock', value: quarter(at) / 60 }), (at) => `Ends ${clock(quarter(at))}`) },
  { name: 'Your rating', ...on(sun), data: 'has', mine: true, from: 'Your stars. In Coast today, always with a full star', badges: much((value) => ({ as: 'fill', icon: 'star', value }), (at) => String(Math.max(1, Math.round(at * 10)) / 2)) },
  { name: 'Taste match', ...on(tide), data: 'has', from: 'Your taste match. In Coast today, with a sparkle that never changes', badges: much((value) => ({ as: 'fill', icon: 'heart', value }), percent) },
  { name: 'Achievements', ...on(kestrel, 'wide'), data: 'has', mine: true, from: 'What you unlocked, for games from Steam', badges: much((value) => ({ as: 'fill', icon: 'trophy', value }), (at) => `${Math.round(at * 30)} of 30`) },
  { name: 'Downloading', ...on(under), data: 'part', from: 'Coast knows it is on its way. How much of it is in would have to be asked from Seerr', badges: much((value) => ({ as: 'fill', icon: 'download', value }), percent, { lit: true }) },
  { name: 'Page', ...on(glass), data: 'has', from: 'Your page and how many there are', badges: much((value) => ({ as: 'along', icon: 'book', value }), (at) => `Page ${Math.round(at * 320)}`) },
  { name: 'Hours left', ...on(paper, 'square'), data: 'none', from: 'Coast has no audiobooks yet', badges: much((value) => ({ as: 'along', icon: 'wave', value }), (at) => `${((1 - at) * 9).toFixed(1)} hr`) },
  { name: 'Out soon', ...on(amber), data: 'has', mine: true, from: 'The release date. In Coast today as the date', badges: much((at) => ({ as: 'fill', icon: 'hourglass', value: 1 - at }), (at) => { const days = Math.round((1 - at) * 7); return days > 1 ? `${days} days` : days ? 'Tomorrow' : 'Today'; }) },
  { name: 'New episodes', ...on(winter), data: 'has', from: 'What came out since you were last caught up. In Coast today as “3 to go”', badges: much((at) => ({ as: 'count', value: Math.max(1, Math.ceil(at * 3)) }), (at) => `${Math.max(1, Math.ceil(at * 5))} new`, { tone: 'info' }) },
  { name: 'Playing now', ...on(ember, 'square'), data: 'has', mine: true, from: 'What your player is on', badges: much(() => ({ as: 'sound' }), () => 'Playing', { lit: true }) },
];
const together: Omit<Idea, 'number'>[] = [
  { name: 'Friend ahead', ...on(motel), data: 'has', mine: true, from: 'How far friends are, for those who share it', badges: just('June +2', { icon: 'rising' }) },
  { name: 'Planned', ...on(amber), data: 'has', mine: true, from: 'Your plans to watch, and who is coming', badges: () => [badge('Friday 20:00', { sign: { as: 'clock', value: 20 } })] },
  { name: 'Notes in it', ...on(salt), data: 'has', from: 'Party messages keep their moment, but only from parties since v0.1', badges: just('3 notes', { icon: 'chat', on: true }) },
  { name: 'Wanted too', ...on(sun), data: 'has', from: 'What friends keep for later, for those who share it', badges: just('2 want this', { icon: 'bookmark', on: true }) },
  { name: 'Join in', ...on(under, 'wide'), data: 'has', mine: true, from: 'Parties that are on and open to you', badges: just('Join June', { icon: 'party', tone: 'info' }) },
  { name: 'Popular', ...on(ember), data: 'has', from: 'What is watched most on your Coast', badges: just('Popular', { icon: 'fire' }) },
];
const before: Omit<Idea, 'number'>[] = [
  { name: 'Subtitles', ...on(tide), data: 'has', mine: true, from: 'Your subtitle languages against those in the file', badges: just('No subtitles', { icon: 'translate', tone: 'warning' }) },
  { name: 'Better copy', ...on(winter), data: 'part', from: 'Coast knows it is 4K. When that changed would have to be kept from now on', badges: just('Now 4K', { icon: 'uhd', tone: 'info' }) },
  { name: 'Finale', ...on(motel, 'wide'), data: 'has', mine: true, from: 'The episodes of the season', badges: just('Finale', { icon: 'flag' }) },
  { name: 'Gaps', ...on(kestrel), data: 'has', mine: true, from: 'What is out against what is in the library', badges: just('2 missing', { icon: 'puzzle', tone: 'warning' }) },
  { name: 'Stopped', ...on(ferry), data: 'has', mine: true, from: 'When you last had it on', badges: just('Since March', { icon: 'pause' }) },
  { name: 'Coming back', ...on(paper), data: 'has', mine: true, from: 'The day of the next episode, once it is announced', badges: just('Back in May', { icon: 'calendar' }) },
];
const others: Omit<Idea, 'number'>[] = [
  { name: 'Chapter end', ...on(glass), data: 'part', from: 'Chapters are only known while the book is open, and nobody measures how fast you read', badges: () => [badge('12 min', { sign: { value: 0.7 } })] },
  { name: 'Or listen', ...on(salt), data: 'none', from: 'Coast has no audiobooks yet', badges: just('Or listen', { icon: 'audiobook' }) },
  { name: 'Speed', ...on(paper, 'square'), data: 'none', from: 'Coast has no audiobooks and no speed to set yet', badges: just('1.5×', { icon: 'speed' }) },
  { name: 'On repeat', ...on(tide, 'square'), data: 'has', mine: true, from: 'What you played, and when', badges: just('On repeat', { icon: 'replay' }) },
  { name: 'Nearly all', ...on(kestrel, 'wide'), data: 'has', from: 'Your achievements, for games from Steam', badges: () => [badge('1 to go', { sign: { as: 'fill', icon: 'trophy', value: 0.94 } })] },
  { name: 'Unheard', ...on(amber, 'square'), data: 'has', from: 'What you played, against what is on the album', badges: () => [badge('3 unheard', { sign: { as: 'count', value: 3 } })] },
];
const two = (top: CardBadge, foot: CardBadge) => () => [top, { ...foot, id: 'foot' }];
const round: Omit<Idea, 'number'>[] = [
  { name: 'Top and bottom', ...person('morgan'), data: 'look', mine: true, from: 'One in the middle on top, one in the middle of the foot', badges: two(badge('In a party', { icon: 'party', tone: 'info' }), badge('12 together', { icon: 'friends' })) },
  { name: 'On now', ...person('sol'), data: 'has', mine: true, from: 'What friends have on, for those who share it', badges: () => [badge('Listening', { sign: { as: 'sound' }, lit: true })] },
  { name: 'How far', ...person('june'), data: 'has', from: 'Where friends are in what they have on, for those who share it', badges: () => [badge('Halfway', { sign: { value: 0.5 } })] },
  { name: 'Same taste', ...person('rowan'), data: 'has', mine: true, from: 'Your taste next to theirs, for those who share it', badges: () => [badge('84%', { sign: { as: 'fill', icon: 'heart', value: 0.84 }, id: 'foot' })] },
  { name: 'Together', ...person('pip'), data: 'part', from: 'Party nights are kept from v0.3 on, so it starts at none', badges: () => [badge('12 together', { icon: 'friends', id: 'foot' })] },
];
const corner: Omit<Idea, 'number'>[] = [
  { name: 'Corners', ...on(salt), data: 'look', mine: true, from: 'Each icon looks centred in the round end of its badge', badges: () => [badge('Play', { icon: 'play' }), badge('Kept for later', { icon: 'bookmark', on: true, bare: true, id: 'aside' }), badge('4.5', { icon: 'star', on: true, id: 'foot' }), badge('June', { faces: who('june'), id: 'end' })] },
];

const numbered = (title: string, line: string, start: number, all: Omit<Idea, 'number'>[]) => ({ title, line, all: all.map((one, i): Idea => ({ number: start + i, ...one })) });
/** Every group, numbered through. */
export const groups = [
  numbered('Icons that show how much', '1 to 12', 1, signs),
  numbered('With other people', '13 to 18', 13, together),
  numbered('Before you press play', '19 to 24', 19, before),
  numbered('Reading, listening and playing', '25 to 30', 25, others),
  numbered('In the corners', '31', 31, corner),
  numbered('On circles', '32 to 36', 32, round),
];
export const corners: Corners = { 'top-left': ['top'], 'top-right': ['aside'], 'bottom-left': ['foot'], 'bottom-right': ['end'] };

/** How what a badge says changes: a number turns like a counter, anything else goes out of focus. */
const way = (number: number, name: string, title: Title | undefined, line: string, all: CardBadge[]) => ({ number, name, line, art: title!.tall!, on: (at: number): CardBadge[] => [all[at % all.length]!] });
const minutes = (left: number) => badge(left ? `${left} min` : 'Watched', { sign: { value: 1 - left / 98 } });
const loads = (at: number) => badge(at ? `${at}%` : 'Requested', { sign: { as: 'fill', icon: 'download', value: at / 100 } });
export const changes = {
  title: 'When it changes', line: '41 to 43',
  ways: [
    way(41, 'Numbers', kestrel, 'Turn like a counter', [38, 37, 9, 24].map(minutes)),
    way(42, 'Words', under, 'Out of focus and back', [badge('Tomorrow', { icon: 'calendar' }), badge('Today', { icon: 'calendar' }), badge('Out now', { icon: 'calendar' })]),
    way(43, 'Both', salt, 'Whichever fits', [0, 12, 64, 100].map(loads)),
  ],
};
