// What greets someone who was away, and what the last week was for them. The server knows how long they were gone.
import { untrack } from 'svelte';
import { api } from '#lib/ui/client.js';
import type { Airing } from '#lib/recommendations/your-rows.js';
import type { Highlights } from '#lib/social/highlights.js';
import type { Away, Week } from '#lib/welcome/model.js';
import type { Hub } from '../hub/hub.svelte';
import { shownOf } from '../titles';
import { time } from '../when';
import { awayFor, helloAt, storiesOf, type Story } from './stories';

/** by hand: being here is said this often, in milliseconds, so an evening in front of a film is not an absence, and the week and what friends sent are read again after as long */
const AGAIN = 600_000;
/** by hand: as many sentences as someone reads before they want to go on */
const MOST = 8;

export class Welcome {
  /** From when to when. Nothing once it was skipped. */
  #away = $state.raw<Away | null>(null);
  /** The hub opens with it, and keeps it until it is skipped. */
  greets = $state(false);
  week = $state.raw<Week>();
  /** What friends passed on, and what is on tonight of what they follow. */
  sent = $state.raw<Pick<Highlights, 'sent' | 'titles'>>();
  #tonight = $state.raw<Airing[]>([]);
  #looked = 0;
  #said = 0;
  constructor(private hub: Hub, private go: () => void) {}

  readonly #all = $derived.by(() => (this.#away ? storiesOf(this.hub.told()?.each ?? [], Date.parse(this.#away.from), Date.parse(this.#away.to), MOST, { someone: (name) => { const one = this.hub.friends.all.find((friend) => friend.name === name); return one && (() => this.hub.meet(one.id)); } }) : { stories: [], rest: 0 }));
  /** For whoever looks after the server: whether it managed. */
  readonly #server = $derived.by((): Story[] => {
    const { waits } = this.hub, needs = this.hub.told()?.needs, { admin, locked } = this.hub.may();
    if (!admin || locked || (!waits && !needs)) return [];
    return [{ id: 'server', words: [needs ? `The server needs you. ${needs.title}.` : `The server was fine without you. ${waits === 1 ? 'One thing waits' : `${waits} things wait`} for your answer.`], actions: [{ text: 'Go backstage', run: this.go }] }];
  });
  readonly #soon = $derived(this.#tonight.slice(0, 1).map(({ at, item }): Story => { const { name, wide } = shownOf(item, true); return { id: 'tonight', words: [{ name, art: wide || undefined }, ` is on tonight at ${time(at)}.`] }; }));
  readonly stories = $derived.by((): Story[] => {
    const { stories, rest } = this.#all, many = stories.length + this.#server.length;
    // What is on tonight is nice to know, and no reason to greet someone by itself.
    return many ? [...stories, ...this.#server, ...this.#soon, ...(rest ? [{ id: 'rest', words: [`${rest === 1 ? 'One more thing' : `${rest} more things`} happened.`], actions: [{ text: 'See all', run: () => this.hub.hear('activity') }] }] : [])] : [];
  });
  readonly line = $derived(this.#away ? awayFor(this.#away.left, this.#away.to) : '');
  hello = $state('');

  /** They are here. Gives back how to stop saying so. */
  watch = () => {
    const say = () => { if (document.hidden || Date.now() - this.#said < AGAIN / 2) return; this.#said = Date.now(); void api<{ away: Away | null }>('welcome/visit', {}).then(({ away }) => { this.#away = away; if (away) void this.#evening(); }, () => { /* Then nobody is greeted. */ }); };
    say();
    const timer = setInterval(say, AGAIN);
    document.addEventListener('visibilitychange', say);
    // It is there from the start or not at all: nothing takes the place of what someone already looks at.
    // Nothing happened while they were away, and they have looked: that absence is over, so the next one doesn't begin where it did.
    const stop = $effect.root(() => { $effect(() => { const { open } = this.hub, ready = !!this.hub.told()?.ready, due = ready && this.stories.length > 0; untrack(() => { if (!open) { this.greets = due; this.hello = helloAt(new Date().getHours()); } else if (!this.#away) this.greets = false; else if (ready && !due && !this.greets) this.skip(); }); }); });
    return () => { stop(); clearInterval(timer); document.removeEventListener('visibilitychange', say); };
  };
  async #evening() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    try { this.#tonight = (await api<{ airing: Airing[] }>(`for-you/tonight?${new URLSearchParams({ from: now.toISOString(), to: end.toISOString(), mine: 'true' })}`, undefined, 'GET')).airing.toSorted((a, b) => a.at.localeCompare(b.at)); } catch { /* Then it is not said. */ }
  }
  /** On to what the hub always shows. */
  skip = () => { this.greets = false; this.#away = null; void api('welcome/skip', {}).catch(() => { /* It greets once more the next time. */ }); };

  /** What the hub shows of the week, read again when it opens. */
  look = () => {
    if (Date.now() - this.#looked < AGAIN) return;
    this.#looked = Date.now();
    void api<Week>('welcome/week', undefined, 'GET').then((week) => { this.week = week; }, () => { /* Then the week is not there. */ });
    if (this.hub.may().social) void api<Highlights>('social/highlights', undefined, 'GET').then((sent) => { this.sent = sent; }, () => { /* The Friends page says it. */ });
  };
}
