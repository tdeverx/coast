// Where someone is in the demo: which take, and with which friend. No looks in here.
import { pairs, type Friend } from './taste.svelte';
import { takes } from './takes';

const words = () => location.hash.slice(1).split('-'), names = Object.keys(pairs) as Friend[];
const friendIn = () => names.find((name) => words().includes(name)) ?? 'Mira';
const pageIn = () => { const [first] = words(); return first === 'profile' || first === 'joined' || first === 'friends' ? first : takes.some(({ no }) => no === Number(first)) ? first! : first === 'all' ? 'all' : 'joined'; };
class App {
  /** `joined`, `friends`, `all`, `profile`, or the number of a take. */
  page = $state(pageIn());
  friend = $state<Friend>(friendIn());
  get pair() { return pairs[this.friend]; }
  get take() { return takes.find(({ no }) => String(no) === this.page); }
  go = (page: string) => { this.page = page; scrollTo(0, 0); this.write(); };
  with = (friend: Friend) => { this.friend = friend; scrollTo(0, 0); this.write(); };
  hear = () => { this.page = pageIn(); this.friend = friendIn(); };
  private write = () => history.replaceState(null, '', `#${[this.page, this.friend !== 'Mira' && this.friend].filter(Boolean).join('-')}`);
}
export const app = new App();
export const friends = names;
