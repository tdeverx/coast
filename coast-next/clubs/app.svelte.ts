// Where someone is in the demo: which take, which club it is tried with, and what is open beside the page. No looks in here.
import { clubs, type Club } from './club.svelte';
import { takes, type Way } from './takes';

const words = () => location.hash.slice(1).split('-');
const asked = () => takes.find(({ no }) => no === Number(words()[0])) ?? takes[0]!;
export type Look = 'feature' | 'wall' | 'picture';
type Beside = 'hub' | 'talk' | 'new' | 'offer' | 'people';
class App {
  take = $state.raw(asked());
  /** All of them at once. That is where it opens. */
  all = $state(!Number(words()[0]));
  /** Another way of Home than the one clubs live in. */
  way = $state<Way>();
  club = $state<Club>(clubs.find(({ id }) => words().includes(id)) ?? clubs[0]!);
  /** In the club itself, or where clubs live. */
  inside = $state(words().includes('club'));
  beside = $state<Beside>();
  /** How clubs look in Friends, in the first take. */
  look = $state<Look>('feature');
  write = () => history.replaceState(null, '', this.all ? '#all' : `#${[this.take.no, this.inside && 'club', this.club.id !== 'show' && this.club.id].filter(Boolean).join('-')}`);
  /** Where clubs live in this take. The fourth has no page of its own, so there the sidebar is where it all is. */
  home = () => { this.way = undefined; this.inside = false; this.beside = this.take.side ? 'hub' : undefined; scrollTo(0, 0); this.write(); };
  show = () => { this.all = true; this.way = undefined; this.inside = false; this.beside = undefined; scrollTo(0, 0); this.write(); };
  go = (no: number) => { this.all = false; this.take = takes[(no - 1 + takes.length) % takes.length]!; this.home(); };
  open = (club: Club) => { this.all = false; this.way = undefined; this.club = club; this.inside = true; if (this.take.side) this.beside = 'talk'; else { this.beside = undefined; scrollTo(0, 0); } this.write(); };
  hear = () => { this.all = !Number(words()[0]); this.way = undefined; this.take = asked(); this.club = clubs.find(({ id }) => words().includes(id)) ?? clubs[0]!; this.inside = words().includes('club'); this.beside = this.take.side ? (this.inside ? 'talk' : 'hub') : undefined; scrollTo(0, 0); };
  talk = (club = this.club) => { this.club = club; this.beside = 'talk'; };
  close = () => { this.beside = undefined; if (this.take.side && !this.all) { this.inside = false; this.write(); } };
}
export const app = new App();
if (app.take.side && !app.all) app.beside = app.inside ? 'talk' : 'hub';
