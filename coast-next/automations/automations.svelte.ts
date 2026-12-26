// The automations there are, what they are set to, and what they are made of. All made up, and kept for as long as the page is open.
import type { IconName } from '../../coastal';
import { all, type Scope } from './blocks';
import { again, another, lacks, made, type Step } from './steps';

/** One time it did something, or would have. `ways` are the ones it took, as `step/way`. */
export type Run = { id: string; title: string; line: string; when: string; ways: string[] };
export type Automation = {
  id: string; name: string; icon: IconName;
  /** Whose it is, when a member made it. It then only ever acts for them. */
  by?: string;
  /** Where it stands. Your own have none. */
  about?: 'requests' | 'playback' | 'tasks';
  on: boolean;
  /** Only writes down what it would do, asks an admin each time, or does it. */
  how: 'try' | 'ask' | 'does';
  /** Came with Coast, so it can be put back to how it was, and not deleted. */
  ready?: true;
  /** Only the owner changes it. An admin sees all of it. */
  locked: boolean;
  /** Coast can’t do without it: whenever this does not run it, Coast does, on its default timing. */
  needed?: true;
  /** When it runs next, or what it waits for. */
  next?: string;
  skips: { people: string[]; titles: string[] };
  steps: Step[];
  runs: Run[];
};

type Task = { every?: string; steps?: Step[] } & Partial<Automation>;
/** Something Coast does by itself: every so often, and by default at once. */
const task = (id: string, name: string, icon: IconName, which: string, { every = 'hour', steps, ...rest }: Task): Automation => ({
  id, name, icon, about: 'tasks', on: true, how: 'does', ready: true, locked: false, skips: { people: [], titles: [] }, runs: [], ...rest,
  steps: steps ?? [made('every', { set: { often: every }, plain: { often: 'Every' } }), made('job', { set: { which }, plain: { speed: 'Speed' } })],
});
/** Goes on at once when it is quiet already. */
const quiet = (hours: string, streams = '0') => made('until-quiet', { set: { latest: hours, streams }, plain: { streams: 'Quiet means streams, at most', latest: 'Waits no longer than' } });

