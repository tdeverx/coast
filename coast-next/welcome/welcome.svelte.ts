// Where Welcome back is: the greeting the sidebar opens with, or skipped to what the sidebar always shows.
import type { Hub } from '../hub/sidebar.svelte';
import { asked, later, lists, stories, streams, tastes, type Away, type Story } from './list';

type Stream = (typeof streams)[number] & { now: number };
/** How long Undo is there, in seconds. */
const undo = 6;

export class Welcome {
  /** The greeting is what the sidebar shows. Closing the sidebar leaves it there for the next time, only a skip ends it. */
  greets = $state(true);
  /** How often it was opened, so each time it is told from the start. */
  times = $state(0);
  away = $state<Away>('day');
  answers = $state<Record<string, boolean>>({});
  /** What was put away for later, or asked to be reminded of. */
  kept = $state<Record<string, boolean>>({});
  /** The sentence of the greeting that is read, and whether the greeting over it has been scrolled away. */
  read = $state<string>();
  deep = $state(false);
  streams = $state.raw<Stream[]>(streams.map((one) => ({ ...one, now: one.rate })));
  /** Whose stream was stopped a moment ago. */
  stopped = $state<string>();
  /** Whose stream is looked at. */
  picked = $state<string>();
  later = $state.raw(later);
  asked = $state.raw<readonly (typeof asked)[number][]>(asked);
  /** What you said about your taste, by what it is about. */
  taste = $state<Record<string, string | undefined>>(Object.fromEntries(tastes.map(({ name, how }) => [name, how])));
  readonly likes = $derived(Object.values(this.taste).filter((how) => how === 'love' || how === 'like').length);
  readonly lists = lists;
  /** Which page of what is yours the sidebar is on, and how far into it. */
  at = $state.raw<string[]>([]);
  #undo: ReturnType<typeof setTimeout> | undefined;
  #pulse: ReturnType<typeof setInterval>;
  constructor(private hub: Hub) {
    // by hand: as often as a server would say so, and by as much as a stream goes up and down
    this.#pulse = setInterval(() => { this.streams = this.streams.map((one) => ({ ...one, now: Math.max(1, Math.round(one.rate * (0.9 + Math.random() * 0.2))) })); }, 2000);
  }
  readonly stories = $derived(stories.filter(({ when, admin }) => when.includes(this.away) && (!admin || this.hub.admin)));
  readonly playing = $derived(this.streams.filter(({ who }) => who !== this.stopped));
  readonly rate = $derived(this.playing.reduce((all, { now }) => all + now, 0));

  readonly page = $derived.by(() => { const [first, second] = this.at; return first && { id: this.at.join('/'), title: second ? this.lists.find(({ id }) => id === second)!.name : { later: 'Later', lists: 'Lists', requests: 'Your requests', taste: 'Your taste' }[first]! }; });
  into = (...at: string[]) => { this.at = at; };
  out = () => { this.at = this.at.slice(0, -1); };
  drop(title: string) { this.later = this.later.filter((one) => one.title !== title); }
  cancel(title: string) { this.asked = this.asked.filter((one) => one.title !== title); }

  /** The sidebar opens with it. */
  show() { this.times += 1; this.greets = true; this.at = []; this.hub.home(); this.hub.who = false; this.hub.open = true; }
  skip = () => { this.greets = false; };
  /** Starts over, for trying it. */
  start(away = this.away) { this.away = away; this.answers = {}; this.kept = {}; this.later = later; this.asked = asked; this.show(); }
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
