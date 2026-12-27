// What an admin looks after, beside the settings themselves. The People and Automations pages read the same one. All made up.
import { Automations } from '../automations/automations.svelte';
import { Queue } from '../automations/queue.svelte';
import { lasts, type NoteContent } from '../../coastal';
import { from, type Title } from '../for-you/media';
import { linkOf, renewed, type Invite } from '../people/joining';
import { People } from '../people/people.svelte';
import { another } from './mine.svelte';

const film = (id: string) => from(0).find((title) => title.id === id)!;
/** Something someone asked for. Once it is answered it says so for a moment, and that can be taken back. */
export type Ask = { id: string; title: Title; who: string; said?: 'Approved' | 'Declined'; ends?: NoteContent['ends'] };
/** How long an answer can be taken back. */
const undoable = lasts.undo * 1000;

export class Running {
  people = new People();
  automations = new Automations();
  queue = new Queue();
  /** Which services the server is connected to. */
  services = $state<Record<string, boolean>>({ jellyfin: true, tmdb: true, seerr: true, trakt: true });
  /** Requests that need an admin's yes. */
  pending = $state.raw<Ask[]>([
    { id: 'amber', title: film('amber-route'), who: 'rowan' }, { id: 'low', title: film('low-sun'), who: 'june' },
    { id: 'winter', title: film('winterkeep'), who: 'sol' }, { id: 'parallax', title: film('parallax-motel'), who: 'pip' },
  ]);
  /** Those nobody has answered yet. */
  readonly open = $derived(this.pending.filter(({ said }) => !said).length);
  /** What whoever looks asked for: what waits, and what they never watched. */
  readonly held = $derived(this.automations.runs ? this.queue.held.filter(({ who }) => who === this.people.you) : []);
  readonly unsure = $derived(this.automations.runs ? this.queue.quiet.filter(({ who }) => who === this.people.you) : []);
  #timers = new Map<string, ReturnType<typeof setTimeout>>();
  answer(ask: Ask, said?: Ask['said']) {
    clearTimeout(this.#timers.get(ask.id));
    this.pending = this.pending.map((one) => (one.id === ask.id ? { ...one, said, ends: said && { at: performance.now() + undoable, over: undoable } } : one));
    if (said) this.#timers.set(ask.id, setTimeout(() => { this.pending = this.pending.filter(({ id }) => id !== ask.id); }, undoable));
  }
  /** What people looked for and is not there. */
  missed = $state.raw([{ id: 'glass', title: film('glasshouse-nine'), who: 3 }, { id: 'station', title: film('kestrel-station'), who: 2 }, { id: 'tide', title: film('hollow-tide'), who: 1 }]);
  /** What did not reach a service. */
  failed = $state.raw([{ id: 'rating', what: 'Rating for Understory', on: 'Trakt', when: '16:40' }]);
  drop(id: string) { this.failed = this.failed.filter((one) => one.id !== id); }
  /** Jellyfin stopped answering. */
  down = $state(false);
  /** Every invite that went out, the newest first. What each can be is in `people/joining.ts`. */
  invites = $state<Invite[]>([
    { id: 'cousins', name: 'Cousins', group: 'family', account: 'managed', member: '90 days', used: 0, of: 3, until: 'Sunday', soon: true, by: 'rowan', joined: [] },
    { id: 'film', name: 'Film club', group: 'friends', account: 'choice', member: '', used: 2, of: 5, until: '31 December', soon: true, by: 'morgan', joined: [{ name: 'Joss', state: 'ready', id: 'joss' }, { name: 'Devi', state: 'ready', id: 'devi' }] },
    { id: 'books', name: 'Book club', group: 'members', account: 'managed', member: '', used: 3, of: 6, until: '23 January', by: 'morgan', joined: [{ name: 'ada', state: 'setting' }, { name: 'noor', state: 'failed' }, { name: 'ines', state: 'look' }] },
    { id: 'work', name: 'Mira', group: 'members', account: 'coast', member: '365 days', used: 1, of: 1, until: '2 December', by: 'joss', joined: [{ name: 'Mira', state: 'ready', id: 'mira' }] },
    { id: 'summer', name: 'Summer guests', group: 'members', account: 'managed', member: '30 days', used: 1, of: 4, until: '31 August', over: true, by: 'morgan', joined: [{ name: 'tove', state: 'gone' }] },
    { id: 'neighbours', name: 'Neighbours', group: 'friends', account: 'choice', member: '', used: 0, of: 2, until: '7 January', back: true, by: 'rowan', joined: [] },
  ]);
  /** New ones, each with its link. The links are only ever handed back here, once. */
  invite(what: Omit<Invite, 'id' | 'used' | 'joined' | 'by'>, links: number): string[] {
    for (let i = 0; i < links; i++) this.invites.unshift({ ...what, id: another('invite'), used: 0, joined: [], by: this.people.you });
    this.people.wrote(what.name, links > 1 ? `${links} invites, for ${this.people.group(what.group)!.name}` : `Invite, for ${this.people.group(what.group)!.name}`);
    return Array.from({ length: links }, () => linkOf());
  }
  /** Stops working from now on. Whoever joined with it stays. */
  takeBack(invite: Invite) { this.invites.find(({ id }) => id === invite.id)!.back = true; this.people.wrote(invite.name, 'Invite taken back'); }
  /** The old link stops, and a new one is good for what was left. Hands back the new link, once. */
  renew(invite: Invite): string {
    const [old, next] = renewed($state.snapshot(invite) as Invite, another('invite'));
    this.invites = this.invites.flatMap((one) => (one.id === invite.id ? [next, old] : [one]));
    this.people.wrote(invite.name, 'New link for the invite');
    return linkOf();
  }
  /** An admin looked whether Jellyfin made the account: it is there and theirs, or it is not and Coast tries again. */
  looked(invite: Invite, name: string, there: boolean) {
    const one = this.invites.find(({ id }) => id === invite.id)?.joined.find((one) => one.name === name);
    if (one) one.state = 'setting';
    this.people.wrote(name, there ? 'Found in Jellyfin' : 'Not in Jellyfin, trying again');
  }
  told = $state([{ id: 'away', title: 'Away on Saturday', line: 'From 9:00 for an hour or two', loud: false }]);
  /** What it found in a service and could not place. */
  lost = $state.raw([{ id: 'one', name: 'low.sun.2023.directors.cut', on: 'jellyfin' }, { id: 'two', name: 'Tide (short)', on: 'trakt' }]);
  subtitles = $state.raw([{ id: 'kestrel', title: film('kestrel-station'), language: 'English', who: 'Devi' }]);
  saved = $state([{ id: 'last', when: 'Today, 03:30', size: '412 MB' }, { id: 'before', when: 'Yesterday, 03:30', size: '409 MB' }]);
  timed = $state([{ id: 'last', when: '12 December', line: 'Pages 84 ms, search 31 ms' }]);
  busy = $state('');
  /** Takes a moment, like the real thing. */
  do(what: string, done: () => void) { if (this.busy) return; this.busy = what; setTimeout(() => { this.busy = ''; done(); }, 1500); }
  backUp = () => this.do('backup', () => this.saved.unshift({ id: another('backup'), when: 'Now', size: '412 MB' }));
  time = () => this.do('time', () => this.timed.unshift({ id: another('time'), when: 'Now', line: 'Pages 82 ms, search 30 ms' }));
  /** Everything an admin has to say yes or no to. */
  readonly waits = $derived(this.people.asked.length + this.open + this.failed.length);
}