const ready = (): Automation[] => [
  { id: 'queue', name: 'Queue requests', icon: 'ticket', about: 'requests', locked: false, on: true, how: 'does', ready: true, skips: { people: [], titles: [] },
    steps: [made('request'), made('quota', { id: 'quota', ways: {
      yes: [made('wait', { plain: { for: 'Wait before approving' } }), made('approve')],
      no: [made('until-quota'), made('approve')],
    } })],
    runs: [
      { id: '1', title: 'Low Sun', line: 'Held for June until there is quota', when: '18:20', ways: ['quota/no'] },
      { id: '2', title: 'The Amber Route', line: 'Sent to Seerr for Rowan', when: '11:05', ways: ['quota/yes'] },
    ] },
  { id: 'watch', name: 'Watch first', icon: 'eye', about: 'requests', locked: false, on: true, how: 'try', ready: true, skips: { people: [], titles: [] },
    steps: [made('request'), made('started', { id: 'started', plain: { open: 'Not started, at most' }, ways: {
      yes: [made('approve')],
      no: [made('note', { set: { words: 'Start one of your last requests first' } }), made('until-watched'), made('approve')],
    } })],
    runs: [
      { id: '1', title: 'Understory', line: 'Would have held it for Pip', when: 'Yesterday', ways: ['started/no'] },
      { id: '2', title: 'Hollow Tide', line: 'Would have sent it for Rowan', when: 'Monday', ways: ['started/yes'] },
    ] },
  { id: 'fair', name: 'Fair use', icon: 'userCheck', about: 'requests', locked: false, on: true, how: 'try', ready: true, skips: { people: ['morgan'], titles: [] },
    steps: [made('person'), made('habit', { id: 'habit', plain: { last: 'Requests to look at', days: 'A request counts after', one: 'One episode counts as' }, ways: {
      most: [made('set', { set: { level: 'good' } }), made('limit')],
      some: [made('set', { set: { level: 'reduced' } }), made('limit', { set: { share: 'half' }, plain: { share: 'Quota at Reduced' } })],
      few: [made('set', { set: { level: 'low' } }), made('limit', { set: { share: 'a-quarter' }, plain: { share: 'Quota at Low' } })],
    } })],
    runs: [] },
  { id: 'unwatched', name: 'Unwatched titles', icon: 'eyeOff', about: 'requests', locked: false, on: true, how: 'ask', ready: true, skips: { people: [], titles: ['saltglass'] },
    steps: [made('quiet', { plain: { days: 'Ask after' } }), made('keep', { id: 'keep', plain: { days: 'Time to answer', last: 'Last reminder before' }, ways: {
      'keep-it': [made('save', { plain: { days: 'Ask again after' } })],
      'let-it-go': [made('remove')],
      'no-answer': [made('set', { set: { level: 'down' } }), made('remove')],
    } })],
    runs: [
      { id: '1', title: 'Parallax Motel', line: 'June wants to keep it', when: 'Tuesday', ways: ['keep/keep-it'] },
      { id: '2', title: 'Emberline', line: 'Sol didn’t answer', when: '12 December', ways: ['keep/no-answer'] },
    ] },
  { id: 'share', name: 'Share the bandwidth', icon: 'broadcast', about: 'playback', on: true, how: 'try', ready: true, locked: true, skips: { people: [], titles: [] },
    steps: [made('audience'), made('share', { id: 'share', plain: { cap: 'For everyone together', most: 'Each, at most', least: 'Each, at least', split: 'Shared', full: 'When it’s full', when: 'Changes a stream', home: 'Leave out people at home' } })],
    runs: [{ id: '1', title: '3 watching', line: 'Would have given Rowan 41 Mbps', when: '19:40', ways: [] }] },
  { id: 'more', name: 'Bitrate on request', icon: 'hd', about: 'playback', on: true, how: 'does', ready: true, locked: false, skips: { people: [], titles: [] },
    steps: [made('access'), made('standing', { id: 'standing', plain: { level: 'By itself from standing' }, ways: { yes: [made('bitrate', { plain: { to: 'Raised to', days: 'For' } })], no: [made('admin', { ways: { approve: [made('bitrate')], decline: [made('note')] } })] } })],
    runs: [{ id: '1', title: 'Rowan', line: '80 Mbps for 3 days', when: 'Tuesday', ways: ['standing/yes'] }] },
  task('library', 'Library', 'library', 'library', { needed: true, locked: true, next: 'Waits until it’s quiet',
    steps: [made('every', { set: { often: '10-minutes' }, plain: { often: 'Every' } }), quiet('6', '2'), made('job', { plain: { speed: 'Speed' } })],
    runs: [{ id: '1', title: 'Waited 40 minutes', line: '3 people were watching', when: '18:05', ways: [] }, { id: '2', title: 'Ran at once', line: '12 new titles', when: '17:15', ways: [] }] }),
  task('history', 'Watch history', 'history', 'watch-history', { every: '10-minutes', needed: true, locked: true, next: 'In 4 minutes' }),
  task('requests', 'Requests', 'ticket', 'requests', { every: 'minute', needed: true, next: 'In a minute' }),
  task('trakt', 'Trakt', 'refresh', 'trakt', { next: 'In 25 minutes' }),
  task('picks', 'Recommendations', 'sparkle', 'recommendations', { next: 'In 25 minutes' }),
  task('details', 'Details and artwork', 'image', 'details-and-artwork', { next: 'Sunday', steps: [made('every', { set: { often: 'week' }, plain: { often: 'Every' } }), quiet('24'), made('job', { set: { which: 'details-and-artwork' }, plain: { speed: 'Speed' } })] }),
  task('steam', 'Steam', 'gamepad', 'steam', { on: false }),
  task('backup', 'Backup', 'save', 'backup', { locked: true, next: 'Tonight, 03:30', steps: [made('time', { set: { often: 'day', at: '03:30' }, plain: { often: 'Every', at: 'At' } }), quiet('2'), made('job', { set: { which: 'backup', speed: 'full' } })],
    runs: [{ id: '1', title: 'Backed up', line: 'After 10 minutes, once it was quiet', when: '03:40', ways: [] }] }),
];

/** What never waits, slows down or turns off, so there is nothing to set. */
export const always: { label: string; icon: IconName }[] = [
  { label: 'Playback and progress', icon: 'play' }, { label: 'What people mark and rate', icon: 'check' }, { label: 'Sign-in and access', icon: 'key' }, { label: 'Clean-up', icon: 'trash' },
];

