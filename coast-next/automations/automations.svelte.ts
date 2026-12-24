// The automations there are, what they are set to, and what they are made of. All made up, and kept for as long as the page is open.
import type { IconName } from '../../coastal';
import { again, another, made, type Step } from './steps';

/** One time it did something, or would have. `ways` are the ones it took, as `step/way`. */
export type Run = { id: string; title: string; line: string; when: string; ways: string[] };
export type Automation = {
  id: string; name: string; icon: IconName;
  on: boolean;
  /** Only writes down what it would do, asks an admin each time, or does it. */
  how: 'try' | 'ask' | 'does';
  /** Came with Coast, so it can be put back to how it was, and not deleted. */
  ready?: true;
  skips: { people: string[]; titles: string[] };
  steps: Step[];
  runs: Run[];
};

const ready = (): Automation[] => [
  { id: 'queue', name: 'Queue requests', icon: 'ticket', on: true, how: 'does', ready: true, skips: { people: [], titles: [] },
    steps: [made('request'), made('quota', { id: 'quota', ways: {
      yes: [made('wait', { plain: { for: 'Wait before approving' } }), made('approve')],
      no: [made('until-quota'), made('approve')],
    } })],
    runs: [
      { id: '1', title: 'Low Sun', line: 'Held for June until there is quota', when: '18:20', ways: ['quota/no'] },
      { id: '2', title: 'The Amber Route', line: 'Sent to Seerr for Rowan', when: '11:05', ways: ['quota/yes'] },
    ] },
  { id: 'watch', name: 'Watch first', icon: 'eye', on: true, how: 'try', ready: true, skips: { people: [], titles: [] },
    steps: [made('request'), made('started', { id: 'started', plain: { open: 'Not started, at most' }, ways: {
      yes: [made('approve')],
      no: [made('note', { set: { words: 'Start one of your last requests first' } }), made('until-watched'), made('approve')],
    } })],
    runs: [
      { id: '1', title: 'Understory', line: 'Would have held it for Pip', when: 'Yesterday', ways: ['started/no'] },
      { id: '2', title: 'Hollow Tide', line: 'Would have sent it for Rowan', when: 'Monday', ways: ['started/yes'] },
    ] },
  { id: 'fair', name: 'Fair use', icon: 'userCheck', on: true, how: 'try', ready: true, skips: { people: ['morgan'], titles: [] },
    steps: [made('person'), made('habit', { id: 'habit', plain: { last: 'Requests to look at', days: 'A request counts after', one: 'One episode counts as' }, ways: {
      most: [made('set', { set: { level: 'good' } }), made('limit')],
      some: [made('set', { set: { level: 'reduced' } }), made('limit', { set: { share: 'half' }, plain: { share: 'Quota at Reduced' } })],
      few: [made('set', { set: { level: 'low' } }), made('limit', { set: { share: 'a-quarter' }, plain: { share: 'Quota at Low' } })],
    } })],
    runs: [] },
  { id: 'unwatched', name: 'Unwatched titles', icon: 'eyeOff', on: true, how: 'ask', ready: true, skips: { people: [], titles: ['saltglass'] },
    steps: [made('quiet', { plain: { days: 'Ask after' } }), made('keep', { id: 'keep', plain: { days: 'Time to answer', last: 'Last reminder before' }, ways: {
      'keep-it': [made('save', { plain: { days: 'Ask again after' } })],
      'let-it-go': [made('remove')],
      'no-answer': [made('set', { set: { level: 'down' } }), made('remove')],
    } })],
    runs: [
      { id: '1', title: 'Parallax Motel', line: 'June wants to keep it', when: 'Tuesday', ways: ['keep/keep-it'] },
      { id: '2', title: 'Emberline', line: 'Sol didn’t answer', when: '12 December', ways: ['keep/no-answer'] },
    ] },
];

/** Something to start your own with. */
export const starters: { id: string; name: string; icon: IconName; steps: () => Step[] }[] = [
  { id: 'episode', name: 'Next episode is ready', icon: 'play', steps: () => [made('playable'), made('hours', { ways: { yes: [made('note', { set: { who: 'me' } })], no: [made('until'), made('note', { set: { who: 'me' } })] } })] },
  { id: 'untouched', name: 'Clear out what I left', icon: 'bookmark', steps: () => [made('quiet', { set: { days: '60' } }), made('pick', { ways: { keep: [made('save')] } })] },
  { id: 'bitrate', name: 'More bitrate on request', icon: 'hd', steps: () => [made('access'), made('standing', { ways: { yes: [made('bitrate')], no: [made('admin', { ways: { approve: [made('bitrate')], decline: [made('note')] } })] } })] },
  { id: 'friday', name: 'Friday film night', icon: 'party', steps: () => [made('time'), made('plan')] },
  { id: 'failed', name: 'Tell me when something fails', icon: 'warning', steps: () => [made('fails'), made('note', { set: { who: 'admins' } })] },
];

export class Automations {
  all = $state<Automation[]>(ready());
  paused = $state(false);
  /** Who can make their own. */
  makers = $state('admins');
  /** Whether the server has the part that runs them. Without it everything can still be set, and says so. */
  runs = $state(true);
  /** Set by hand by an admin, by person. Left out, it is worked out. */
  byHand = $state<Record<string, string>>({});

  one = (id: string) => this.all.find((one) => one.id === id);
  /** How it is, in as few words as say it. */
  state = (one: Automation) => (!one.on ? 'Off' : !this.runs ? 'Not running yet' : this.paused ? 'Paused' : { try: 'Trying out', ask: 'Asks you first', does: 'On' }[one.how]);
  make(from?: (typeof starters)[number]): string {
    const id = another('own');
    this.all.push({ id, name: from?.name ?? 'New automation', icon: from?.icon ?? 'sparkle', on: false, how: 'try', skips: { people: [], titles: [] }, steps: from?.steps() ?? [], runs: [] });
    return id;
  }
  copy(one: Automation): string {
    const id = another('own');
    this.all.push({ id, name: `${one.name} copy`, icon: one.icon, on: false, how: 'try', skips: { people: [], titles: [] }, steps: one.steps.map(again), runs: [] });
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
