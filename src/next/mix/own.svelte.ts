// Someone's own mix: what is in it, what is on and what comes next, for its card on For You, its line in Upcoming, its page in the sidebar and for what plays. One for the whole app. No looks in here.
import { player } from '#lib/playback/client.svelte.js';
import { syncedPlayer } from '#lib/playback/synced/client.svelte.js';
import type { Mix, MixChoices } from '#lib/mix/model.js';
import type { Often } from '#lib/mix/order.js';
import { api } from '#lib/ui/client.js';
import { minute } from '../card/facts.svelte';
import { told } from '../notes/told';
import { plays } from '../plays.svelte';
import { timesOf } from './times';

type Command = { action: 'add' | 'remove'; workId: string } | { action: 'shuffle' } | { action: 'often'; often: Often } | { action: 'tell'; on: boolean };

class Own {
  all = $state.raw<Mix>();
  failed = $state(false);
  /** Where they are in what is on, in seconds. What plays says so. */
  at = $state(0);
  #viewer?: string;
  /** Another one each time it is asked or changed, so that only the newest answer counts. */
  #asked = 0;
  /** One change after the other, so the last one made is the one that stays. */
  #last: Promise<unknown> = Promise.resolve();

  /** Someone else looks: nothing of whoever was there before is left. A page asks before this hears who it is, so that answer is theirs the first time, and is asked again after that. */
  watch(viewer: string | undefined) {
    if (viewer === this.#viewer) return;
    const first = !this.#viewer, had = this.#asked > 0;
    this.#viewer = viewer;
    if (first) return;
    this.#asked += 1; this.all = undefined; this.failed = false; this.at = 0;
    if (had && viewer) void this.read();
  }
  #take(mix: Mix) { this.all = mix; this.failed = false; if (!this.on) this.at = mix.at; return mix; }
  read = async (): Promise<Mix | undefined> => {
    const asked = ++this.#asked;
    try { const mix = await api<Mix>('mix', undefined, 'GET'); if (asked === this.#asked) this.#take(mix); return mix; }
    catch { if (asked === this.#asked) this.failed = true; }
  };
  choices = (page: number, query = '', signal?: AbortSignal) => api<MixChoices>(`mix/choices?${new URLSearchParams({ page: String(page), ...(query && { q: query }) })}`, undefined, 'GET', { signal });
  /** Says whether it happened. */
  #send(command: Command): Promise<boolean> {
    const asked = ++this.#asked;
    const done = this.#last.then(() => api<Mix>('mix', command)).then((mix) => { if (asked === this.#asked) this.#take(mix); return true; }, (cause) => { told.failed('Your mix', cause); if (asked === this.#asked) void this.read(); return false; });
    this.#last = done;
    return done;
  }

  readonly list = $derived(this.all?.list ?? []);
  readonly titles = $derived(this.all?.titles ?? []);
  readonly has = $derived(new Set(this.titles.map(({ title }) => title.id)));
  /** It plays right now, or is on hold. */
  readonly on = $derived(!!player.session?.mix && !syncedPlayer.room);
  /** When each is on. */
  readonly times = $derived.by(() => { void minute(); return timesOf(this.list, this.at, Date.now()); });

  /** What plays is here now. */
  hears = (mediaId: string, at: number) => { if (this.list[0]?.item.id === mediaId) this.at = at; };
  shuffle = () => this.#send({ action: 'shuffle' });
  /** What was picked shows at once. */
  often = (often: Often) => { if (this.all) this.all = { ...this.all, often }; return this.#send({ action: 'often', often }); };
  tell = (on: boolean) => { if (this.all) this.all = { ...this.all, tells: on }; return this.#send({ action: 'tell', on }); };
  add = (workId: string) => this.#send({ action: 'add', workId });
  remove = (workId: string) => this.#send({ action: 'remove', workId });

  /** Puts it on where they left it, or brings it up when it plays already. */
  tune = async () => {
    if (this.on) return plays.with?.full?.();
    if (syncedPlayer.room) return told.say({ icon: 'antenna', title: 'Your mix is only for you', line: 'Leave the party to tune in' });
    const mix = await this.read(), [first] = mix?.list ?? [];
    if (!mix) told.failed('Your mix');
    else if (!first) told.say({ icon: 'antenna', title: 'Nothing in your mix can play now' });
    else void plays.media(first.item.id, { mix: true });
  };
}
export const own = new Own();
