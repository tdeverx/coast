// Where someone is in the demo: which take, which club, and what is open beside the page. No looks in here.
import { clubs, type Club, type Track } from './club.svelte';
import { joined, looks, takes, type Way } from './takes';

const words = () => location.hash.slice(1).split('-');
const asked = () => takes.find(({ no }) => no === Number(words()[0])) ?? joined;
type Beside = 'hub' | 'talk' | 'chat' | 'new' | 'offer' | 'people';
class App {
  take = $state.raw(asked());
  /** All of them at once. That is where it opens. */
  all = $state(!['friends', 'club'].includes(words()[0]!) && !Number(words()[0]));
  /** Which way of Home. Clubs begin in Friends, whatever the take. */
  way = $state<Way>('friends');
  club = $state<Club>(clubs.find(({ id }) => words().includes(id)) ?? clubs[0]!);
  /** In a club, or in Friends. */
  inside = $state(words()[0] === 'club' || !!Number(words()[0]));
  /** How what comes next looks, in the joined one. */
  look = $state(words()[0] === 'club' && Number(words()[1]) || 3);
  /** What the comments are about. */
  track = $state.raw<Track>();
  beside = $state<Beside>();
  write = () => history.replaceState(null, '', this.all ? '#all' : this.inside ? `#${[this.take.no || 'club', !this.take.no && this.look, this.club.id !== 'show' && this.club.id].filter(Boolean).join('-')}` : '#friends');
  show = () => { this.all = true; this.inside = false; this.beside = undefined; scrollTo(0, 0); this.write(); };
  home = () => { this.all = false; this.take = joined; this.way = 'friends'; this.inside = false; this.beside = undefined; scrollTo(0, 0); this.write(); };
  open = (club: Club) => { this.all = false; this.way = 'friends'; this.club = club; this.inside = true; if (this.take.side) this.chat(club); else this.beside = undefined; scrollTo(0, 0); this.write(); };
  go = (no: number) => { this.take = takes[(no - 1 + takes.length) % takes.length]!; this.open(this.club); };
  /** The joined one, with this look of what comes next, and there if it was open. */
  see = (look: number) => { this.look = (look - 1 + looks.length) % looks.length + 1; if (this.inside && !this.take.no && !this.all) this.write(); else { this.take = joined; this.open(this.club); } setTimeout(() => document.querySelector('[data-stop="next"]')?.scrollIntoView({ behavior: 'smooth' }), 60); };
  hear = () => { const [first] = words(); if (first === 'friends') this.home(); else if (first === 'club') { this.club = clubs.find(({ id }) => words().includes(id)) ?? clubs[0]!; this.take = joined; this.look = Number(words()[1]) || 3; this.open(this.club); } else if (Number(first)) { this.club = clubs.find(({ id }) => words().includes(id)) ?? clubs[0]!; this.go(Number(first)); } else this.show(); };
  talk = (track: Track = this.club) => { this.track = track; this.beside = 'talk'; };
  chat = (club = this.club) => { this.club = club; club.fresh = 0; this.beside = 'chat'; };
  close = () => { this.beside = undefined; if (this.take.side && this.inside) this.home(); };
}
export const app = new App();
if (app.take.side && app.inside) app.chat();
