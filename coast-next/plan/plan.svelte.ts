// A party before it starts: what, with whom and when, in any order. Every idea fills in this same plan, so they only differ in how. The friends, when they are free and what they answer are made up.
import type { Face } from '../../coastal';
import { friends as known, type Friend } from '../friends/who';
import { titles as all, type Title } from '../search/brain/library';
import { LONG, clock, movie, set, spoken } from '../spruce/data';

/** Where it was started from, which is what the plan knows already. */
export type From = 'movie' | 'friend' | 'nothing' | 'set';
export type Slot = { day: number; at: number };
/** The questions of a plan that asks them one at a time. */
export type Step = 'how' | 'who' | 'what' | 'when';
/** In the joined one: everything about it first, and whom to ask last. */
export const steps: Step[] = ['how', 'what', 'when', 'who'];
export const tones = [{ id: 'info', name: 'Blue' }, { id: 'success', name: 'Green' }, { id: 'warning', name: 'Amber' }, { id: 'danger', name: 'Red' }] as const;
export const before = [{ minutes: 5, name: '5 min before' }, { minutes: 15, name: '15 min before' }, { minutes: 30, name: '30 min before' }, { minutes: 60, name: '1 hr before' }, { minutes: 1440, name: '1 day before' }];
export type Answer = 'yes' | 'no';

const order = ['joss', 'devi', 'mira', 'theo', 'ana', 'wren', 'noor', 'oskar'];
export const friends: Friend[] = order.map((id) => known.find((one) => one.id === id)!);
export const faceOf = (name: string): Face => { const { art } = friends.find((one) => one.name === name)!; return { name, art }; };
export const long = (one: Title) => one.minutes ?? LONG;
export const here = all.filter((one) => one.kind === 'movie' && one.here && one.tall && one.wide);

const today = new Date();
/** Today and what comes after it, as far as anyone plans. */
export const ahead = Array.from({ length: 56 }, (_, i) => {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i), name = date.toLocaleDateString('en-GB', { weekday: 'long' });
  // Past the week a name alone could be any of them.
  return { day: i, date: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), short: name.slice(0, 3), label: i === 0 ? 'Tonight' : i === 1 ? 'Tomorrow' : i < 7 ? name : `${name.slice(0, 3)} ${date.getDate()} ${date.toLocaleDateString('en-GB', { month: 'short' })}` };
});
/** This week. */
export const days = ahead.slice(0, 8);
export const times = [19 * 60, 19 * 60 + 30, 20 * 60, 20 * 60 + 30, 21 * 60, 21 * 60 + 30];
/** From when someone is usually around that day. In Coast that comes from when they watch, for friends who share it. */
export const freeFrom = (name: string, day: number) => { const i = friends.findIndex((one) => one.name === name), hours = [18.25, 19.25, 20.25, 21.25, 22.25]; return hours[(i + day * 2) % hours.length]! * 60; };
export const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);
/** Whether it is on someone's list. Made up, but the same every time. */
export const wanting = (name: string, id: string) => { const who = friends.findIndex((one) => one.name === name), which = here.findIndex((one) => one.id === id); return (which * 5 + who * 3 + ((which * who) % 4)) % 7 < 3; };
/** What is on the lists of whoever is picked: what most of them want comes first, so it changes with everyone who comes or goes. */
export const liked = (who: string[]) => { const many = ({ id }: Title) => who.filter((name) => wanting(name, id)).length; return here.filter((one) => one.id !== movie.id && many(one)).toSorted((one, other) => many(other) - many(one)).slice(0, 9); };

export class Plan {
  titles = $state.raw<Title[]>([]);
  who = $state.raw<string[]>([]);
  /** What whoever plans it calls it. */
  called = $state('');
  /** What the ticket is made of: the picture of one that is on, or a colour. */
  look = $state<string>('');
  /** Goes with the invite. */
  note = $state('');
  /** What whoever comes may do: bring someone, say what else could be on, and pause and skip. */
  lets = $state({ bring: false, suggest: true, control: false });
  /** How long before it everyone hears of it, in minutes. */
  remind = $state(15);
  /** What someone would like to have on too, and who else would. */
  ideas = $state.raw<Record<string, string[]>>({});
  now = $state(false);
  day = $state(0);
  at = $state<number>();
  /** Between two movies, in minutes. */
  pause = $state(15);
  /** They choose the time, out of `offers`. */
  choose = $state(false);
  /** Several moments to choose from, in place of one. */
  offers = $state.raw<Slot[]>([]);
  asked = $state(false);
  step = $state<Step>('who');
  answers = $state.raw<Record<string, Answer>>({});
  /** Who can make which of the moments, by `keyOf`. */
  votes = $state.raw<Record<string, string[]>>({});
  /** Someone would rather have it later. */
  wish = $state.raw<{ name: string } & Slot>();
  #clocks: ReturnType<typeof setTimeout>[] = [];

