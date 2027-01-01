// The automations that come with Coast, as they are before anyone changes them. The server and the browser read the same list.
// Coast's own tasks are here by name only: when they run comes from the timing each service already has, so the update changes none of it.
import { blocks } from './blocks';
import { flat, made, type Step } from './steps';

export type How = 'try' | 'ask' | 'does';
export type Skips = { people: string[]; titles: string[] };
export type Automation = {
  id: string; name: string; icon: string;
  /** Whose it is, when a member made it. It then only ever acts for them. */
  by?: string;
  /** Where it stands. Your own have none. */
  about?: 'requests' | 'playback' | 'tasks';
  on: boolean;
  /** Only writes down what it would do, asks an admin each time, or does it. */
  how: How;
  /** Came with Coast, so it can be put back to how it was, and not deleted. */
  ready?: true;
  /** Only the owner changes it. An admin sees all of it. */
  locked: boolean;
  /** Coast can't do without it: whenever this does not run it, Coast does, on its default timing. */
  needed?: true;
  skips: Skips;
  steps: Step[];
};

/** The same names every time, so what waits at a step finds it again after a restart. */
export function named(steps: Step[]): Step[] {
  const seen = new Map<string, number>();
  for (const step of flat(steps)) {
    const nth = (seen.get(step.block) ?? 0) + 1;
    seen.set(step.block, nth);
    if (step.id.startsWith(`${step.block}-`)) step.id = nth === 1 ? step.block : `${step.block}.${nth}`;
  }
  return steps;
}
const one = (id: string, name: string, icon: string, steps: Step[], rest: Partial<Automation> = {}): Automation =>
  ({ id, name, icon, on: true, how: 'does', ready: true, locked: false, skips: { people: [], titles: [] }, ...rest, steps: named(steps) });

/** How often a task runs, as the choices of "Every so often" say it. Anything else stays the minutes it was. */
const often: Record<number, string> = { 1: 'minute', 5: '5-minutes', 10: '10-minutes', 30: '30-minutes', 60: 'hour', 360: '6-hours', 1440: 'day', 10080: 'week' };
export const oftenOf = (minutes: number) => often[minutes] ?? `${minutes}-minutes`;
export const minutesOf = (value: string) => +(Object.entries(often).find(([, name]) => name === value)?.[0] ?? /^(\d+)-minutes$/.exec(value)?.[1] ?? 60);

