// What someone did here themselves: who they joined, which words they opened, and what they felt and answered. Kept for as long as the page is open. No looks in here.
import { getContext, setContext } from 'svelte';
import type { ChatLine } from '../../coastal';
import type { Did } from './data';

export class Company {
  #joined = $state.raw<string[]>([]);
  #felt = $state.raw<Record<string, string>>({});
  #answers = $state.raw<Record<string, ChatLine[]>>({});
  /** What was said that is open in the sidebar. */
  talk = $state.raw<Did>();
  joined = (name: string) => this.#joined.includes(name);
  join = (name: string) => { this.#joined = this.joined(name) ? this.#joined.filter((one) => one !== name) : [...this.#joined, name]; };
  feel = (id: string, sign: string) => { this.#felt = { ...this.#felt, [id]: this.#felt[id] === sign ? '' : sign }; };
  signs = (id: string): ChatLine['signs'] => (this.#felt[id] ? [{ sign: this.#felt[id]!, count: 1, by: [undefined] }] : undefined);
  answer = (id: string, text: string) => { const had = this.answers(id); this.#answers = { ...this.#answers, [id]: [...had, { id: `mine ${had.length}`, text }] }; };
  answers = (id: string) => this.#answers[id] ?? [];
}
const key = Symbol('company');
export const provideCompany = () => setContext(key, new Company());
export const useCompany = () => getContext<Company>(key);