  constructor(from: From) {
    if (from === 'movie') this.titles = [movie];
    if (from === 'friend') { this.who = ['Joss']; this.step = 'what'; }
    if (from === 'set') this.titles = set.titles.filter(({ here }) => here);
  }
  readonly minutes = $derived(this.titles.reduce((sum, one) => sum + long(one), 0) + Math.max(0, this.titles.length - 1) * this.pause);
  readonly faces = $derived(this.who.map(faceOf));
  readonly what = $derived(!this.titles.length ? 'A movie' : this.titles.length === 1 ? this.titles[0]!.name : `${this.titles.length} movies`);
  readonly name = $derived(this.called.trim() || this.what);
  readonly set = $derived(this.now || this.at !== undefined);
  readonly when = $derived(this.offers.length ? (this.offers.length === 1 ? clocked(this.offers[0]!) : `${this.offers.length} times to choose`) : this.now ? 'Right now' : this.at === undefined ? 'When?' : `${ahead[this.day]!.label} at ${clock(this.at)}`);
  readonly over = $derived(this.now ? `${spoken(this.minutes || LONG)} together` : this.at === undefined ? spoken(this.minutes || LONG) : `Over at ${clock(this.at + (this.minutes || LONG))}`);
  /** Whether that question has its answer. */
  has = (step: Step) => (step === 'how' ? true : step === 'who' ? !!this.who.length : step === 'what' ? !!this.titles.length : this.set || !!this.offers.length);
  /** What is answered, apart from the question that is up. */
  readonly done = $derived((['who', 'what', 'when'] as Step[]).filter((step) => step !== this.step && this.has(step)));
  readonly next = $derived((['who', 'what', 'when'] as Step[]).find((step) => step !== this.step && !this.has(step)));
  /** The question after this one, and the one before it. */
  readonly after = $derived(steps[steps.indexOf(this.step) + 1]);
  readonly before = $derived(steps[steps.indexOf(this.step) - 1]);
  readonly answered = $derived(this.has(this.step));
  /** What is still open, in the order it is asked for. */
  readonly missing = $derived(!this.titles.length ? 'Pick something to watch' : !this.set && !this.offers.length ? 'Pick a time' : !this.who.length ? 'Pick who comes' : undefined);

  brings = (name: string) => { this.who = this.who.includes(name) ? this.who.filter((one) => one !== name) : [...this.who, name]; };
  /** One title, or with `more` one after another. */
  shows = (one: Title, more = false) => { const has = this.titles.some(({ id }) => id === one.id); this.titles = has ? this.titles.filter(({ id }) => id !== one.id) : more ? [...this.titles, one] : [one]; };
  /** One place earlier or later. */
  shifts = (id: string, by: number) => { const from = this.titles.findIndex((one) => one.id === id), to = from + by; if (from < 0 || to < 0 || to >= this.titles.length) return; const all = [...this.titles]; all.splice(to, 0, ...all.splice(from, 1)); this.titles = all; };
  /** The one time, or one of several to choose from. */
  picks = (slot: Slot) => { const all = this.at === undefined ? this.offers : [{ day: this.day, at: this.at }], has = all.some((one) => keyOf(one) === keyOf(slot)), next = has ? all.filter((one) => keyOf(one) !== keyOf(slot)) : [...all, slot]; this.now = false; if (next.length === 1) { this.day = next[0]!.day; this.at = next[0]!.at; this.offers = []; } else { this.at = undefined; this.offers = next; } };
  /** Every moment that is picked, the first one first. */
  readonly picked = $derived((this.at === undefined ? this.offers : [{ day: this.day, at: this.at }]).toSorted((one, other) => one.day - other.day || one.at - other.at));
  chooses = (on: boolean) => { this.choose = on; if (on) { this.at = undefined; this.now = false; } else this.offers = []; };
  offer = (slot: Slot) => { const has = this.offers.some((one) => keyOf(one) === keyOf(slot)); this.offers = has ? this.offers.filter((one) => keyOf(one) !== keyOf(slot)) : [...this.offers, slot]; };

