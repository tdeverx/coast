// What an automation can be made of. Every block is here once: what it is called, what can be set, what it hands on and what it needs.
// The server and the browser read the same list. Which of them Coast can run stands in `hooked.ts`.
import { place } from '#lib/zones.js';
/** A name from the kit's icons. The kit is not imported here, because the server reads this too. */
type IconName = string;

/** What an automation can touch. Each is given to people by itself, so somebody can have their lists sorted and still not reach the server. */
export const scopes = [
  { value: 'lists', label: 'Lists', icon: 'list' }, { value: 'notes', label: 'Notes to themselves', icon: 'bell' }, { value: 'requests', label: 'Their requests', icon: 'ticket' },
  { value: 'people', label: 'Other people', icon: 'friends' }, { value: 'server', label: 'The server', icon: 'server' },
] as const satisfies { value: string; label: string; icon: IconName }[];
export type Scope = (typeof scopes)[number]['value'];
/** What a block is about, in the order people look for it. This is how they are found, whichever of the five things they are. */
export const subjects = [
  { id: 'time', label: 'Time', icon: 'clock' }, { id: 'titles', label: 'Titles', icon: 'film' }, { id: 'requests', label: 'Requests', icon: 'ticket' }, { id: 'lists', label: 'Lists', icon: 'list' },
  { id: 'playback', label: 'Playback', icon: 'play' }, { id: 'social', label: 'Friends and parties', icon: 'party' }, { id: 'people', label: 'People and access', icon: 'key' },
  { id: 'messages', label: 'Messages', icon: 'bell' }, { id: 'server', label: 'Server', icon: 'server' },
] as const satisfies { id: string; label: string; icon: IconName }[];
export type Subject = (typeof subjects)[number]['id'];
type Choice = { value: string; label: string; /** Choosing it reaches further than the block does. */ scope?: Scope };
/** What a choice can name beside its own options: something that is only known on this server. */
export const sources = ['lists', 'worlds', 'automations', 'friends', 'groups'] as const;
export type Source = (typeof sources)[number];
export type Names = Record<Source, Choice[]>;
type Kind =
  | { kind: 'number'; note?: string; min?: number; max?: number; start: string }
  | { kind: 'choice'; options: Choice[]; start: string; /** These can be chosen too. `cannot` says it while the one it starts with names nothing. */ from?: Source }
  | { kind: 'several'; options: Choice[]; start: string[]; empty: string; all?: string }
  | { kind: 'time' | 'text' | 'zone'; start: string }
  | { kind: 'switch'; start: boolean };
export type Value = string | string[] | boolean;
export type Option = Kind & { id: string; label: string; icon: IconName; /** What it is set to says enough without its name. */ alone?: true };
/** What a block can be about. It hands these on, and the ones after it can only use what they were handed. */
export type About = 'title' | 'person' | 'request';
export type Block = {
  id: string;
  /** The five things a block can be. */
  as: 'When' | 'Only if' | 'Wait' | 'Ask' | 'Then';
  label: string;
  icon: IconName;
  /** Where people find it. */
  of: Subject;
  gives?: About[];
  needs?: About;
  options?: Option[];
  /** More than one way on. */
  ways?: Choice[];
  /** What it touches. Left out when that is nothing, like a wait, and then everyone may use it. */
  scope?: Scope;
  /** Cannot be undone, so somebody has to be asked before it. */
  final?: true;
  /** Something else does this now. It stays where it is already used, and is not offered. */
  old?: true;
  /** Only starts one of Coast’s own tasks. It isn’t offered for anything else. */
  task?: true;
};

