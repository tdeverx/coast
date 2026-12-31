// Everything about requests that the sidebar and the pill know: your own and how far they are, what waits for an answer, and what was just asked or answered and can still be taken back.
import { lasts, type NoteContent } from 'coastal';
import { api, change } from '#lib/ui/client.js';
import { setRelationship } from '#lib/ui/relationships.js';
import type { FollowMode, RequestAbout, RequestEntry, RequestFollow, RequestMoves, RequestsWaiting } from '#lib/media/request-pages.js';
import type { RequestDestination } from '#lib/media/requests.js';
import { changed } from '../card/menu/changed.svelte';
import { told } from '../notes/told';
import { shownOf } from '../titles';
import { percent } from '../when';
import { furthestOf, stageOf, whatOf, type Wish } from './words';

/** Of a title: all there is to ask for, and where it can go. */
export type Choices = { about: RequestAbout; servers: RequestDestination[] };
type Fresh = { ids: string[]; ends?: NoteContent['ends']; kept: string[]; follows?: string };
export type Settled = { says: string; line: string; no?: boolean; ids: string[]; ends?: NoteContent['ends'] };
// by hand: Coast's server looks at a download again after 15 seconds, and while nobody has the page open once a minute is enough for the pill
const CLOSE = 20_000, FAR = 60_000;
/** Long enough to think about, and shorter than Coast waits before it passes anything on. */
const back = () => { const over = lasts.undo * 1000 * 2; return { at: performance.now() + over, over }; };

export class Requests {
  mine = $state.raw<RequestEntry[]>();
  moves = $state.raw<Record<string, RequestMoves>>({});
  waits = $state.raw<RequestsWaiting>();
  /** The shows whose seasons ask for themselves. */
  follows = $state.raw<RequestFollow[]>();
  failed = $state(false);
  /** Asked for a moment ago, so it stands on top. For as long as `ends` it can be taken back. */
  fresh = $state.raw<Fresh>();
  /** The last answer. */
  last = $state.raw<Settled>();
  /** What the page with the seasons or the movies begins with: what someone pressed before, filled in. */
  meant = $state.raw<{ id: string; seasons?: number[]; items?: string[]; follow?: FollowMode; sharp?: boolean }>();
  /** The title there is only one way to ask for, so its first page is already the one that sends it. */
  only = $state.raw<string>();
  /** The title that shouldn't go to Later with its request. */
  passes = $state.raw<string>();
  #titles: Record<string, Promise<Choices> | undefined> = {};
  #timer?: ReturnType<typeof setTimeout>;
  #late?: ReturnType<typeof setTimeout>;

  constructor(private may: () => { requests: boolean; admin: boolean }, /** Something here changed what the rows of the hub say. */ private onchange: () => void = () => {}) {}

