// A party before anyone is asked: how it goes, who comes, what is on, and when. The page asks for one at a time, and nothing of it is kept until they are asked.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { lets, most, type PartyLets, type PlannedParty } from '#lib/planning/parties.js';
import { isOver, isoOf, momentOf, WEEK } from './moments';
import type { Begins } from './opening';

export type Step = 'how' | 'who' | 'what' | 'when';
export const steps: Step[] = ['how', 'who', 'what', 'when'];
export const isStep = (at: string): at is Step => steps.includes(at as Step);

export class Draft {
  /** The party this changes. */
  readonly of?: PlannedParty;
  /** The club whose evening it is. */
  readonly club?: Begins['club'];
  name = $state('');
  titles = $state.raw<ShelfItem[]>([]);
  who = $state.raw<string[]>([]);
  pause = $state(15);
  picked = $state.raw<string[]>([]);
  /** How many days there are to choose from. */
  days = $state(WEEK);
  note = $state('');
  /** The ticket: the picture of one that is on, by its id. Nothing is the first one's. */
  look = $state<string | null>(null);
  /** What whoever comes may do. */
  lets = $state<PartyLets>({ ...lets });
  /** Minutes before it. */
  remind = $state(15);
  /** The search is open. */
  finding = $state(false);

  constructor({ titles = [], friends = [], club, of }: Begins & { of?: PlannedParty } = {}) {
    this.titles = titles.slice(0, most.titles); this.who = friends; this.club = of?.club ?? club;
    if (!of) return;
    this.of = of; this.name = of.name ?? ''; this.titles = of.titles; this.pause = of.pause; this.note = of.note ?? ''; this.look = of.look; this.lets = { ...of.lets }; this.remind = of.remind;
    this.who = of.asked.map(({ id }) => id);
    this.picked = (of.startsAt ? [of.startsAt] : of.slots).map(momentOf);
    // As many weeks as it takes to see all of them.
    const last = Math.max(0, ...this.picked.map((one) => (new Date(isoOf(one)).getTime() - Date.now()) / 86_400_000));
    this.days = WEEK * Math.ceil((last + 1) / WEEK);
  }
  readonly blank = $derived(!this.titles.length && !this.who.length && !this.picked.length && !this.name.trim() && !this.note.trim());
  has = (step: Step) => (step === 'how' ? true : step === 'who' ? this.who.length > 0 : step === 'what' ? this.titles.length > 0 : this.picked.some((one) => !isOver(one)));
  /** All of it is there, however someone got to the last page. */
  readonly whole = $derived(steps.every((step) => this.has(step)));
  brings = (id: string) => { this.who = this.who.includes(id) ? this.who.filter((one) => one !== id) : this.who.length < most.asked ? [...this.who, id] : this.who; };
  shows = (title: ShelfItem) => { this.titles = this.titles.some(({ id }) => id === title.id) ? this.titles.filter(({ id }) => id !== title.id) : this.titles.length < most.titles ? [...this.titles, title] : this.titles; };
  /** So many places later, or earlier. */
  shifts = (id: string, by: number) => {
    const from = this.titles.findIndex((one) => one.id === id), to = from + by, all = [...this.titles];
    if (from < 0 || to < 0 || to >= all.length) return;
    all.splice(to, 0, ...all.splice(from, 1)); this.titles = all;
  };
  /** One is the time, several are for everyone to choose from. */
  picks = (moment: string) => { this.picked = this.picked.includes(moment) ? this.picked.filter((one) => one !== moment) : this.picked.length < most.slots ? [...this.picked, moment] : this.picked; };
  /** As the server takes it. A moment that passed while someone thought about it is no longer one. */
  get body() {
    const at = this.picked.filter((one) => !isOver(one)).map(isoOf).sort();
    return { name: this.name.trim() || null, titles: this.titles.map(({ id }) => id), friends: this.who, pause: this.pause, note: this.note.trim() || null, look: this.look, lets: { ...this.lets }, remind: this.remind, ...(at.length > 1 ? { slots: at } : { startsAt: at[0]! }), ...(this.club && !this.of && { club: this.club.id }) };
  }
}
