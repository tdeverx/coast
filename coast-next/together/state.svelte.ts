// What someone did here themselves: who they joined, what they said, felt and answered, and what stands open in the sidebar. Kept for as long as the page is open. No looks in here.
import { getContext, setContext } from 'svelte';
import type { ChatLine } from '../../coastal';
import { YOU, faceOf, type Did, type Said, type Thing } from './data';

export class Company {
  #joined = $state.raw<string[]>([]);
  #felt = $state.raw<Record<string, string>>({});
  #answers = $state.raw<Record<string, ChatLine[]>>({});
  /** What you said since the page opened, the newest first. */
  said = $state.raw<Said[]>([]);
  /** What was said that is open in the sidebar, with its answers. */
  talk = $state.raw<Did>();
  /** What you are about to say something about, or to send to someone, in the sidebar. */
  saying = $state.raw<Thing>(); sending = $state.raw<Thing>();
  /** You just finished something, and Coast asks what you thought. Gone once you said it. */
  asks = $state(true);
  /** What you sent, and to whom. */
  gone = $state.raw<{ thing: Thing; to: string[] }[]>([]);
  readonly beside = $derived(this.talk ?? this.saying ?? this.sending);
  joined = (name: string) => this.#joined.includes(name);
  join = (name: string) => { this.#joined = this.joined(name) ? this.#joined.filter((one) => one !== name) : [...this.#joined, name]; };
  feel = (id: string, sign: string) => { this.#felt = { ...this.#felt, [id]: this.#felt[id] === sign ? '' : sign }; };
  /** What others felt about it, and you. */
  signs = (one: Did): ChatLine['signs'] => { const key = keyOf(one), mine = this.#felt[key], all = ('felt' in one ? (one as Said).felt ?? [] : []).map(([sign, who]) => ({ sign, count: who.length + Number(mine === sign), by: [...who.map((name) => faceOf(name)), ...(mine === sign ? [undefined] : [])] })); return [...all, ...(mine && !all.some(({ sign }) => sign === mine) ? [{ sign: mine, count: 1, by: [undefined] }] : [])]; };
  answer = (id: string, text: string) => { const had = this.#answers[id] ?? []; this.#answers = { ...this.#answers, [id]: [...had, { id: `mine ${had.length}`, text }] }; };
  /** What was said to it: by friends, then by you. */
  answers = (one: Did): ChatLine[] => [...('answers' in one ? (one as Said).answers ?? [] : []).map(([who, text], i) => ({ id: `theirs ${i}`, text, from: faceOf(who) })), ...(this.#answers[keyOf(one)] ?? [])];
  say = (thing: Thing, where: string, says: string, stars?: number) => { this.said = [{ ...thing, key: `${YOU} ${thing.id} ${this.said.length}`, who: [YOU], days: 0, did: stars ? `gave it ${stars} stars` : 'said something', where, says, stars, clock: 'Just now', line: `“${says}”` }, ...this.said]; this.asks = false; };
  send = (thing: Thing, to: string[]) => { this.gone = [...this.gone, { thing, to }]; };
  close = () => { this.talk = this.saying = this.sending = undefined; };
}
export const keyOf = (one: Did) => ('key' in one ? (one as Said).key : `${one.who[0]} ${one.id}`);
const key = Symbol('company');
export const provideCompany = () => setContext(key, new Company());
export const useCompany = () => getContext<Company>(key);