/** Something to start your own with. */
export const starters: { id: string; name: string; icon: IconName; steps: () => Step[] }[] = [
  { id: 'episode', name: 'Next episode is ready', icon: 'play', steps: () => [made('playable'), made('hours', { ways: { yes: [made('note', { set: { who: 'me' } })], no: [made('until'), made('note', { set: { who: 'me' } })] } })] },
  { id: 'tidy', name: 'Watched leaves the list', icon: 'check', steps: () => [made('watched'), made('unlist'), made('list', { set: { which: 'watched' } })] },
  { id: 'shorts', name: 'Short films to Film night', icon: 'list', steps: () => [made('listed'), made('title', { set: { kinds: ['films'] }, ways: { yes: [made('list', { set: { which: 'film-night' } })] } })] },
  { id: 'sorted', name: 'Best match on top', icon: 'star', steps: () => [made('listed'), made('sort', { set: { by: 'best-match-first' } })] },
  { id: 'asleep', name: 'Still watching?', icon: 'eye', steps: () => [made('audience'), made('wait', { set: { for: '4' } }), made('still', { ways: { 'no-answer': [made('stop')] } })] },
  { id: 'way', name: 'Make way for playback', icon: 'pause', steps: () => [made('busy'), made('slow', { set: { to: 'a-stop' } })] },
  { id: 'friday', name: 'Friday film night', icon: 'party', steps: () => [made('time'), made('plan')] },
  { id: 'round-up', name: 'Weekly round-up', icon: 'mail', steps: () => [made('time'), made('round-up')] },
  { id: 'season', name: 'Snow in December', icon: 'snow', steps: () => [made('time', { set: { often: 'month' } }), made('season')] },
  { id: 'failed', name: 'Tell me when something fails', icon: 'warning', steps: () => [made('fails'), made('note', { set: { who: 'admins' } })] },
];

export class Automations {
  all = $state<Automation[]>(ready());
  /** Who looks at them: the owner changes everything, an admin what is not locked. */
  as = $state<'owner' | 'admin'>('owner');
  /** Who paused them all. An admin’s pause leaves the locked ones going. */
  paused = $state<'' | 'owner' | 'admin'>('');
  /** What members may do with each sort of automation. The last two are never theirs. */
  members = $state<Record<'lists' | 'notes' | 'requests', string>>({ lists: 'on', notes: 'on', requests: 'off' });
  /** What someone may use, to make one of their own or only to turn one on. */
  may = (who: string | undefined, how: 'make' | 'on' = 'make'): ReadonlySet<Scope> => (who === undefined ? all : new Set((['lists', 'notes', 'requests'] as const).filter((one) => this.members[one] === 'make' || this.members[one] === how)));
  /** Whether the server has the part that runs them. Without it everything can still be set, and says so. */
  runs = $state(true);
  /** Set by hand by an admin, by person. Left out, it is worked out. */
  byHand = $state<Record<string, string>>({});

  mine = (one: Automation) => !one.by && (!one.locked || this.as === 'owner');
  one = (id: string) => this.all.find((one) => one.id === id);
  /** How it is, in as few words as say it. */
  state(one: Automation) {
    const rests = !one.on ? 'Off' : !this.runs ? 'Not running yet' : lacks(one.steps) ? 'Needs a look' : this.paused && (!one.locked || this.paused === 'owner') ? 'Paused' : undefined;
    // Without automations Coast does all its tasks as it always has.
    return rests ? (one.needed || (one.about === 'tasks' && rests === 'Not running yet') ? 'Default timing' : rests) : { try: 'Trying out', ask: 'Asks you first', does: 'On' }[one.how];
  }
  /** What stands under its name: when it runs next, as long as that is up to it. */
  next = (one: Automation) => (this.state(one) === 'On' ? one.next : undefined);
  /** Does it once now, whatever its timing. */
  now(one: Automation) {
    one.runs = [{ id: another('run'), title: 'Run by hand', line: this.as === 'owner' ? 'By the owner' : 'By an admin', when: 'Now', ways: [] }, ...one.runs];
  }
  make(from?: (typeof starters)[number], by?: string): string {
    const id = another('own');
    this.all.push({ id, by, name: from?.name ?? 'New automation', icon: from?.icon ?? 'sparkle', on: false, how: 'try', locked: false, skips: { people: [], titles: [] }, steps: from?.steps() ?? [], runs: [] });
    return id;
  }
  copy(one: Automation): string {
    const id = another('own');
    this.all.push({ id, by: one.by, name: `${one.name} copy`, icon: one.icon, on: false, how: 'try', locked: false, skips: { people: [], titles: [] }, steps: one.steps.map(again), runs: [] });
    return id;
  }
  drop(id: string) { this.all = this.all.filter((one) => one.id !== id); }
  /** As it came with Coast. Whether it is on stays. */
  reset(one: Automation) {
    const first = ready().find(({ id }) => id === one.id);
    if (first) { one.steps = first.steps; one.how = first.how; one.skips = first.skips; }
  }
}

/** Who asks for things, how that went, and what waits. */
export const levels = [{ value: 'good', label: 'Good' }, { value: 'reduced', label: 'Reduced' }, { value: 'low', label: 'Low' }];
export const habits = [
  { id: 'rowan', watched: 9, of: 10, level: 'good' }, { id: 'pip', watched: 5, of: 10, level: 'reduced' },
  { id: 'june', watched: 6, of: 10, level: 'reduced' }, { id: 'sol', watched: 2, of: 10, level: 'low' },
];
