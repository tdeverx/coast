// Backstage has no page of its own. It opens in the sidebar, and everything in it one further in there. Only the canvas of an automation is a page.
import { Hub } from '../../hub/sidebar.svelte';
import { More, needs, rooms, thingsOf, type RoomId } from './things.svelte';

export class Stage {
  hub = new Hub();
  more = new More();
  /** What is open in the sidebar: Backstage first, and what was opened from there. Empty while Backstage is closed. */
  trail = $state.raw<string[]>([]);
  /** Where someone was when they went to a canvas, for when they come back. */
  #left: string[] = [];
  readonly all = $derived(thingsOf(this.hub, this.more));
  readonly needs = $derived(needs(this.hub, this.more));
  readonly of = (room: RoomId) => this.all.filter((one) => one.room === room);
  readonly thing = (id?: string) => this.all.find((one) => one.id === id);
  /** `canvas` shows an automation as a page. */
  constructor(private canvas: (id: string) => void) {}

  get open() { return this.hub.open; }
  set open(open) { this.trail = []; this.hub.open = open; }
  enter = (trail = ['backstage']) => { this.hub.open = true; this.trail = trail; };
  further = (id: string) => { this.trail = [...this.trail, id]; };
  back = () => { this.trail = this.trail.slice(0, -1); };
  /** All there is to someone, a group or the invites, one further in. Shorter than where it was is back. */
  page = (path: string[]) => {
    if (path[0] === 'automations' && path[1]) { this.#left = this.trail; this.canvas(path[1]); }
    else if (path.length < 2) this.back();
    else this.further(`whole/${path.join('/')}`);
  };
  /** From a canvas back to where it was opened. */
  returned = () => { if (this.#left.length) this.enter(this.#left); this.#left = []; };

  readonly titleOf = (id: string): string => {
    const [kind, of, ...rest] = id.split('/'), { running } = this.hub;
    if (id === 'backstage') return 'Backstage';
    if (id === 'needs') return 'Needs you';
    if (kind === 'room') return rooms.find((one) => one.id === of)!.name;
    if (kind === 'hook') return 'Webhook';
    if (kind === 'auto') return running.automations.one(of!)?.name ?? '';
    if (kind === 'whole') return rest[0] === 'invites' ? running.invites.find((one) => one.id === rest[1])?.name ?? 'Invites' : running.people.one(rest[0]!)?.name ?? running.people.group(rest[0]!)?.name ?? '';
    return this.thing(id)?.name ?? '';
  };
}