/** Coast's own tasks: the name people know them by, and the task the "Run a task" block calls it. */
export const tasks = [
  { id: 'library', name: 'Library', icon: 'library', which: 'library', needed: true, locked: true },
  { id: 'history', name: 'Watch history', icon: 'history', which: 'watch-history', needed: true, locked: true },
  { id: 'requests', name: 'Requests', icon: 'ticket', which: 'requests', needed: true, locked: false },
  { id: 'trakt', name: 'Trakt', icon: 'refresh', which: 'trakt', locked: false },
  { id: 'picks', name: 'Find suggestions', icon: 'sparkle', which: 'recommendations', locked: false },
  { id: 'taste', name: 'Work out matches', icon: 'sparkle', which: 'taste', locked: false },
  { id: 'details', name: 'Details and artwork', icon: 'image', which: 'details-and-artwork', locked: false },
  { id: 'copies', name: 'Artwork copies', icon: 'image', which: 'artwork-copies', locked: false },
  { id: 'worlds', name: 'Worlds', icon: 'globe', which: 'worlds', locked: false },
  { id: 'steam', name: 'Steam', icon: 'gamepad', which: 'steam', locked: false },
  { id: 'achievements', name: 'Game achievements', icon: 'star', which: 'game-achievements', locked: false },
  { id: 'games', name: 'Game details', icon: 'gamepad', which: 'game-details', locked: false },
  { id: 'live', name: 'Live activity', icon: 'broadcast', which: 'live-activity', locked: false },
  { id: 'streams', name: 'Server streams', icon: 'server', which: 'server-streams', locked: false },
  { id: 'updates', name: 'Changes from Jellyfin', icon: 'refresh', which: 'changes-from-jellyfin', locked: false },
  { id: 'catalogue', name: 'New titles and airtimes', icon: 'calendar', which: 'new-titles-and-airtimes', locked: false },
  // These have nothing to time: they go as soon as there is something for them.
  { id: 'letters', name: 'Emails and newsletters', icon: 'mail', which: 'emails-and-newsletters', starts: 'mail-due', locked: false },
  { id: 'hooks', name: 'Webhooks', icon: 'link', which: 'webhooks', starts: 'news-due', locked: false },
  { id: 'access', name: 'Memberships and access', icon: 'key', which: 'memberships-and-access', starts: 'access-ends', needed: true, locked: true },
  { id: 'follows', name: 'Followed shows', icon: 'bell', which: 'followed-shows', starts: 'season-due', locked: false },
  { id: 'reports', name: 'Reported problems', icon: 'warning', which: 'reported-problems', starts: 'problem-due', locked: false },
  { id: 'notices', name: 'Regular notes', icon: 'bell', which: 'regular-notes', starts: 'notes-due', locked: false },
  { id: 'stats', name: 'Statistics', icon: 'history', which: 'statistics', needed: true, locked: true },
  { id: 'tidy', name: 'Clean-up', icon: 'trash', which: 'clean-up', needed: true, locked: true },
  { id: 'backup', name: 'Backup', icon: 'save', which: 'backup', locked: true },
] as const;
/** The tasks by what they look after. */
export const taskGroups: { id: string; name: string; icon: string; has: string[] }[] = [
  { id: 'library', name: 'Library and history', icon: 'library', has: ['library', 'updates', 'history', 'trakt'] },
  { id: 'titles', name: 'Titles', icon: 'film', has: ['catalogue', 'details', 'copies', 'picks', 'taste', 'worlds'] },
  { id: 'games', name: 'Games', icon: 'gamepad', has: ['steam', 'achievements', 'games'] },
  { id: 'messages', name: 'Requests and messages', icon: 'ticket', has: ['requests', 'follows', 'reports', 'notices', 'letters', 'hooks'] },
  { id: 'server', name: 'Server', icon: 'server', has: ['live', 'streams', 'backup', 'access', 'stats', 'tidy'] },
];
export type TaskId = (typeof tasks)[number]['id'];
/** When a task runs today, read from the service it belongs to. */
export type Timing = { on: boolean; minutes?: number; at?: string; /** Whose clock `at` goes by. */ zone?: string; /** How often it looks at everything again, in hours, where the rest of the time it only takes what is new. */ full?: number };
/** A task as an automation: how often, at what time or what there has to be for it, then the task itself, at once and at full speed, as it has always run. */
export function taskOf(id: TaskId, { on, minutes, at, zone, full }: Timing): Automation {
  const task = tasks.find((one) => one.id === id)!;
  const start = 'starts' in task ? made(task.starts) : at ? made('nightly', { set: { at, zone: zone ?? 'UTC' }, plain: { at: 'Every day at', zone: 'Time zone' } })
    : full ? made('scan', { set: { often: oftenOf(minutes ?? 60), full: `${full}` }, plain: { often: 'Every', full: 'All of it every' } }) : made('every', { set: { often: oftenOf(minutes ?? 60) }, plain: { often: 'Every' } });
  return one(id, task.name, task.icon, [start, made('job', { set: { which: task.which, speed: 'full' } })], { about: 'tasks', on, locked: task.locked, ...('needed' in task ? { needed: true } : {}) });
}

/** The steps of a task for one of your own. What only starts a task becomes the same timing as anyone can set it. */
export const ownSteps = (steps: Step[]): Step[] => steps.map(({ id, block, set, ...rest }) => (block === 'scan' ? { ...made('every', { id, set: { often: set.often } }) } : block === 'nightly' ? made('time', { id, set: { often: 'day', at: set.at } }) : { id, block, set, ...rest }));

/** Steps saved before a block had one of its options get what that option starts with, or what it is set to in `usual`. */
export function filled(steps: Step[], usual: Step[] = []): Step[] {
  const ours = flat(usual);
  return steps.map((step) => {
    const block = blocks.find(({ id }) => id === step.block), like = ours.find(({ id, block }) => id === step.id && block === step.block);
    // What was only there as an example before it could be named goes back to the start.
    const lacks = (block?.options ?? []).filter((option) => !(option.id in step.set) || option.kind === 'choice' && option.from && ['film-night', 'members', 'admins'].includes(`${step.set[option.id]}`));
    return { ...step, ...(lacks.length && { set: { ...step.set, ...Object.fromEntries(lacks.map(({ id, start }) => [id, like?.set[id] ?? start])) } }), ...(step.ways && { ways: step.ways.map((way) => ({ ...way, steps: filled(way.steps, usual) })) }) };
  });
}