const list = (...labels: string[]): Choice[] => labels.map((label) => ({ value: label.toLowerCase().replaceAll(' ', '-'), label }));
const yes: Choice[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Otherwise' }];
const days = (id: string, label: string, start: string, icon: IconName = 'clock'): Option => ({ id, label, icon, kind: 'number', note: 'days', min: 1, max: 365, start });
const streams = (label: string, start: string): Option => ({ id: 'streams', label, icon: 'play', kind: 'number', min: 0, max: 100, start });
/** The things Coast does by itself, by the name people know them by. */
export const jobs: Choice[] = [...list('Library', 'Watch history', 'Requests', 'Trakt'), { value: 'recommendations', label: 'Find suggestions' }, { value: 'taste', label: 'Work out matches' },
  ...list('Details and artwork', 'Artwork copies', 'Worlds', 'Steam', 'Game achievements', 'Game details', 'Live activity', 'Server streams', 'Changes from Jellyfin', 'New titles and airtimes', 'Emails and newsletters', 'Webhooks', 'Memberships and access', 'Followed shows', 'Reported problems', 'Regular notes', 'Statistics', 'Clean-up', 'Backup')];
const kinds: Option = { id: 'kinds', label: 'Kind', icon: 'film', alone: true, kind: 'several', options: [{ value: 'films', label: 'Movies' }, { value: 'series', label: 'Shows' }, ...list('Music', 'Books', 'Comics', 'Games')], start: [], empty: 'Everything' };
const which: Option = { id: 'which', label: 'List', icon: 'list', alone: true, kind: 'choice', options: list('Up next', 'Later', 'Watched'), start: 'up-next', from: 'lists' };
/** Only what has an order of its own. */
const ordered: Option = { ...which, options: [{ value: 'none', label: 'None yet' }], start: 'none' };
const one = (id: string, label: string, icon: IconName, from: Source): Option => ({ id, label, icon, alone: true, kind: 'choice', options: [{ value: 'none', label: 'None yet' }], start: 'none', from });
const whose: Option & { kind: 'choice' } = { id: 'whose', label: 'Whose', icon: 'friends', alone: true, kind: 'choice', options: list('Everyone', 'Members', 'Managed profiles'), start: 'everyone' };
/** The same, for what someone may also have for themselves alone. */
const mine: Option = { ...whose, options: [...whose.options.map((one) => ({ ...one, scope: 'people' as const })), { value: 'me', label: 'Mine' }] };

const often: Option = { id: 'often', label: 'Every', icon: 'clock', kind: 'choice', options: list('Minute', '5 minutes', '10 minutes', '30 minutes', 'Hour', '6 hours', 'Day', 'Week'), start: 'hour' };

/** Someone who may use everything. */
export const all: ReadonlySet<Scope> = new Set(scopes.map(({ value }) => value));

export const blocks: Block[] = [
  { id: 'request', as: 'When', of: 'requests', scope: 'requests', label: 'A request comes in', icon: 'ticket', gives: ['request', 'title', 'person'], options: [mine, kinds] },
  { id: 'playable', as: 'When', of: 'titles', label: 'A title can be played', icon: 'play', gives: ['title'], options: [kinds, { id: 'mine', label: 'Only what I follow', icon: 'bookmark', kind: 'switch', start: true }] },
  { id: 'watched', as: 'When', of: 'titles', label: 'Something is watched', icon: 'eye', gives: ['title', 'person'], options: [kinds] },
  { id: 'quiet', as: 'When', of: 'requests', scope: 'requests', label: 'A request stays unwatched', icon: 'eyeOff', gives: ['request', 'title', 'person'], options: [days('days', 'For', '30'), kinds] },
  { id: 'listed', as: 'When', of: 'lists', scope: 'lists', label: 'Something joins a list', icon: 'list', gives: ['title'], options: [which] },
  { id: 'time', as: 'When', of: 'time', label: 'At a set time', icon: 'calendar', options: [{ id: 'often', label: 'Every', icon: 'calendar', kind: 'choice', options: list('Day', 'Weekday', 'Weekend', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Month'), start: 'friday' }, { id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '17:00' }] },
  { id: 'every', as: 'When', of: 'time', scope: 'server', label: 'Every so often', icon: 'refresh', options: [often] },
  { id: 'scan', as: 'When', of: 'time', scope: 'server', label: 'Every so often', icon: 'refresh', task: true, options: [often, { id: 'full', label: 'All of it every', icon: 'library', kind: 'number', note: 'hours', min: 1, max: 720, start: '24' }] },
  { id: 'nightly', as: 'When', of: 'time', scope: 'server', label: 'Every day', icon: 'calendar', task: true, options: [{ id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '03:30' }, { id: 'zone', label: 'Time zone', icon: 'globe', alone: true, kind: 'zone', start: 'UTC' }] },
  { id: 'audience', as: 'When', of: 'playback', scope: 'people', label: 'Someone starts or stops watching', icon: 'play', gives: ['person', 'title'], options: [{ id: 'when', label: 'When', icon: 'play', alone: true, kind: 'choice', options: list('They start', 'They stop', 'Either'), start: 'they-start' }, whose] },
  { id: 'busy', as: 'When', of: 'playback', scope: 'server', label: 'The server gets busy', icon: 'server', options: [streams('Streams, from', '4')] },
  { id: 'calm', as: 'When', of: 'playback', scope: 'server', label: 'The server goes quiet', icon: 'moon', options: [streams('Streams, at most', '0'), { id: 'for', label: 'For', icon: 'clock', kind: 'number', note: 'minutes', min: 1, max: 720, start: '15' }] },
  { id: 'person', as: 'When', of: 'people', scope: 'people', label: 'For each person, daily', icon: 'friends', gives: ['person'], options: [whose] },
  { id: 'weekly', as: 'When', of: 'people', scope: 'people', label: 'For each person, weekly', icon: 'friends', gives: ['person'], options: [whose, { id: 'day', label: 'On', icon: 'calendar', kind: 'choice', options: list('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start: 'monday' }] },
  { id: 'access', as: 'When', of: 'people', scope: 'people', label: 'Someone asks for more', icon: 'key', gives: ['person'], options: [{ id: 'what', label: 'What', icon: 'sliders', alone: true, kind: 'choice', options: list('Higher bitrate', 'Managed profiles', 'An invitation', 'A library', 'Playing', 'Requests', 'Parties', 'Sharing', 'Converting', 'Other hours'), start: 'higher-bitrate' }] },
  { id: 'member', as: 'When', of: 'people', scope: 'people', label: 'A membership runs out', icon: 'userCheck', gives: ['person'], options: [days('days', 'Before', '7')] },
  { id: 'fails', as: 'When', of: 'server', scope: 'server', label: 'Something fails', icon: 'warning', options: [{ id: 'what', label: 'What', icon: 'server', alone: true, kind: 'several', options: list('Backups', 'Syncs', 'Connections', 'Emails', 'Webhooks'), start: [], empty: 'Anything' }] },
  { id: 'mail-due', as: 'When', of: 'messages', scope: 'server', label: 'An email is due', icon: 'mail', task: true },
  { id: 'news-due', as: 'When', of: 'messages', scope: 'server', label: 'There is news for a webhook', icon: 'link', task: true },
  { id: 'access-ends', as: 'When', of: 'people', scope: 'server', label: 'Access runs out', icon: 'key', task: true },
  { id: 'season-due', as: 'When', of: 'requests', scope: 'server', label: 'A followed show may have more', icon: 'bell', task: true },
  { id: 'problem-due', as: 'When', of: 'server', scope: 'server', label: 'Something is said about a problem', icon: 'warning', task: true },
  { id: 'notes-due', as: 'When', of: 'messages', scope: 'server', label: 'It’s time for a note', icon: 'bell', task: true },
  { id: 'arrived', as: 'When', of: 'titles', label: 'Something new arrives', icon: 'sparkle', gives: ['title'], options: [kinds] },
  { id: 'airs', as: 'When', of: 'titles', label: 'A new episode airs', icon: 'calendar', gives: ['title'], options: [{ id: 'mine', label: 'Only what I follow', icon: 'bookmark', kind: 'switch', start: true }] },
  { id: 'finished', as: 'When', of: 'titles', label: 'Someone finishes a show', icon: 'check', gives: ['title', 'person'] },
  { id: 'dropped', as: 'When', of: 'titles', label: 'Something is dropped', icon: 'close', gives: ['title', 'person'], options: [kinds] },
  { id: 'rated', as: 'When', of: 'titles', label: 'Something is rated', icon: 'star', gives: ['title', 'person'], options: [{ id: 'least', label: 'At least', icon: 'star', kind: 'number', note: 'stars', min: 1, max: 5, start: '4' }] },
  { id: 'won', as: 'When', of: 'titles', label: 'A game achievement is won', icon: 'gamepad', gives: ['title', 'person'] },
  { id: 'answered', as: 'When', of: 'requests', label: 'A request is answered', icon: 'check', scope: 'requests', gives: ['request', 'title', 'person'], options: [{ id: 'how', label: 'Answer', icon: 'check', alone: true, kind: 'several', options: list('Approved', 'Declined'), start: [], empty: 'Anything' }] },
  { id: 'ready', as: 'When', of: 'requests', label: 'A request can be watched', icon: 'play', scope: 'requests', gives: ['request', 'title', 'person'], options: [kinds] },
  { id: 'stuck', as: 'When', of: 'requests', label: 'A request gets stuck', icon: 'warning', scope: 'requests', gives: ['request', 'title', 'person'], options: [days('days', 'For', '7')] },
  { id: 'new-season', as: 'When', of: 'requests', label: 'A followed show gets a new season', icon: 'bell', scope: 'requests', gives: ['title', 'person'] },
  { id: 'unlisted', as: 'When', of: 'lists', label: 'Something leaves a list', icon: 'minusCircle', scope: 'lists', gives: ['title'], options: [which] },
  { id: 'converted', as: 'When', of: 'playback', label: 'A stream has to be converted', icon: 'refresh', scope: 'server', gives: ['title', 'person'] },
  { id: 'friend', as: 'When', of: 'social', label: 'A friend request comes in', icon: 'friends', scope: 'notes', gives: ['person'] },
  { id: 'tip', as: 'When', of: 'social', label: 'A friend recommends something', icon: 'sparkle', scope: 'notes', gives: ['title', 'person'] },
  { id: 'nearly', as: 'When', of: 'social', label: 'A friend is nearly as far', icon: 'history', scope: 'notes', gives: ['title', 'person'] },
  { id: 'party', as: 'When', of: 'social', label: 'A party starts or ends', icon: 'party', scope: 'people', gives: ['title', 'person'] },
  { id: 'planned', as: 'When', of: 'social', label: 'A planned party changes', icon: 'calendar', scope: 'people', gives: ['title', 'person'], options: [{ id: 'what', label: 'What', icon: 'calendar', alone: true, kind: 'several', options: list('Someone answers', 'It moves', 'It is called off', 'It is about to start'), start: [], empty: 'Anything' }] },
  { id: 'joined', as: 'When', of: 'people', label: 'Someone new joins', icon: 'user', scope: 'people', gives: ['person'] },
  { id: 'device', as: 'When', of: 'people', label: 'A new device signs in', icon: 'key', scope: 'people', gives: ['person'] },
  { id: 'opened', as: 'When', of: 'people', label: 'A shared link is opened', icon: 'link', scope: 'people', gives: ['title'] },
  { id: 'lapsed', as: 'When', of: 'people', label: 'Extra access runs out', icon: 'clock', scope: 'people', gives: ['person'] },
  { id: 'signed-out', as: 'When', of: 'server', label: 'A service needs signing in', icon: 'key', scope: 'server', options: [{ id: 'what', label: 'Which', icon: 'server', alone: true, kind: 'several', options: list('Jellyfin', 'Trakt', 'Steam', 'Seerr'), start: [], empty: 'Anything' }] },
  { id: 'works', as: 'When', of: 'server', label: 'Something works again', icon: 'check', scope: 'server' },
  { id: 'disagrees', as: 'When', of: 'server', label: 'Coast and Trakt disagree', icon: 'warning', scope: 'server' },

  { id: 'quota', as: 'Only if', of: 'requests', scope: 'requests', label: 'Quota is left in Seerr', icon: 'checklist', needs: 'person', ways: yes, options: [{ id: 'least', label: 'At least', icon: 'ticket', kind: 'number', note: 'left', min: 1, max: 50, start: '1' }] },
  { id: 'started', as: 'Only if', of: 'requests', scope: 'requests', label: 'They watch what they ask for', icon: 'eye', needs: 'person', ways: yes, options: [{ id: 'open', label: 'Not started, at most', icon: 'layers', kind: 'number', note: 'titles', min: 0, max: 50, start: '3' }] },
  { id: 'habit', as: 'Only if', of: 'people', scope: 'people', label: 'How much they watched', icon: 'history', needs: 'person', ways: list('Most', 'Some', 'Few'), options: [
    { id: 'last', label: 'Looks at the last', icon: 'history', kind: 'number', note: 'requests', min: 3, max: 50, start: '10' }, days('days', 'Counts after', '30'),
    { id: 'one', label: 'One episode counts as', icon: 'film', kind: 'choice', options: list('Watched', 'Half', 'Not watched'), start: 'half' }] },
  { id: 'lately', as: 'Only if', of: 'people', scope: 'people', label: 'What they watched lately', icon: 'history', needs: 'person', ways: list('Watched most', 'Watched some', 'Watched few', 'Nothing new'), options: [
    days('days', 'Unwatched counts after', '30'), { id: 'one', label: 'One episode counts as', icon: 'film', kind: 'choice', options: list('Watched', 'Half', 'Not watched'), start: 'half' }] },
  { id: 'standing', as: 'Only if', of: 'people', scope: 'people', label: 'Standing is', icon: 'userCheck', needs: 'person', ways: yes, options: [{ id: 'level', label: 'At least', icon: 'star', kind: 'choice', options: list('Good', 'Reduced', 'Low'), start: 'good' }] },
  { id: 'title', as: 'Only if', of: 'titles', label: 'The title is', icon: 'film', needs: 'title', ways: yes, options: [kinds, { id: 'long', label: 'No longer than', icon: 'clock', kind: 'number', note: 'minutes', min: 10, max: 600, start: '120' }] },
  { id: 'on-list', as: 'Only if', of: 'lists', scope: 'lists', label: 'It is on a list', icon: 'list', needs: 'title', ways: yes, options: [which] },
  { id: 'hours', as: 'Only if', of: 'time', label: 'It is between', icon: 'moon', ways: yes, options: [{ id: 'from', label: 'From', icon: 'clock', kind: 'time', start: '18:00' }, { id: 'to', label: 'To', icon: 'clock', kind: 'time', start: '22:00' }] },
  { id: 'streams', as: 'Only if', of: 'playback', scope: 'server', label: 'The server is quiet', icon: 'server', ways: yes, options: [streams('Streams, at most', '2')] },
  { id: 'bandwidth', as: 'Only if', of: 'playback', scope: 'server', label: 'Bandwidth is left', icon: 'broadcast', ways: yes, options: [{ id: 'free', label: 'At least', icon: 'sliders', kind: 'number', note: '% free', min: 1, max: 99, start: '40' }] },
  { id: 'storage', as: 'Only if', of: 'server', scope: 'server', label: 'There is room left', icon: 'server', ways: yes, options: [{ id: 'free', label: 'At least', icon: 'layers', kind: 'number', note: '% free', min: 1, max: 99, start: '15' }] },
  { id: 'day', as: 'Only if', of: 'time', label: 'It is a certain day', icon: 'calendar', ways: yes, options: [{ id: 'days', label: 'Days', icon: 'calendar', alone: true, kind: 'several', options: list('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start: [], empty: 'Any day' }] },
  { id: 'genre', as: 'Only if', of: 'titles', label: 'The genre is', icon: 'film', needs: 'title', ways: yes, options: [{ id: 'of', label: 'Genre', icon: 'film', alone: true, kind: 'several', options: list('Action', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'Horror', 'Romance', 'Science fiction', 'Thriller'), start: [], empty: 'Anything' }] },
  { id: 'year', as: 'Only if', of: 'titles', label: 'It is from', icon: 'calendar', needs: 'title', ways: yes, options: [{ id: 'from', label: 'From', icon: 'calendar', kind: 'number', min: 1900, max: 2100, start: '2000' }, { id: 'to', label: 'To', icon: 'calendar', kind: 'number', min: 1900, max: 2100, start: '2030' }] },
  { id: 'score', as: 'Only if', of: 'titles', label: 'Its rating is', icon: 'star', needs: 'title', ways: yes, options: [{ id: 'least', label: 'At least', icon: 'star', kind: 'number', note: 'of 10', min: 1, max: 10, start: '7' }] },
  { id: 'age', as: 'Only if', of: 'titles', label: 'It suits an age', icon: 'userCheck', needs: 'title', ways: yes, options: [{ id: 'most', label: 'Up to', icon: 'userCheck', kind: 'number', note: 'years', min: 0, max: 18, start: '12' }] },
  { id: 'there', as: 'Only if', of: 'titles', label: 'It can be played', icon: 'play', needs: 'title', ways: yes, options: [{ id: 'in', label: 'In', icon: 'hd', kind: 'choice', options: list('Any quality', '4K'), start: 'any-quality' }] },
  { id: 'seen', as: 'Only if', of: 'titles', label: 'They saw it already', icon: 'eye', needs: 'title', ways: yes },
  { id: 'seasons', as: 'Only if', of: 'requests', label: 'It asks for few seasons', icon: 'layers', scope: 'requests', needs: 'request', ways: yes, options: [{ id: 'most', label: 'At most', icon: 'layers', kind: 'number', note: 'seasons', min: 1, max: 50, start: '2' }] },
  { id: 'waiting', as: 'Only if', of: 'requests', label: 'Few requests wait', icon: 'checklist', scope: 'requests', ways: yes, options: [{ id: 'most', label: 'At most', icon: 'ticket', kind: 'number', note: 'waiting', min: 0, max: 200, start: '10' }] },
  { id: 'away', as: 'Only if', of: 'playback', label: 'They watch at home', icon: 'home', scope: 'people', needs: 'person', ways: yes },
  { id: 'friends', as: 'Only if', of: 'social', label: 'They are friends', icon: 'friends', scope: 'people', needs: 'person', ways: yes },
  { id: 'group', as: 'Only if', of: 'people', label: 'They are in a group', icon: 'friends', scope: 'people', needs: 'person', ways: yes, options: [{ id: 'of', label: 'Group', icon: 'friends', alone: true, kind: 'several', options: list('Admins', 'Members', 'Managed profiles'), start: [], empty: 'Anything' }] },
  { id: 'may', as: 'Only if', of: 'people', label: 'They have access to', icon: 'key', scope: 'people', needs: 'person', ways: yes, options: [{ id: 'what', label: 'What', icon: 'key', alone: true, kind: 'several', options: list('Playing', 'Requests', 'Parties', 'Sharing', 'Converting'), start: [], empty: 'Anything' }] },

  { id: 'wait', as: 'Wait', of: 'time', label: 'A while', icon: 'clock', options: [{ id: 'for', label: 'For', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 720, start: '24' }] },
  { id: 'until-watched', as: 'Wait', of: 'requests', scope: 'requests', label: 'Until they start one', icon: 'play', needs: 'person' },
  { id: 'until-quota', as: 'Wait', of: 'requests', scope: 'requests', label: 'Until there is quota', icon: 'checklist', needs: 'person' },
  { id: 'until-quiet', as: 'Wait', of: 'playback', scope: 'server', label: 'Until it’s quiet', icon: 'moon', options: [streams('Streams, at most', '0'), { id: 'latest', label: 'But no longer than', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 24, start: '6' }] },
  { id: 'until', as: 'Wait', of: 'time', label: 'Until a time', icon: 'clock', options: [{ id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '18:00' }] },
  { id: 'until-day', as: 'Wait', of: 'time', label: 'Until a day', icon: 'calendar', options: [{ id: 'day', label: 'Day', icon: 'calendar', alone: true, kind: 'choice', options: list('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start: 'friday' }] },
  { id: 'until-there', as: 'Wait', of: 'titles', label: 'Until it can be played', icon: 'play', needs: 'title' },
  { id: 'until-done', as: 'Wait', of: 'playback', label: 'Until they finish watching', icon: 'check', scope: 'people', needs: 'person' },
  { id: 'until-back', as: 'Wait', of: 'people', label: 'Until they are back in Coast', icon: 'user', scope: 'people', needs: 'person' },

  { id: 'keep', as: 'Ask', of: 'requests', scope: 'requests', label: 'Still want to watch it?', icon: 'bell', needs: 'title', ways: list('Keep it', 'Let it go', 'No answer'), options: [
    days('days', 'Time to answer', '14'), days('last', 'Last reminder before', '3', 'bell'), { id: 'watched', label: 'Watching counts as', icon: 'eye', kind: 'choice', options: list('Keep it', 'No answer'), start: 'keep-it' }] },
  { id: 'admin', as: 'Ask', of: 'people', scope: 'people', label: 'Ask an admin', icon: 'shield', ways: list('Approve', 'Decline', 'No answer'), options: [days('days', 'Time to answer', '3')] },
  { id: 'still', as: 'Ask', of: 'playback', scope: 'people', label: 'Still watching?', icon: 'eye', needs: 'person', ways: list('Yes', 'No answer'), options: [{ id: 'for', label: 'Time to answer', icon: 'clock', kind: 'number', note: 'minutes', min: 1, max: 60, start: '10' }] },
  { id: 'pick', as: 'Ask', of: 'titles', scope: 'notes', label: 'Keep, pause or drop?', icon: 'bell', needs: 'title', ways: list('Keep', 'Pause', 'Drop'), options: [days('days', 'Time to answer', '7')] },
  { id: 'who-is-in', as: 'Ask', of: 'social', label: 'Ask friends who is in', icon: 'party', scope: 'people', ways: list('Enough are in', 'Too few'), options: [{ id: 'least', label: 'At least', icon: 'friends', kind: 'number', note: 'people', min: 1, max: 15, start: '2' }, days('days', 'Time to answer', '2')] },
  { id: 'question', as: 'Ask', of: 'people', label: 'Ask them yes or no', icon: 'user', scope: 'people', needs: 'person', ways: list('Yes', 'No', 'No answer'), options: [{ id: 'words', label: 'Asks', icon: 'mail', kind: 'text', start: '' }, days('days', 'Time to answer', '3')] },

  { id: 'approve', as: 'Then', of: 'requests', scope: 'people', label: 'Send it to Seerr', icon: 'check', needs: 'request' },
  { id: 'decline', as: 'Then', of: 'requests', scope: 'people', label: 'Decline it', icon: 'close', needs: 'request' },
  { id: 'note', as: 'Then', of: 'messages', scope: 'notes', label: 'Send a note', icon: 'bell', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: [{ value: 'whoever-it-is-about', label: 'Whoever it is about', scope: 'people' }, { value: 'me', label: 'Me' }, { value: 'admins', label: 'Admins', scope: 'people' }, { value: 'friends', label: 'My friends', scope: 'people' }, { value: 'everyone', label: 'Everyone', scope: 'people' }], start: 'whoever-it-is-about' }, { id: 'words', label: 'Says', icon: 'mail', kind: 'text', start: '' }] },
  { id: 'save', as: 'Then', of: 'lists', scope: 'lists', label: 'Keep it for later', icon: 'bookmark', needs: 'title', options: [days('days', 'Ask again after', '30')] },
  { id: 'list', as: 'Then', of: 'lists', scope: 'lists', label: 'Add it to a list', icon: 'list', needs: 'title', options: [which] },
  { id: 'unlist', as: 'Then', of: 'lists', scope: 'lists', label: 'Take it off a list', icon: 'minusCircle', needs: 'title', options: [which] },
  { id: 'sort', as: 'Then', of: 'lists', scope: 'lists', label: 'Sort a list', icon: 'sliders', options: [ordered, { id: 'by', label: 'By', icon: 'sliders', kind: 'choice', options: list('Newest first', 'Shortest first', 'Best match first'), start: 'newest-first' }] },
  { id: 'plan', as: 'Then', of: 'social', scope: 'people', label: 'Plan a movie night', icon: 'party', options: [{ id: 'who', label: 'With', icon: 'friends', kind: 'choice', options: list('Friends', 'Home'), start: 'friends' },
    { id: 'day', label: 'On', icon: 'calendar', kind: 'choice', options: list('Any day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start: 'friday' }, { id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '20:00' }] },
  { id: 'set', as: 'Then', of: 'people', scope: 'people', label: 'Set their standing', icon: 'userCheck', needs: 'person', options: [{ id: 'level', label: 'To', icon: 'star', kind: 'choice', options: [...list('Good', 'Reduced', 'Low'), { value: 'down', label: 'One lower' }], start: 'good' }] },
  { id: 'limit', as: 'Then', of: 'requests', scope: 'people', label: 'Set their Seerr quota', icon: 'ticket', old: true, needs: 'person', options: [{ id: 'share', label: 'To', icon: 'sliders', kind: 'choice', options: list('All of it', 'Half', 'A quarter'), start: 'all-of-it' }] },
  { id: 'more-quota', as: 'Then', of: 'requests', scope: 'people', label: 'Raise their Seerr quota', icon: 'plus', needs: 'person', options: [{ id: 'by', label: 'By', icon: 'ticket', kind: 'number', min: 1, max: 20, start: '1' }, { id: 'most', label: 'Up to', icon: 'sliders', kind: 'number', min: 1, max: 100, start: '10' }] },
  { id: 'less-quota', as: 'Then', of: 'requests', scope: 'people', label: 'Lower their Seerr quota', icon: 'minusCircle', needs: 'person', options: [{ id: 'by', label: 'By', icon: 'ticket', kind: 'number', min: 1, max: 20, start: '1' }, { id: 'least', label: 'Down to', icon: 'sliders', kind: 'number', min: 1, max: 100, start: '1' }] },
  { id: 'bitrate', as: 'Then', of: 'playback', scope: 'people', label: 'Raise their bitrate', icon: 'hd', needs: 'person', options: [{ id: 'to', label: 'To', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 400, start: '80' }, days('days', 'For', '3')] },
  { id: 'share', as: 'Then', of: 'playback', scope: 'server', label: 'Share the bandwidth', icon: 'broadcast', options: [
    { id: 'cap', label: 'For everyone together', icon: 'server', kind: 'number', note: 'Mbps', min: 1, max: 10000, start: '100' },
    { id: 'most', label: 'Each, at most', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 1000, start: '80' }, { id: 'least', label: 'Each, at least', icon: 'minusCircle', kind: 'number', note: 'Mbps', min: 1, max: 100, start: '4' },
    { id: 'split', label: 'Shared', icon: 'sliders', kind: 'choice', options: list('Evenly', 'By standing'), start: 'evenly' }, { id: 'full', label: 'When it’s full', icon: 'warning', kind: 'choice', options: list('Lower everyone', 'New ones wait'), start: 'new-ones-wait' },
    { id: 'when', label: 'Changes a stream', icon: 'play', kind: 'choice', options: list('When it starts', 'At a pause or skip', 'Right away'), start: 'at-a-pause-or-skip' }, { id: 'home', label: 'Leave out people at home', icon: 'home', kind: 'switch', start: true }] },
  { id: 'round-up', as: 'Then', of: 'messages', scope: 'notes', label: 'Send a round-up', icon: 'mail', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: [{ value: 'me', label: 'Me' }, { value: 'everyone', label: 'Everyone', scope: 'people' }], start: 'me' }, { id: 'of', label: 'Of', icon: 'list', kind: 'several', options: list('New titles', 'What friends watched', 'Requests'), start: ['new-titles'], empty: 'Nothing' }] },
  { id: 'season', as: 'Then', of: 'server', scope: 'server', label: 'Set the season', icon: 'snow', options: [{ id: 'to', label: 'To', icon: 'snow', alone: true, kind: 'choice', options: list('Snow', 'Rain', 'None'), start: 'snow' }] },
  { id: 'stop', as: 'Then', of: 'playback', scope: 'people', label: 'Stop their stream', icon: 'stop', needs: 'person' },
  { id: 'job', as: 'Then', of: 'server', scope: 'server', label: 'Run a task', icon: 'refresh', options: [{ id: 'which', label: 'Which', icon: 'server', alone: true, kind: 'choice', options: jobs, start: 'library' },
    { id: 'speed', label: 'Speed', icon: 'autoplay', alone: true, kind: 'choice', options: list('Full', 'Slow while busy', 'Always slow'), start: 'slow-while-busy' }] },
  { id: 'slow', as: 'Then', of: 'server', scope: 'server', label: 'Slow all tasks down', icon: 'pause', options: [{ id: 'to', label: 'To', icon: 'sliders', kind: 'choice', options: list('Slow', 'A stop'), start: 'slow' }, { id: 'for', label: 'At most for', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 24, start: '4' }] },
  { id: 'remove', as: 'Then', of: 'titles', scope: 'people', label: 'Remove it', icon: 'trash', needs: 'title', final: true },
  { id: 'mark', as: 'Then', of: 'titles', label: 'Mark it', icon: 'check', scope: 'lists', needs: 'title', options: [{ id: 'as', label: 'As', icon: 'eye', alone: true, kind: 'choice', options: list('Watched', 'Not watched', 'Favourite', 'Paused', 'Dropped'), start: 'watched' }] },
  { id: 'rewatch', as: 'Then', of: 'titles', label: 'Start a rewatch', icon: 'retry', scope: 'lists', needs: 'title' },
  { id: 'look-up', as: 'Then', of: 'titles', label: 'Look up its details again', icon: 'image', scope: 'server', needs: 'title' },
  { id: 'ask-for', as: 'Then', of: 'requests', label: 'Request it', icon: 'ticket', scope: 'requests', needs: 'title', options: [{ id: 'seasons', label: 'Seasons', icon: 'layers', kind: 'choice', options: list('The first', 'The newest', 'All of them'), start: 'the-first' }] },
  { id: 'follow', as: 'Then', of: 'requests', label: 'Follow the show', icon: 'bookmark', scope: 'requests', needs: 'title' },
  { id: 'change', as: 'Then', of: 'requests', label: 'Change the request', icon: 'sliders', scope: 'people', needs: 'request', options: [{ id: 'seasons', label: 'Seasons', icon: 'layers', kind: 'choice', options: list('The first', 'The newest', 'All of them'), start: 'the-first' }] },
  { id: 'new-list', as: 'Then', of: 'lists', label: 'Make a list', icon: 'plus', scope: 'lists', options: [{ id: 'words', label: 'Name', icon: 'uppercase', kind: 'text', start: '' }] },
  { id: 'cap', as: 'Then', of: 'playback', label: 'Limit every stream', icon: 'hd', scope: 'server', options: [{ id: 'to', label: 'To', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 400, start: '40' }] },
  { id: 'recommend', as: 'Then', of: 'social', label: 'Recommend it to a friend', icon: 'sparkle', scope: 'people', needs: 'title', options: [one('who', 'To', 'friends', 'friends')] },
  { id: 'open-party', as: 'Then', of: 'social', label: 'Start a party', icon: 'party', scope: 'people', needs: 'title' },
  { id: 'end-party', as: 'Then', of: 'social', label: 'End a party', icon: 'stop', scope: 'people' },
  { id: 'access-to', as: 'Then', of: 'people', label: 'Give or take access', icon: 'key', scope: 'people', needs: 'person', options: [{ id: 'do', label: 'Do', icon: 'sliders', alone: true, kind: 'choice', options: list('Give', 'Take away'), start: 'give' }, { id: 'what', label: 'What', icon: 'key', alone: true, kind: 'several', options: list('Playing', 'Requests', 'Parties', 'Sharing', 'Converting', 'Every library'), start: [], empty: 'Nothing' }, days('days', 'For', '7')] },
  { id: 'move', as: 'Then', of: 'people', label: 'Move them to a group', icon: 'friends', scope: 'people', needs: 'person', options: [one('to', 'To', 'friends', 'groups')] },
  { id: 'extend', as: 'Then', of: 'people', label: 'Extend their membership', icon: 'calendar', scope: 'people', needs: 'person', options: [days('days', 'By', '30')] },
  { id: 'sign-out', as: 'Then', of: 'people', label: 'Sign their devices out', icon: 'logout', scope: 'people', needs: 'person' },
  { id: 'suspend', as: 'Then', of: 'people', label: 'Suspend their account', icon: 'minusCircle', scope: 'people', needs: 'person', final: true },
  { id: 'invite', as: 'Then', of: 'people', label: 'Make an invite', icon: 'mail', scope: 'people', options: [one('to', 'Group', 'friends', 'groups'),
    { id: 'days', label: 'Good for', icon: 'clock', kind: 'number', note: 'days', min: 1, max: 30, start: '7' }, { id: 'most', label: 'For at most', icon: 'user', kind: 'number', note: 'people', min: 1, max: 50, start: '1' }] },
  { id: 'email', as: 'Then', of: 'messages', label: 'Send an email', icon: 'mail', scope: 'people', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: list('Whoever it is about', 'Me', 'Admins', 'Everyone'), start: 'whoever-it-is-about' }, { id: 'words', label: 'Says', icon: 'mail', kind: 'text', start: '' }] },
  { id: 'hook', as: 'Then', of: 'messages', label: 'Send to a webhook', icon: 'link', scope: 'server', options: [{ id: 'to', label: 'To', icon: 'link', alone: true, kind: 'choice', options: list('Discord', 'ntfy', 'Gotify', 'Home Assistant'), start: 'discord' }, { id: 'words', label: 'Says', icon: 'mail', kind: 'text', start: '' }] },
  { id: 'setting', as: 'Then', of: 'server', label: 'Turn a setting on or off', icon: 'sliders', scope: 'server', options: [{ id: 'which', label: 'Which', icon: 'sliders', alone: true, kind: 'choice', options: list('Requests', 'Converting', 'New accounts', 'Artwork copies'), start: 'converting' }, { id: 'to', label: 'To', icon: 'check', alone: true, kind: 'choice', options: list('On', 'Off'), start: 'off' }] },
  { id: 'other', as: 'Then', of: 'server', label: 'Turn an automation on or off', icon: 'sparkle', scope: 'server', options: [one('which', 'Which', 'sparkle', 'automations'), { id: 'to', label: 'To', icon: 'check', alone: true, kind: 'choice', options: list('On', 'Off'), start: 'on' }] },
  { id: 'again', as: 'Then', of: 'server', label: 'Try what failed again', icon: 'retry', scope: 'server' },
  { id: 'world', as: 'Then', of: 'server', label: 'Show or hide a world', icon: 'globe', scope: 'server', options: [one('which', 'Which', 'globe', 'worlds'), { id: 'to', label: 'To', icon: 'eye', alone: true, kind: 'choice', options: list('Shown', 'Hidden'), start: 'shown' }] },
];
/** What there is to name on this server. Only a browser sets it, with what its own admin may see. */
let names: Partial<Names> = {};
export const name = (now: Partial<Names>) => { names = now; };
/** Everything a choice can be set to. What names nothing goes once there is something to name. */
export const choices = (option: Option & { kind: 'choice' }): Choice[] => {
  const more = (option.from && names[option.from]) ?? [];
  return more.length ? [...option.options.filter(({ value }) => value !== 'none'), ...more] : option.options;
};
/** What an option is set to, in words, for someone who may only look. */
export function says(option: Option, now: Value): string {
  if (option.kind === 'switch') return now ? 'On' : 'Off';
  if (option.kind === 'number') return option.note ? `${now} ${option.note}` : `${now}`;
  // A timing from before automations that is none of the choices stays what it was, and is said as it is.
  const kept = option.kind === 'choice' && typeof now === 'string' && !option.options.some(({ value }) => value === now) && /^(\d+)-minutes$/.exec(now);
  if (kept) return `${kept[1]} minutes`;
  if (option.kind === 'choice' && option.from) return [...option.options, ...(names[option.from] ?? [])].find(({ value }) => value === now)?.label ?? 'Something else';
  if (option.kind === 'choice' || option.kind === 'several') return option.options.filter(({ value }) => (Array.isArray(now) ? now.includes(value) : now === value)).map(({ label }) => label).join(', ') || (option.kind === 'several' ? option.empty : '');
  if (option.kind === 'zone') return place(`${now}`);
  return `${now}` || 'Nothing';
}
/** The choices someone with these may make. */
export const open = <T extends { scope?: Scope }>(from: T[], may: ReadonlySet<Scope>) => from.filter(({ scope }) => !scope || may.has(scope));
export const blockOf = (id: string) => blocks.find((block) => block.id === id)!;
export const groups = ['Only if', 'Wait', 'Ask', 'Then'] as const;
export const aboutWords: Record<About, string> = { title: 'title', person: 'person', request: 'request' };