  read = async () => {
    if (!this.may().requests) return;
    try { this.mine = await api<RequestEntry[]>('requests/mine', undefined, 'GET'); this.failed = false; await this.look(); }
    catch { this.failed = true; }
  };
  /** How far the downloads are. Only asked while something is on its way. */
  look = async () => {
    if (!this.mine?.some(({ state, sent }) => sent && (state === 'approved' || state === 'processing'))) { this.moves = {}; return; }
    try { this.moves = await api<Record<string, RequestMoves>>('requests/moving', undefined, 'GET'); } catch { /* What was known stays, and it is asked again. */ }
  };
  readFollows = async () => { if (this.may().requests) try { this.follows = await api<RequestFollow[]>('requests/follows', undefined, 'GET'); } catch { /* What was known stays. */ } };
  readWaits = async () => {
    try { this.waits = await api<RequestsWaiting>('requests/waiting', undefined, 'GET'); this.failed = false; } catch { this.failed = true; }
  };
  /** Keeps both going for as long as the page is there. `near` says someone looks at them. Gives back how to stop. */
  watch = (near: () => boolean) => {
    void this.read();
    let last = Date.now();
    const clock = setInterval(() => {
      if (document.hidden || Date.now() - last < (near() ? CLOSE : FAR)) return;
      last = Date.now();
      // Whether it was answered or is there is news too, for the pill as well, and that comes with the list.
      void this.read();
    }, CLOSE);
    return () => { clearInterval(clock); clearTimeout(this.#timer); clearTimeout(this.#late); };
  };

  /** Your request that shows how far a title is. Looks again when the list doesn't have it, since it may have been asked for somewhere else. */
  nearest = async (item: Parameters<typeof furthestOf>[1]) => {
    const find = () => furthestOf(this.own ?? [], item, this.moves), known = find();
    if (known) return known;
    await this.read();
    return find();
  };
  /** What there is to ask for of a title. Known while someone goes from one page to the next, and read again for the next question. */
  choices = (id: string, again = false): Promise<Choices> => {
    const known: Promise<Choices> | undefined = this.#titles[id];
    if (!again && known) return known;
    const all = (async () => {
      const about = await api<RequestAbout>(`requests/about?mediaId=${id}`, undefined, 'GET');
      return { about, servers: (await api<{ destinations: RequestDestination[] }>(`requests/options?mediaId=${about.item.id}`, undefined, 'GET')).destinations };
    })();
    this.#titles = { ...this.#titles, [id]: all };
    all.catch(() => { const { [id]: _, ...rest } = this.#titles; this.#titles = rest; });
    return all;
  };
  /** For the switch that says whether a title goes to Later with its request. */
  laterOf = ({ item: { id }, keeps }: RequestAbout) => (keeps ? { on: this.passes !== id, put: (on: boolean) => { this.passes = on ? undefined : id; } } : undefined);
  #forget() { this.#titles = {}; }

  /** Asks for it. With `items` for each of those titles, as many as can be. Says whether anything was. */
  send = async (about: RequestAbout, { server, sharp, seasons }: Wish, more: { items?: string[]; follow?: FollowMode; /** Admins hear of it once it is watched. */ leaves?: boolean } = {}) => {
    const { item, collection } = about, all = more.items ?? (item.kind === 'show' && !seasons.length ? [] : [item.id]), ids: string[] = [], kept: string[] = [], later = this.passes !== item.id;
    let cause: unknown;
    for (const mediaId of all) try {
      const { id, also = [] } = await change<{ id: string; also?: string[] }>('requests', { mediaId, instanceId: server, is4k: sharp, seasons, undo: true, watchlist: later, removeWatched: more.leaves });
      ids.push(id, ...also); changed.set(mediaId, { request: 'asked' });
      if (later && !(mediaId === item.id ? item : collection?.items.find((one) => one.id === mediaId))?.watchlist) kept.push(mediaId);
    } catch (refused) { cause = refused; }
    if (all.length && !ids.length) { told.failed('Your request', cause); return false; }
    try { if (more.follow) await api('requests/follow', { mediaId: item.id, on: true, mode: more.follow, instanceId: server, is4k: sharp, watchlist: later, removeWatched: more.leaves }); }
    catch (refused) { told.failed('Asking for new seasons', refused); if (!ids.length) return false; }
    clearTimeout(this.#timer); this.passes = undefined;
    this.fresh = { ids, ends: ids.length ? back() : undefined, kept, follows: more.follow ? item.id : undefined };
    this.#timer = setTimeout(() => { if (this.fresh) this.fresh = { ...this.fresh, ends: undefined }; }, this.fresh.ends?.over);
    if (more.follow) void this.readFollows();
    this.#forget(); await this.read(); this.onchange();
    return true;
  };
  /** Takes back what was just asked for, and what came with it. */
  undo = async () => {
    const { fresh } = this;
    if (!fresh) return;
    clearTimeout(this.#timer); this.fresh = undefined;
    await this.cancel(fresh.ids);
    await Promise.allSettled([...fresh.kept.map((id) => setRelationship(id, 'watchlist', false, change)), ...(fresh.follows ? [this.unfollow(fresh.follows)] : [])]);
  };
  cancel = async (ids: string[]) => {
    const before = this.mine;
    this.mine = before?.filter(({ id }) => !ids.includes(id));
    try {
      for (const id of ids) { await change(`requests/${id}`, { action: 'cancel' }); const one = before?.find((entry) => entry.id === id); if (one) changed.set(one.item.id, { request: undefined }); }
      this.#gone = [...this.#gone, ...ids];
    } catch (cause) { told.failed('Cancelling', cause); this.mine = before; }
    this.#forget(); await this.read(); this.onchange();
  };
  /** Cancelled here. Seerr hears of it in its own time, and until then the list still has it. */
  #gone = $state.raw<string[]>([]);
  readonly own = $derived(this.mine?.filter(({ id }) => !this.#gone.includes(id)));
  unfollow = async (mediaId: string) => {
    try { await api('requests/follow', { mediaId, on: false }); this.follows = this.follows?.filter(({ item }) => item.id !== mediaId); this.#forget(); await this.read(); } catch (cause) { told.failed('That change', cause); }
  };
  /** Says you still want it. Once a day for each. */
  bump = async (id: string) => {
    try { await change(`requests/${id}/bump`, {}); } catch (cause) { told.failed('Bumping it', cause); }
    await this.read();
  };
  /** Sends one that failed on its way again, as it was. */
  again = async (id: string) => {
    try { await change(`requests/${id}`, { action: 'again' }); } catch (cause) { told.failed('Asking again', cause); }
    this.#forget(); await this.read(); this.onchange();
  };
  /** Other seasons, or another quality, for one that waits. */
  save = async (id: string, { sharp, seasons }: Wish) => {
    try { await change(`requests/${id}`, { action: 'change', seasons, is4k: sharp }); } catch (cause) { told.failed('Your request', cause); return false; }
    this.#forget(); await this.read(); this.onchange();
    return true;
  };

  /** Answers them, and stands on top until someone goes on. Until Coast passes it on it can be taken back. `seasons` only for one. */
  answer = async (all: RequestEntry[], action: 'approve' | 'decline', more: { seasons?: number[]; reason?: string } = {}) => {
    const done: RequestEntry[] = [];
    let cause: unknown;
    for (const { id, ...rest } of all) try { await change(`requests/${id}`, { action, ...more, undo: true }); done.push({ id, ...rest }); } catch (refused) { cause = refused; }
    if (cause) told.failed(all.length > 1 ? 'Some of those answers' : 'That answer', cause);
    if (done.length) {
      const [first] = done, name = first!.item.title, who = first!.person?.name;
      clearTimeout(this.#late);
      this.last = {
        says: done.length > 1 ? `${done.length} requests approved` : `${name} ${action === 'approve' ? 'approved' : 'declined'}`, no: action === 'decline', ids: done.map(({ id }) => id), line: who ? `${who} will know` : '',
        // What Coast itself holds is answered right here, so there is nothing left to stop.
        ends: done.every(({ sent }) => sent) ? back() : undefined,
      };
      this.#late = setTimeout(() => { this.last = undefined; }, this.last.ends?.over ?? lasts.read * 1000);
    }
    await this.readWaits(); this.onchange();
    return done.length > 0;
  };
  takeBack = async () => {
    const { last } = this;
    clearTimeout(this.#late); this.last = undefined;
    const all = await Promise.allSettled((last?.ids ?? []).map((id) => change(`requests/${id}`, { action: 'take-back' })));
    const late = all.find((one) => one.status === 'rejected');
    if (late) told.failed('Taking it back', late.reason);
    await this.readWaits(); this.onchange();
  };

  /** For the pill: the one that is nearest, while it comes in. */
  readonly coming = $derived.by((): NoteContent | undefined => {
    const near = (this.own ?? []).filter((one) => this.moves[one.id] && stageOf(one, this.moves[one.id]) === 2).sort((one, other) => this.moves[other.id]!.done - this.moves[one.id]!.done)[0];
    if (!near) return;
    const { done } = this.moves[near.id]!, { name, wide } = shownOf(near.item);
    return { id: `coming-${near.id}`, title: name, line: `${whatOf(near)}, ${percent(done)}`, art: wide || undefined, done };
  });
}