/** Everything but the tasks. Whatever sends people something new, or changes what they may do, starts off or in "Try out". */
export const ready = (): Automation[] => [
  one('queue', 'Queue requests', 'ticket', [made('request'), made('quota', { ways: { yes: [made('approve')], no: [made('until-quota'), made('approve')] } })], { about: 'requests' }),
  one('watch', 'Watch first', 'eye', [made('request'), made('started', { plain: { open: 'Not started, at most' }, ways: {
    yes: [made('approve')],
    no: [made('note', { set: { words: 'Start one of your last requests first' } }), made('until-watched'), made('approve')],
  } })], { about: 'requests', how: 'try' }),
  one('fair', 'Fair use', 'userCheck', [made('person'), made('habit', { plain: { last: 'Requests to look at', days: 'A request counts after', one: 'One episode counts as' }, ways: {
    most: [made('set', { set: { level: 'good' } })],
    some: [made('set', { set: { level: 'reduced' } })],
    few: [made('set', { set: { level: 'low' } })],
  } })], { about: 'requests', how: 'try' }),
  // Managed profiles follow the home they are in.
  one('earned', 'Quota they earn', 'ticket', [made('weekly', { set: { whose: 'members' }, plain: { day: 'Every week on' } }), made('lately', { plain: { days: 'Unwatched counts after', one: 'One episode counts as' }, ways: {
    'watched-most': [made('more-quota', { plain: { by: 'Goes up by', most: 'Up to' } })],
    'watched-few': [made('less-quota', { plain: { by: 'Goes down by', least: 'Down to' } })],
  } })], { about: 'requests', how: 'try' }),
  // Coast removes nothing itself: admins hear which titles can go, and take care of them.
  one('unwatched', 'Unwatched titles', 'eyeOff', [made('quiet', { plain: { days: 'Ask after' } }), made('keep', { plain: { days: 'Time to answer', last: 'Last reminder before' }, ways: {
    'keep-it': [made('save', { plain: { days: 'Ask again after' } })],
    'let-it-go': [made('note', { set: { who: 'admins', words: 'This one can go' } })],
    'no-answer': [made('set', { set: { level: 'down' } }), made('note', { set: { who: 'admins', words: 'Nobody said to keep this one' } })],
  } })], { about: 'requests', how: 'try' }),
  one('share', 'Share the bandwidth', 'broadcast', [made('audience', { set: { when: 'either' } }), made('share', { plain: { cap: 'For everyone together', most: 'Each, at most', least: 'Each, at least', split: 'Shared', full: 'When it’s full', when: 'Changes a stream', home: 'Leave out people at home' } })], { about: 'playback', how: 'try', locked: true }),
  one('more', 'Bitrate on request', 'hd', [made('access'), made('standing', { plain: { level: 'By itself from standing' }, ways: {
    yes: [made('bitrate', { plain: { to: 'Raised to', days: 'For' } })],
    no: [made('admin', { ways: { approve: [made('bitrate')], decline: [made('note', { set: { words: 'Not this time' } })] } })],
  } })], { about: 'playback', on: false }),
  one('episode', 'Next episode is ready', 'play', [made('playable'), made('note')], { on: false }),
  one('failed', 'Tell admins when something fails', 'warning', [made('fails'), made('note', { set: { who: 'admins' } })]),
  one('asleep', 'Still watching?', 'eye', [made('audience'), made('wait', { set: { for: '4' } }), made('still', { ways: { 'no-answer': [made('stop')] } })], { about: 'playback', on: false }),
  one('round-up', 'Weekly round-up', 'mail', [made('time'), made('round-up', { set: { who: 'everyone', of: ['new-titles', 'requests'] } })], { on: false }),
];

/** What never waits, slows down or turns off, so there is nothing to set. */
export const always: { label: string; icon: string }[] = [
  { label: 'Playback and progress', icon: 'play' }, { label: 'What people mark and rate', icon: 'check' }, { label: 'Sign-in and access', icon: 'key' },
];

/** Something to start your own with. */
export const starters: { id: string; name: string; icon: string; steps: () => Step[] }[] = [
  { id: 'way', name: 'Run a task when it’s quiet', icon: 'moon', steps: () => [made('every', { set: { often: 'day' } }), made('until-quiet'), made('job')] },
  { id: 'ends', name: 'A membership is about to end', icon: 'key', steps: () => [made('member'), made('note', { set: { who: 'admins' } })] },
  { id: 'asked', name: 'Ask an admin about every request', icon: 'shield', steps: () => [made('request'), made('admin', { ways: { approve: [made('approve')], decline: [made('decline')] } })] },
  { id: 'night', name: 'A note on Friday', icon: 'calendar', steps: () => [made('time'), made('note', { set: { who: 'me', words: 'Movie night?' } })] },
];