  /** The movie whose picture is on the ticket. */
  readonly cover = $derived(this.titles.find(({ id }) => id === this.look) ?? this.titles[0]);
  readonly tone = $derived(tones.find(({ id }) => id === this.look)?.id);
  /** Someone would like that one too, or no longer. */
  likes = (name: string, id: string) => { const all = this.ideas[id] ?? [], next = all.includes(name) ? all.filter((one) => one !== name) : [...all, name]; this.ideas = Object.fromEntries(Object.entries({ ...this.ideas, [id]: next }).filter(([, who]) => who.length)); };
  readonly suggested = $derived(Object.keys(this.ideas).flatMap((id) => here.filter((one) => one.id === id && !this.titles.includes(one))).toSorted((one, other) => this.ideas[other.id]!.length - this.ideas[one.id]!.length));

  /** They answer one after another. The last of three or more would like it half an hour later. */
  ask = () => {
    this.asked = true;
    // The first who comes thinks of one more, and the next would like that too.
    const more = liked(this.who.slice(0, 1)).find((one) => !this.titles.includes(one));
    if (this.lets.suggest && more) for (const [i, name] of this.who.slice(0, 2).entries()) this.#clocks.push(setTimeout(() => this.likes(name, more.id), 1800 + 1200 * i));
    for (const [i, name] of this.who.entries()) this.#clocks.push(setTimeout(() => {
      if (this.offers.length) { const can = this.offers.filter((_, at) => (at + i) % 3 !== 1 || at === 0); this.votes = { ...this.votes, ...Object.fromEntries(can.map((slot) => [keyOf(slot), [...(this.votes[keyOf(slot)] ?? []), name]])) }; return; }
      if (i > 1 && i === this.who.length - 1 && !this.now) this.wish = { name, day: this.day, at: this.at! + 30 };
      else this.answers = { ...this.answers, [name]: 'yes' };
    }, 1200 * (i + 1)));
  };
  /** The moment most can make. */
  readonly best = $derived(this.offers.toSorted((one, other) => (this.votes[keyOf(other)]?.length ?? 0) - (this.votes[keyOf(one)]?.length ?? 0))[0]);
  settle = (slot: Slot) => { const can = this.votes[keyOf(slot)] ?? []; this.day = slot.day; this.at = slot.at; this.answers = Object.fromEntries(this.who.map((name) => [name, can.includes(name) ? 'yes' : 'no'])); this.offers = []; this.choose = false; };
  says = (name: string, answer: Answer) => { this.answers = { ...this.answers, [name]: answer }; if (this.wish?.name === name && answer === 'no') this.wish = undefined; };
  /** Someone answers again, or for the first time. */
  forgets = (name: string) => { this.answers = Object.fromEntries(Object.entries(this.answers).filter(([one]) => one !== name)) as Record<string, Answer>; this.votes = Object.fromEntries(Object.entries(this.votes).map(([slot, who]) => [slot, who.filter((one) => one !== name)])); if (this.wish?.name === name) this.wish = undefined; };
  vote = (slot: Slot, name: string) => { const who = this.votes[keyOf(slot)] ?? []; this.votes = { ...this.votes, [keyOf(slot)]: who.includes(name) ? who.filter((one) => one !== name) : [...who, name] }; };
  readonly voted = $derived(Object.values(this.votes).some((who) => who.length));
  /** Everyone who said yes hears the new time. */
  moves = () => { const { wish } = this; if (!wish) return; this.day = wish.day; this.at = wish.at; this.answers = { ...this.answers, [wish.name]: 'yes' }; this.wish = undefined; };
  keeps = () => { const { wish } = this; if (wish) this.answers = { ...this.answers, [wish.name]: 'no' }; this.wish = undefined; };
  stop = () => { for (const one of this.#clocks) clearTimeout(one); this.#clocks = []; };
  change = () => { this.stop(); this.asked = false; this.answers = {}; this.votes = {}; this.wish = undefined; };
}
export const keyOf = ({ day, at }: Slot) => `${day} ${at}`;
export const clocked = ({ day, at }: Slot) => `${ahead[day]!.label} at ${clock(at)}`;
