// What an automation can be made of. Every block is here once: what it is called, what can be set, what it hands on and what it needs.
// The server and the browser read the same list. Which of them Coast can run stands in `hooked.ts`.
/** A name from the kit's icons. The kit is not imported here, because the server reads this too. */
type IconName = string;

/** What an automation can touch. Each is given to people by itself, so somebody can have their lists sorted and still not reach the server. */
export const scopes = [
  { value: 'lists', label: 'Lists', icon: 'list' }, { value: 'notes', label: 'Notes to themselves', icon: 'bell' }, { value: 'requests', label: 'Their requests', icon: 'ticket' },
  { value: 'people', label: 'Other people', icon: 'friends' }, { value: 'server', label: 'The server', icon: 'server' },
] as const satisfies { value: string; label: string; icon: IconName }[];
export type Scope = (typeof scopes)[number]['value'];
type Choice = { value: string; label: string; /** Choosing it reaches further than the block does. */ scope?: Scope };
type Kind =
  | { kind: 'number'; note?: string; min?: number; max?: number; start: string }
  | { kind: 'choice'; options: Choice[]; start: string }
  | { kind: 'several'; options: Choice[]; start: string[]; empty: string; all?: string }
  | { kind: 'time' | 'text'; start: string }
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
  gives?: About[];
  needs?: About;
  options?: Option[];
  /** More than one way on. */
  ways?: Choice[];
  /** What it touches. Left out when that is nothing, like a wait, and then everyone may use it. */
  scope?: Scope;
  /** Cannot be undone, so somebody has to be asked before it. */
  final?: true;
};

