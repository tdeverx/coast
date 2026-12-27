// Changing to someone else from inside Coast: the quick way in the sidebar, and the whole screen. Everything on the page is someone's, so another one starts on a page of their own.
import { tick } from 'svelte';
import type { Person } from 'coastal';
import type { Watcher } from '#lib/server/auth/arrival.server.js';
import { ApiError, message } from '#lib/ui/client.js';
import { told } from '../notes/told';
import { handOver, takeOver } from './handoff';
import { goInAs, Picking, readWho, type Went } from './picking.svelte';

const here = () => location.pathname + location.search;

export class Switching {
  picking: Picking;
  /** What stood behind it where they came in. */
  #came = $state<string>();
  /** Who was picked, while their page loads. */
  #next = $state<string>();
  /** `close` puts the sidebar away. `manages` says whether whoever looks looks after the home. */
  constructor(private close: () => void, private may: () => boolean) {
    this.picking = new Picking({ in: (went, who) => this.#go(went, who), account: (name) => this.#asks(name), next: here });
    const came = takeOver();
    if (!came) return;
    this.#came = came.art;
    if (came.who) this.picking.take(came.who);
    this.picking.there = this.picking.open = true;
  }
  readonly known = $derived.by(() => this.picking.known);
  readonly art = $derived.by(() => this.picking.art ?? this.#came);
  get manages() { return this.may(); }
  /** For the sidebar. Whoever looks is there as the page knows them, also before the rest are. */
  people = (you: Person): Person[] => (this.known ? this.picking.faces.map((one) => (one.id === this.picking.me ? you : { ...one, line: 'In your home' })) : [you]);
  /** Who has the header: whoever was picked, while their page loads. */
  value = (you: Person) => this.#next ?? you.id;

  /** The page is there, so what it started with goes. */
  arrive = async () => { if (!this.picking.open) return; await tick(); requestAnimationFrame(() => requestAnimationFrame(() => { this.picking.open = false; })); };
  read = async () => { try { this.picking.take(await readWho()); return true; } catch (cause) { told.failed('Your home', cause); return false; } };
  /** The same choice, on the whole screen. */
  widen = async () => {
    if (!await this.read()) return;
    this.close();
    this.picking.there = true;
    await tick();
    this.picking.open = true;
  };
  #asks(username: string) { location.assign(`/login?${new URLSearchParams({ as: username, next: here() })}`); }
  async #go({ to, choosing }: Went, who: Watcher) {
    this.#next = who.id;
    const { stopPlayback } = await import('#lib/playback/client.svelte.js');
    await stopPlayback().catch(() => {});
    this.picking.front = who.id;
    handOver({ art: this.picking.art, who: { ...this.picking.known!, me: who.id, choosing } });
    location.assign(to);
  }
  async #enter(id: string, pin?: string) { const who = this.picking.people.find((one) => one.id === id)!; await this.#go(await goInAs(id, pin, here()), who); }
  /** Whoever has no PIN. */
  to = (id: string) => {
    const who = this.picking.people.find((one) => one.id === id);
    if (!who || id === this.picking.me || this.#next === id) return;
    if (who.account) return this.#asks(who.account);
    this.#next = id;
    this.#enter(id).catch((cause) => { this.#next = undefined; told.failed(who.name, cause); });
  };
  /** Whoever has one. */
  unlock = async (id: string, pin: string) => {
    try { await this.#enter(id, pin); return true; }
    // Too many wrong ones, or no answer at all, is more than a wrong PIN.
    catch (cause) { if (!(cause instanceof ApiError) || cause.status !== 403) told.say({ icon: 'warning', tone: 'danger', title: 'That didn’t work', line: message(cause) }); return false; }
  };
}
