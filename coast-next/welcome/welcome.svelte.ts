// What Welcome back is on. Both forms read this one, so an answer given in one is given in the other.
import type { Hub } from '../hub/sidebar.svelte';
import { stories, streams, type Away, type Story } from './list';

export type Form = 'full' | 'side';
type Stream = (typeof streams)[number] & { now: number };
/** How long Undo is there, in seconds. */
const undo = 6;

export class Welcome {
  form = $state<Form>('full');
  /** It is there, in whichever form. */
  on = $state(true);
  /** Closed before the end, so the hub keeps a row that leads back. */
  left = $state(false);
  /** How often it was opened, so each time it is told from the start. */
  times = $state(0);
  away = $state<Away>('day');
  answers = $state<Record<string, boolean>>({});
  /** What was put away for later, or asked to be reminded of. */
  kept = $state<Record<string, boolean>>({});
  streams = $state.raw<Stream[]>(streams.map((one) => ({ ...one, now: one.rate })));
  /** Whose stream was stopped a moment ago. */
  stopped = $state<string>();
  /** Whose stream is looked at. */
  picked = $state<string>();
  #undo: ReturnType<typeof setTimeout> | undefined;
  #pulse: ReturnType<typeof setInterval>;
  constructor(private hub: Hub) {
    // by hand: as often as a server would say so, and by as much as a stream goes up and down
    this.#pulse = setInterval(() => { this.streams = this.streams.map((one) => ({ ...one, now: Math.max(1, Math.round(one.rate * (0.9 + Math.random() * 0.2))) })); }, 2000);
  }
  readonly stories = $derived(stories.filter(({ when, admin }) => when.includes(this.away) && (!admin || this.hub.admin)));
  readonly playing = $derived(this.streams.filter(({ who }) => who !== this.stopped));
  readonly rate = $derived(this.playing.reduce((all, { now }) => all + now, 0));

  show(form: Form) { this.times += 1; this.form = form; this.on = true; this.left = false; if (form === 'side') { this.hub.home(); this.hub.who = false; this.hub.open = true; } else this.hub.open = false; }
  /** Read to the end. */
  done = () => { this.on = false; this.left = false; };
  close = () => { this.on = false; this.left = true; };
  /** Starts over, for trying it. */
  start(away = this.away) { this.away = away; this.answers = {}; this.kept = {}; this.show(this.form); }
  answer(story: Story, yes: boolean) {
    this.answers = { ...this.answers, [story.id]: yes };
    const { going } = this.hub;
    if (story.id !== 'party') return;
    if (yes) going.accept('night-ferry', ['Joss', 'Devi']); else going.parties = going.parties.filter(({ film }) => film !== 'night-ferry');
  }
  keep(id: string) { this.kept = { ...this.kept, [id]: !this.kept[id] }; }
  stop(who: string) { clearTimeout(this.#undo); if (this.stopped) this.#drop(); this.stopped = who; this.picked = undefined; this.#undo = setTimeout(() => this.#drop(), undo * 1000); }
  back = () => { clearTimeout(this.#undo); this.stopped = undefined; };
  #drop() { this.streams = this.streams.filter(({ who }) => who !== this.stopped); this.stopped = undefined; }
  end() { clearInterval(this.#pulse); clearTimeout(this.#undo); }
}