const list = (...labels: string[]): Choice[] => labels.map((label) => ({ value: label.toLowerCase().replaceAll(' ', '-'), label }));
const yes: Choice[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Otherwise' }];
const days = (id: string, label: string, start: string, icon: IconName = 'clock'): Option => ({ id, label, icon, kind: 'number', note: 'days', min: 1, max: 365, start });
const streams = (label: string, start: string): Option => ({ id: 'streams', label, icon: 'play', kind: 'number', min: 0, max: 100, start });
/** The things Coast does by itself, by the name people know them by. */
export const jobs = list('Library', 'Watch history', 'Requests', 'Trakt', 'Recommendations', 'Details and artwork', 'Steam', 'Game achievements', 'Live activity', 'Server streams', 'Changes from Jellyfin', 'New titles and airtimes', 'Backup');
const kinds: Option = { id: 'kinds', label: 'Kind', icon: 'film', alone: true, kind: 'several', options: [{ value: 'films', label: 'Movies' }, { value: 'series', label: 'Shows' }, ...list('Music', 'Books')], start: [], empty: 'Everything' };
const which: Option = { id: 'which', label: 'List', icon: 'list', alone: true, kind: 'choice', options: [...list('Up next'), { value: 'film-night', label: 'Movie night' }, ...list('Watched')], start: 'up-next' };
const whose: Option & { kind: 'choice' } = { id: 'whose', label: 'Whose', icon: 'friends', alone: true, kind: 'choice', options: list('Everyone', 'Members', 'Managed profiles'), start: 'everyone' };
/** The same, for what someone may also have for themselves alone. */
const mine: Option = { ...whose, options: [...whose.options.map((one) => ({ ...one, scope: 'people' as const })), { value: 'me', label: 'Mine' }] };

/** Someone who may use everything. */
export const all: ReadonlySet<Scope> = new Set(scopes.map(({ value }) => value));

export const blocks: Block[] = [
  { id: 'request', as: 'When', scope: 'requests', label: 'A request comes in', icon: 'ticket', gives: ['request', 'title', 'person'], options: [mine, kinds] },
  { id: 'playable', as: 'When', label: 'A title can be played', icon: 'play', gives: ['title'], options: [kinds, { id: 'mine', label: 'Only what I follow', icon: 'bookmark', kind: 'switch', start: true }] },
  { id: 'watched', as: 'When', label: 'Something is watched', icon: 'eye', gives: ['title', 'person'], options: [kinds] },
  { id: 'quiet', as: 'When', scope: 'requests', label: 'A request stays unwatched', icon: 'eyeOff', gives: ['request', 'title', 'person'], options: [days('days', 'For', '30'), kinds] },
  { id: 'listed', as: 'When', scope: 'lists', label: 'Something joins a list', icon: 'list', gives: ['title'], options: [which] },
  { id: 'time', as: 'When', label: 'At a set time', icon: 'calendar', options: [{ id: 'often', label: 'Every', icon: 'calendar', kind: 'choice', options: list('Day', 'Friday', 'Weekend', 'Month'), start: 'friday' }, { id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '17:00' }] },
  { id: 'every', as: 'When', scope: 'server', label: 'Every so often', icon: 'refresh', options: [{ id: 'often', label: 'Every', icon: 'clock', kind: 'choice', options: list('Minute', '5 minutes', '10 minutes', '30 minutes', 'Hour', '6 hours', 'Day', 'Week'), start: 'hour' }] },
  { id: 'audience', as: 'When', scope: 'people', label: 'Someone starts or stops watching', icon: 'play', gives: ['person', 'title'], options: [whose] },
  { id: 'busy', as: 'When', scope: 'server', label: 'The server gets busy', icon: 'server', options: [streams('Streams, from', '4')] },
  { id: 'calm', as: 'When', scope: 'server', label: 'The server goes quiet', icon: 'moon', options: [streams('Streams, at most', '0'), { id: 'for', label: 'For', icon: 'clock', kind: 'number', note: 'minutes', min: 1, max: 720, start: '15' }] },
  { id: 'person', as: 'When', scope: 'people', label: 'For each person, daily', icon: 'friends', gives: ['person'], options: [whose] },
  { id: 'access', as: 'When', scope: 'people', label: 'Someone asks for more', icon: 'key', gives: ['person'], options: [{ id: 'what', label: 'What', icon: 'sliders', alone: true, kind: 'choice', options: list('Higher bitrate', 'Managed profiles', 'An invitation'), start: 'higher-bitrate' }] },
  { id: 'member', as: 'When', scope: 'people', label: 'A membership runs out', icon: 'userCheck', gives: ['person'], options: [days('days', 'Before', '7')] },
  { id: 'fails', as: 'When', scope: 'server', label: 'Something fails', icon: 'warning', options: [{ id: 'what', label: 'What', icon: 'server', alone: true, kind: 'several', options: list('Backups', 'Syncs', 'Connections'), start: [], empty: 'Anything' }] },

  { id: 'quota', as: 'Only if', scope: 'requests', label: 'Quota is left in Seerr', icon: 'checklist', needs: 'person', ways: yes, options: [{ id: 'least', label: 'At least', icon: 'ticket', kind: 'number', note: 'left', min: 1, max: 50, start: '1' }] },
  { id: 'started', as: 'Only if', scope: 'requests', label: 'They watch what they ask for', icon: 'eye', needs: 'person', ways: yes, options: [{ id: 'open', label: 'Not started, at most', icon: 'layers', kind: 'number', note: 'titles', min: 0, max: 50, start: '3' }] },
  { id: 'habit', as: 'Only if', scope: 'people', label: 'How much they watched', icon: 'history', needs: 'person', ways: list('Most', 'Some', 'Few'), options: [
    { id: 'last', label: 'Looks at the last', icon: 'history', kind: 'number', note: 'requests', min: 3, max: 50, start: '10' }, days('days', 'Counts after', '30'),
    { id: 'one', label: 'One episode counts as', icon: 'film', kind: 'choice', options: list('Watched', 'Half', 'Not watched'), start: 'half' }] },
  { id: 'standing', as: 'Only if', scope: 'people', label: 'Standing is', icon: 'userCheck', needs: 'person', ways: yes, options: [{ id: 'level', label: 'At least', icon: 'star', kind: 'choice', options: list('Good', 'Reduced', 'Low'), start: 'good' }] },
  { id: 'title', as: 'Only if', label: 'The title is', icon: 'film', needs: 'title', ways: yes, options: [kinds, { id: 'long', label: 'No longer than', icon: 'clock', kind: 'number', note: 'minutes', min: 10, max: 600, start: '120' }] },
  { id: 'on-list', as: 'Only if', scope: 'lists', label: 'It is on a list', icon: 'list', needs: 'title', ways: yes, options: [which] },
  { id: 'hours', as: 'Only if', label: 'It is between', icon: 'moon', ways: yes, options: [{ id: 'from', label: 'From', icon: 'clock', kind: 'time', start: '18:00' }, { id: 'to', label: 'To', icon: 'clock', kind: 'time', start: '22:00' }] },
  { id: 'streams', as: 'Only if', scope: 'server', label: 'The server is quiet', icon: 'server', ways: yes, options: [streams('Streams, at most', '2')] },
  { id: 'bandwidth', as: 'Only if', scope: 'server', label: 'Bandwidth is left', icon: 'broadcast', ways: yes, options: [{ id: 'free', label: 'At least', icon: 'sliders', kind: 'number', note: '% free', min: 1, max: 99, start: '40' }] },
  { id: 'storage', as: 'Only if', scope: 'server', label: 'There is room left', icon: 'server', ways: yes, options: [{ id: 'free', label: 'At least', icon: 'layers', kind: 'number', note: '% free', min: 1, max: 99, start: '15' }] },

  { id: 'wait', as: 'Wait', label: 'A while', icon: 'clock', options: [{ id: 'for', label: 'For', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 720, start: '24' }] },
  { id: 'until-watched', as: 'Wait', scope: 'requests', label: 'Until they start one', icon: 'play', needs: 'person' },
  { id: 'until-quota', as: 'Wait', scope: 'requests', label: 'Until there is quota', icon: 'checklist', needs: 'person' },
  { id: 'until-quiet', as: 'Wait', scope: 'server', label: 'Until it’s quiet', icon: 'moon', options: [streams('Streams, at most', '0'), { id: 'latest', label: 'But no longer than', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 24, start: '6' }] },
  { id: 'until', as: 'Wait', label: 'Until a time', icon: 'clock', options: [{ id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '18:00' }] },

  { id: 'keep', as: 'Ask', scope: 'requests', label: 'Still want to watch it?', icon: 'bell', needs: 'title', ways: list('Keep it', 'Let it go', 'No answer'), options: [
    days('days', 'Time to answer', '14'), days('last', 'Last reminder before', '3', 'bell'), { id: 'watched', label: 'Watching counts as', icon: 'eye', kind: 'choice', options: list('Keep it', 'No answer'), start: 'keep-it' }] },
  { id: 'admin', as: 'Ask', scope: 'people', label: 'Ask an admin', icon: 'shield', ways: list('Approve', 'Decline', 'No answer'), options: [days('days', 'Time to answer', '3')] },
  { id: 'still', as: 'Ask', scope: 'people', label: 'Still watching?', icon: 'eye', needs: 'person', ways: list('Yes', 'No answer'), options: [{ id: 'for', label: 'Time to answer', icon: 'clock', kind: 'number', note: 'minutes', min: 1, max: 60, start: '10' }] },
  { id: 'pick', as: 'Ask', scope: 'notes', label: 'Keep, pause or drop?', icon: 'bell', needs: 'title', ways: list('Keep', 'Pause', 'Drop'), options: [days('days', 'Time to answer', '7')] },

  { id: 'approve', as: 'Then', scope: 'people', label: 'Send it to Seerr', icon: 'check', needs: 'request' },
  { id: 'decline', as: 'Then', scope: 'people', label: 'Decline it', icon: 'close', needs: 'request' },
  { id: 'note', as: 'Then', scope: 'notes', label: 'Send a note', icon: 'bell', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: [{ value: 'whoever-it-is-about', label: 'Whoever it is about', scope: 'people' }, { value: 'me', label: 'Me' }, { value: 'admins', label: 'Admins', scope: 'people' }], start: 'whoever-it-is-about' }, { id: 'words', label: 'Says', icon: 'mail', kind: 'text', start: '' }] },
  { id: 'save', as: 'Then', scope: 'lists', label: 'Keep it for later', icon: 'bookmark', needs: 'title', options: [days('days', 'Ask again after', '30')] },
  { id: 'list', as: 'Then', scope: 'lists', label: 'Add it to a list', icon: 'list', needs: 'title', options: [which] },
  { id: 'unlist', as: 'Then', scope: 'lists', label: 'Take it off a list', icon: 'minusCircle', needs: 'title', options: [which] },
  { id: 'sort', as: 'Then', scope: 'lists', label: 'Sort a list', icon: 'sliders', options: [which, { id: 'by', label: 'By', icon: 'sliders', kind: 'choice', options: list('Newest first', 'Shortest first', 'Best match first'), start: 'newest-first' }] },
  { id: 'plan', as: 'Then', scope: 'people', label: 'Plan a movie night', icon: 'party', options: [{ id: 'who', label: 'With', icon: 'friends', kind: 'choice', options: list('Friends', 'Home'), start: 'friends' }] },
  { id: 'set', as: 'Then', scope: 'people', label: 'Set their standing', icon: 'userCheck', needs: 'person', options: [{ id: 'level', label: 'To', icon: 'star', kind: 'choice', options: [...list('Good', 'Reduced', 'Low'), { value: 'down', label: 'One lower' }], start: 'good' }] },
  { id: 'limit', as: 'Then', scope: 'people', label: 'Set their Seerr quota', icon: 'ticket', needs: 'person', options: [{ id: 'share', label: 'To', icon: 'sliders', kind: 'choice', options: list('All of it', 'Half', 'A quarter'), start: 'all-of-it' }] },
  { id: 'bitrate', as: 'Then', scope: 'people', label: 'Raise their bitrate', icon: 'hd', needs: 'person', options: [{ id: 'to', label: 'To', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 400, start: '80' }, days('days', 'For', '3')] },
  { id: 'share', as: 'Then', scope: 'server', label: 'Share the bandwidth', icon: 'broadcast', options: [
    { id: 'cap', label: 'For everyone together', icon: 'server', kind: 'number', note: 'Mbps', min: 1, max: 10000, start: '100' },
    { id: 'most', label: 'Each, at most', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 1000, start: '80' }, { id: 'least', label: 'Each, at least', icon: 'minusCircle', kind: 'number', note: 'Mbps', min: 1, max: 100, start: '4' },
    { id: 'split', label: 'Shared', icon: 'sliders', kind: 'choice', options: list('Evenly', 'By standing'), start: 'evenly' }, { id: 'full', label: 'When it’s full', icon: 'warning', kind: 'choice', options: list('Lower everyone', 'New ones wait'), start: 'new-ones-wait' },
    { id: 'when', label: 'Changes a stream', icon: 'play', kind: 'choice', options: list('When it starts', 'At a pause or skip', 'Right away'), start: 'at-a-pause-or-skip' }, { id: 'home', label: 'Leave out people at home', icon: 'home', kind: 'switch', start: true }] },
  { id: 'round-up', as: 'Then', scope: 'notes', label: 'Send a round-up', icon: 'mail', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: [{ value: 'me', label: 'Me' }, { value: 'everyone', label: 'Everyone', scope: 'people' }], start: 'me' }, { id: 'of', label: 'Of', icon: 'list', kind: 'several', options: list('New titles', 'What friends watched', 'Requests'), start: ['new-titles'], empty: 'Nothing' }] },
  { id: 'season', as: 'Then', scope: 'server', label: 'Set the season', icon: 'snow', options: [{ id: 'to', label: 'To', icon: 'snow', alone: true, kind: 'choice', options: list('Snow', 'Rain', 'None'), start: 'snow' }] },
  { id: 'stop', as: 'Then', scope: 'people', label: 'Stop their stream', icon: 'stop', needs: 'person' },
  { id: 'job', as: 'Then', scope: 'server', label: 'Run a task', icon: 'refresh', options: [{ id: 'which', label: 'Which', icon: 'server', alone: true, kind: 'choice', options: jobs, start: 'library' },
    { id: 'speed', label: 'Speed', icon: 'autoplay', alone: true, kind: 'choice', options: list('Full', 'Slow while busy', 'Always slow'), start: 'slow-while-busy' }] },
  { id: 'slow', as: 'Then', scope: 'server', label: 'Slow all tasks down', icon: 'pause', options: [{ id: 'to', label: 'To', icon: 'sliders', kind: 'choice', options: list('Slow', 'A stop'), start: 'slow' }, { id: 'for', label: 'At most for', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 24, start: '4' }] },
  { id: 'remove', as: 'Then', scope: 'people', label: 'Remove it', icon: 'trash', needs: 'title', final: true },
];
/** What an option is set to, in words, for someone who may only look. */
export function says(option: Option, now: Value): string {
  if (option.kind === 'switch') return now ? 'On' : 'Off';
  if (option.kind === 'number') return option.note ? `${now} ${option.note}` : `${now}`;
  // A timing from before automations that is none of the choices stays what it was, and is said as it is.
  const kept = option.kind === 'choice' && typeof now === 'string' && !option.options.some(({ value }) => value === now) && /^(\d+)-minutes$/.exec(now);
  if (kept) return `${kept[1]} minutes`;
  if (option.kind === 'choice' || option.kind === 'several') return option.options.filter(({ value }) => (Array.isArray(now) ? now.includes(value) : now === value)).map(({ label }) => label).join(', ') || (option.kind === 'several' ? option.empty : '');
  return `${now}` || 'Nothing';
}
/** The choices someone with these may make. */
export const open = <T extends { scope?: Scope }>(from: T[], may: ReadonlySet<Scope>) => from.filter(({ scope }) => !scope || may.has(scope));
export const blockOf = (id: string) => blocks.find((block) => block.id === id)!;
export const groups = ['Only if', 'Wait', 'Ask', 'Then'] as const;
export const aboutWords: Record<About, string> = { title: 'title', person: 'person', request: 'request' };
