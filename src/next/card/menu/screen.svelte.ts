// Everything the menu of a film, a series, a season, an episode or a collection knows and does. It asks Coast the same things
// the classic menu asks, and saves through the same doors, so both interfaces always agree. No looks in here.
import { api, ApiError, change } from '#lib/ui/client.js';
import { isMediaGroup, isResumable, type MediaActionData } from '#lib/media/actions.js';
import { requestScopeFormatter, type RequestDestination } from '#lib/media/requests.js';
import { sequencePath } from '#lib/media/sequence.js';
import type { WorkList, WorkListPage } from '#lib/media/work-actions.js';
import { checkinEpisodeLabel, type ActiveCheckin, type CheckinEpisodePage } from '#lib/social/checkins.js';
import { setRelationship } from '#lib/ui/relationships.js';
import type { MediaView } from '#lib/ui/types.js';
import { asker } from '../../ask.svelte';
import type { Words } from '../../notes/kinds';
import { largeOf } from '../../pictures';
import type { How } from '../../plays.svelte';
import { factsOf } from '../../titles';
import { changed } from './changed.svelte';
import { saidOf, type Did } from './said';

export type Asked = MediaActionData['requests'][number];
type Reaction = { emoji: string; count: number; mine: boolean };
/** What it needs from the page it stands on. */
export type Ways = {
  /** Says what was done, with a way back when there is one. */
  say: (words: Words, undo?: () => Promise<unknown>) => void;
  /** `what` starts the sentence, like "Your rating". */
  failed: (what: string, cause: unknown) => void;
  play: (id: string, how: How) => unknown;
  /** A collection or a list, from where you are in it. */
  start: (source: { kind: 'collection' | 'playlist'; id: string }, from?: string) => unknown;
  /** What is kept with the account and decides words here. */
  settings: () => { clearPlaysOnUnwatch?: boolean; background?: string | null };
  /** The titles on top of For You, for whoever may choose them. */
  featured: () => readonly string[] | undefined;
};

const none: WorkListPage = { items: [], page: 0, pages: 0, total: 0 };

export class Screen {
  /** As its card had it. What the server says once the menu opens comes over it. */
  #item = $state.raw() as MediaView;
  #ways: Ways;
  data = $state.raw<MediaActionData | null>(null);
  /** Asking what there is to do. */
  loading = $state(false);
  /** Saving something. One thing at a time. */
  working = $state(false);
  /** The menu could not be read. */
  failed = $state(false);
  #opened = 0;
  #reading?: AbortController;

  constructor(item: MediaView, ways: Ways) { this.#item = item; this.#ways = ways; }
  /** The row was read again. The same title goes on with what it knows, and while its menu is shut that is asked anew next time, since something may have changed elsewhere. */
  renew(item: MediaView) {
    if (item === this.#item) return;
    this.#item = item;
    if (!this.#opened && !this.working && !this.loading) this.data = null;
  }

  // What it is about.
  get item() { return this.#item; }
  get active() { return this.data?.item ?? this.#item; }
  /** The film or the series it belongs to: tracking and watching again go by that. */
  get whole() { return this.data?.wholeWork ?? this.active; }
  get group() { return isMediaGroup(this.active); }
  get known() { return !!this.data; }
  get busy() { return this.loading || this.working; }

  // Playing.
  /** What a press on Play starts: itself, or the next episode or title in it. */
  get playable() { return this.data ? this.data.playable : isMediaGroup(this.#item) ? null : this.#item; }
  get canPlay() { const { playable } = this; return playable ? (playable.canOpen ?? playable.available) : this.#item.kind === 'collection' && (this.#item.canOpen ?? this.#item.available); }
  /** In the library, with nothing to play yet. */
  get pending() { return (this.playable ?? this.active).playbackPending === true; }
  get resumes() { return !!this.playable && isResumable(this.playable); }
  get editions() { return this.data?.editions ?? []; }
  #edition = $state.raw<{ id: string; edition: string }>();
  /** The version someone chose in this menu, for what plays next. */
  get edition() { return this.#edition && this.#edition.id === this.playable?.id ? this.#edition.edition : undefined; }
  choose(edition: string) { if (this.playable) this.#edition = { id: this.playable.id, edition }; }
  /** Which episode Play means, when it is one. */
  get episode() { const { playable } = this; return playable?.kind === 'episode' ? { season: playable.seasonNumber ?? 0, number: playable.episodeNumber ?? 0, name: playable.title } : undefined; }
  /** What subtitles can be chosen for: one thing that plays. */
  get spoken() { return this.playable?.available && !this.pending && ['movie', 'episode'].includes(this.active.kind) ? this.playable : null; }

  // Where you are in it.
  get paused() { return this.whole.status === 'paused'; }
  /** It is in Progress, or next in line. */
  get going() {
    const { whole } = this;
    return !whole.dropped && !!(whole.queued || whole.rewatchStartedAt || whole.progress > 0 || this.data?.progressTargetIds.includes(whole.id) || (whole.completedEpisodes && !whole.watched));
  }
  get canPause() { const { whole } = this; return (whole.kind === 'movie' || whole.kind === 'show') && (whole.dropped || this.paused || this.going || (whole.watchlist && !whole.watched)); }
  /** Marking it adds another time, since there is one already. */
  get again() { return this.active.watched || this.active.playCount > 0; }
  get rewatching() { return this.whole.rewatchStartedAt ?? undefined; }
  /** There is something to take back: it was watched, in part or whole. */
  get seen() { const { active } = this; return !!(active.watched || active.completedEpisodes || active.progress || this.data?.progressTargetIds.includes(active.id)); }
  /** There is a place to forget. */
  get placed() { return !!this.data?.progressTargetIds.includes(this.active.id); }
  get released() { return !!this.data?.hasReleaseDate; }

  // For whoever looks after the server.
  /** What can stand on top of For You. */
  get features() { return ['movie', 'show', 'season', 'episode'].includes(this.active.kind); }
  get featured() { return this.features && !!this.#ways.featured()?.includes(this.active.id); }
  get refreshes() { return this.data?.refreshTarget ?? undefined; }
  get behind() { return this.#ways.settings().background === this.active.id; }

  /** The menu, or a part of it behind a badge, came up. */
  open = () => { this.#opened += 1; if (!this.data && !this.loading) void this.load(); };
  close = () => { this.#opened = Math.max(0, this.#opened - 1); };

  async load() {
    this.#reading?.abort();
    const reading = this.#reading = new AbortController(), { signal } = reading, target = this.#item;
    this.loading = true; this.failed = false;
    try {
      const result = await api<MediaActionData>(`media/${target.id}/actions`, undefined, 'GET', { signal });
      if (target.sequence) {
        result.item.sequence = target.sequence;
        const resolved = await api<{ next: MediaView | null }>(sequencePath(target.sequence, { from: target.sequence.entryId }), undefined, 'GET', { signal });
        if (resolved.next?.id === target.id) result.item = { ...result.item, ...resolved.next };
        result.playable = resolved.next;
      }
      if (signal.aborted) return;
      this.data = result;
      this.checkin = result.activeCheckin ?? null;
      // Its cards say the same from now on.
      // What was asked for is with the title's own data, not on its card.
      // One that was just taken back may still read as waiting, until Coast has passed that on.
      const open = result.requests.filter(({ id }) => !this.#back.has(id));
      const asked = open.some(({ state }) => state === 'pending') ? 'asked' : open.some(({ state }) => ['approved', 'processing'].includes(state)) ? 'coming' : undefined;
      changed.set(target.id, { ...factsOf(result.item), ...(asked && { request: asked }) });
    } catch (cause) {
      if (!signal.aborted) { this.failed = true; this.#ways.failed('This menu', cause); }
    } finally { if (this.#reading === reading) this.loading = false; }
  }

  /** Does it, says so, and reads the menu again. False when it did not happen. */
  async #run(what: string, task: () => Promise<unknown>, said?: Did | Words, undo?: () => Promise<unknown>) {
    if (this.working) return false;
    this.working = true;
    try {
      if ((await task()) === false) return false;
      if (said) this.#ways.say(typeof said === 'string' ? saidOf(said, this.active) : said, undo && (async () => { await undo(); await this.load(); }));
      await this.load();
      return true;
    } catch (cause) { this.#ways.failed(what, cause); return false; }
    finally { this.working = false; }
  }

  /** One change to what you watched. Coast may want it looked at first, and then asks. */
  async #track(action: string, extra: Record<string, unknown> = {}, acknowledged = false, target = this.active): Promise<unknown> {
    const path = isMediaGroup(target) && ['watch', 'unwatch', 'progress'].includes(action) ? 'tracking/bulk' : 'tracking';
    try {
      return await change(path, { mediaId: target.id, action, acknowledged, ...extra, ...(target.sequence ? { sequence: target.sequence } : {}) });
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.status === 409) || acknowledged) throw cause;
      asker.now = { title: 'Look at this change first', message: cause.message, yes: 'Go on', danger: action === 'unwatch', run: () => void this.#run('Your change', () => this.#track(action, extra, true, target), 'kept') };
      return false;
    }
  }

  // Playing.
  /** Plays what Play means: this, or what comes next in it. */
  async play(fromStart = false) {
    const target = this.active;
    if (this.pending) return;
    try {
      if ((target.kind === 'collection' || target.sequence) && target.id === this.#item.id && !fromStart) return void (await this.#ways.start(target.sequence ?? { kind: 'collection', id: target.id }, target.sequence?.entryId));
      const next = !target.sequence && !isMediaGroup(target) ? this.data?.playable ?? target
        : (await api<{ next: MediaView | null }>(target.sequence ? sequencePath(target.sequence, { from: target.sequence.entryId }) : `media/${target.id}/playable`, undefined, 'GET')).next;
      if (!next?.available) throw new Error('The next one is not there to play yet.');
      await this.#ways.play(next.id, { edition: this.edition, fromStart, sequence: next.sequence, continuationId: this.group ? target.id : next.showId });
    } catch (cause) { this.#ways.failed('Playing', cause); }
  }

  // Having watched it.
  /** Marked as watched: now, on the day it came out, or at a time. All of a series or a collection has been said yes to by then. */
  watched(when: 'now' | 'release' | 'date', at?: Date, specials = false) {
    const target = this.active, again = this.again;
    const extra = { occurredAt: when === 'release' && !isMediaGroup(target) ? `${this.data!.releaseDate}T00:00:00.000Z` : at?.toISOString(), rewatch: again, onReleaseDate: when === 'release', includeSpecials: when === 'date' && specials };
    return this.#run('Marking it', () => this.#track('watch', extra, isMediaGroup(target), target), again ? 'another' : 'watched');
  }
  unwatched() { return this.#run('Marking it', () => this.#track('unwatch', {}, true), 'unwatched'); }
  /** Starts from the beginning again. What was watched stays. */
  forget() { return this.#run('Your place', () => this.#track('progress', { positionSeconds: 0 }, true), 'forgot'); }
  /** Watching the whole film or series again, counted from then. */
  rewatch(since = new Date()) { const { id } = this.whole; return this.#run('Watching again', () => change('rewatch', { mediaId: id, startedAt: since.toISOString() }), 'again'); }
  endRewatch() { const { id } = this.whole; return this.#run('Watching again', () => change('rewatch', { mediaId: id, startedAt: null }), 'ended'); }

  // Keeping track.
  pause() { const paused = this.paused, { id } = this.whole; return this.#run('Tracking', () => change('tracking', { mediaId: id, action: paused ? 'resume' : 'pause' }), 'kept'); }
  /** Out of Progress, back in it, or next in line: whichever applies. */
  async progress() {
    const target = this.whole, removing = this.going || this.paused;
    let result: Record<string, unknown> | undefined;
    return this.#run('Progress', async () => { result = await change('continue', { mediaId: target.id, action: removing ? 'remove' : 'add' }); },
      removing ? 'hidden' : target.dropped ? 'shown' : 'next', removing ? () => change('continue', { mediaId: target.id, action: 'undo', ...result }) : undefined);
  }
  /** Kept for later, liked, or in your collection: on, or off again. */
  keep(what: 'watchlist' | 'favourite' | 'collected', target = this.active) {
    const was = !!target[what], write = (value: boolean) => setRelationship(target.id, what, value, change);
    const said: Did = was ? 'off' : what === 'watchlist' ? 'saved' : what === 'favourite' ? 'liked' : 'collected';
    return this.#run('Your list', () => write(!was), said, what === 'collected' ? undefined : () => write(was));
  }
  rate(value: number | null) {
    const { id } = this.active;
    return this.#run('Your rating', async () => {
      await change('ratings', { mediaId: id, value });
      if (this.data) this.data = { ...this.data, item: { ...this.data.item, rating: value } };
      changed.set(id, { rating: value ?? undefined });
    }, value ? { icon: 'star', title: `Rated ${value} out of 5`, line: this.active.title } : { icon: 'star', title: 'Rating removed', line: this.active.title });
  }
  /** Behind your profile, or no longer. */
  background() { const on = this.behind, { id } = this.active; return this.#run('Your profile', () => change('profile', { action: 'background', mediaId: on ? null : id }), on ? 'plain' : 'pictured'); }

  // For whoever looks after the server.
  feature() { const on = this.featured, { id } = this.active; return this.#run('For You', () => change('admin/featured-hero', { mediaId: id, featured: !on }), on ? 'unfeatured' : 'featured'); }
  refreshed = $state(false);
  async refresh() { const target = this.refreshes; if (target && await this.#run('Refreshing', () => change(`media/${target.id}/refresh`, {}))) this.refreshed = true; }

  // Reactions. Only read once someone goes there.
  reaction = $state<string | null>();
  async lookReaction() {
    const { id } = this.active;
    try { this.reaction = (await api<Record<string, Reaction[]>>(`social/reactions?targetKind=work&ids=${id}`, undefined, 'GET'))[id]?.find(({ mine }) => mine)?.emoji ?? null; }
    catch (cause) { this.#ways.failed('Reactions', cause); }
  }
  /** The same one again takes it back. */
  react(emoji: string) {
    const { id } = this.active, next = this.reaction === emoji ? null : emoji;
    return this.#run('Your reaction', async () => { await change('social/reactions', { targetKind: 'work', targetId: id, emoji: next }); this.reaction = next; });
  }

  // Checking in.
  checkin = $state.raw<ActiveCheckin | null>(null);
  /** A series or a season is checked in to by one of its episodes. */
  get parted() { return this.active.kind === 'show' || this.active.kind === 'season'; }
  /** The episode that is up, when Coast knows it: the first to offer. */
  get upNext() { const { playable } = this; return this.parted && playable?.kind === 'episode' ? { id: playable.id, label: playable.title } : undefined; }
  parts = $state.raw<CheckinEpisodePage>({ items: [], hasMore: false });
  part = $state(1);
  partsBusy = $state(false);
  partsFailed = $state(false);
  async lookParts(page = 1) {
    this.part = page; this.partsBusy = true; this.partsFailed = false;
    try { this.parts = await api<CheckinEpisodePage>(`social/checkins/episodes?workId=${this.active.id}&page=${page}`, undefined, 'GET'); }
    catch { this.partsFailed = true; }
    finally { this.partsBusy = false; }
  }
  partLabel = (episode: CheckinEpisodePage['items'][number]) => checkinEpisodeLabel(episode);
  checkIn(target = this.active.id) {
    const parent = target === this.active.id ? undefined : this.active.id;
    return this.#run('Checking in', async () => { this.checkin = await change<ActiveCheckin>('social/checkins', { workId: target, parentWorkId: parent }); }, 'checked');
  }
  checkOut(action: 'finish' | 'cancel') {
    const now = this.checkin;
    if (!now) return;
    return this.#run('Your check-in', async () => { await change(`social/checkins/${now.id}`, { action }); this.checkin = null; }, action === 'finish' ? 'finished' : 'left');
  }

  // Lists.
  lists = $state.raw<WorkListPage>(none);
  listsBusy = $state(false);
  listsFailed = $state(false);
  async lookLists(page = 1) {
    this.listsBusy = true; this.listsFailed = false;
    try {
      const next = await api<WorkListPage>(`collection/${this.active.id}/lists?page=${page}&reading=false`, undefined, 'GET');
      this.lists = page === 1 ? next : { ...next, items: [...this.lists.items, ...next.items.filter(({ id }) => !this.lists.items.some((one) => one.id === id))] };
    } catch { this.listsFailed = true; }
    finally { this.listsBusy = false; }
  }
  moreLists() { if (!this.listsBusy && this.lists.page < this.lists.pages) void this.lookLists(this.lists.page + 1); }
  /** In the list, or out of it again. A playlist takes it as often as it is added. */
  async list(list: WorkList) {
    const target = this.active, first = list.entries[0];
    let added: { entryId: string; added: boolean } | undefined;
    const done = list.playlist || !first
      ? await this.#run('Your list', async () => { added = await change(`lists/${list.id}/items`, { mediaId: target.id }); }, { icon: 'list', title: `Added to ${list.name}`, line: target.title },
        async () => { if (added?.added) await change(`lists/${list.id}/items`, { entryId: added.entryId }, 'DELETE'); })
      : await this.#run('Your list', () => change(`lists/${list.id}/items`, { entryId: first.id }, 'DELETE'), { icon: 'list', title: `Taken off ${list.name}`, line: target.title },
        () => change(`lists/${list.id}/items`, { mediaId: target.id, restorePosition: first.position }));
    if (done) await this.lookLists();
    return done;
  }
  /** A new one, with this title in it. */
  async newList(name: string) {
    const { id, title } = this.active;
    const done = await this.#run('Your list', () => change('lists', { name, mediaId: id }), { icon: 'list', title: `Added to ${name}`, line: title });
    if (done) await this.lookLists();
    return done;
  }

  // Asking for it.
  /** The film or the series that is asked for, whatever part of it this is. */
  get wanted() { return this.data ? this.data.requestTarget : ['movie', 'show'].includes(this.#item.kind) ? this.#item : null; }
  get asks() { return this.data?.requests ?? []; }
  get scopeOf() { return requestScopeFormatter(this.asks); }
  get answers() { return this.asks.some((one) => one.canCancel || one.canApprove || one.canDecline); }
  /** One of them is still on its way. */
  get asked() { return this.asks.some(({ state }) => ['pending', 'approved', 'processing'].includes(state)); }
  /** Why it cannot be asked for, if it cannot. */
  get unaskable() {
    return !this.data ? 'Checking whether it can be requested' : !this.data.requestsEnabled ? this.data.requestUnavailable ?? 'Requests are not available.'
      : !this.wanted?.tmdbId ? 'It has to be matched with TMDB first' : '';
  }
  /** Where it can go, in which quality, and which seasons. Read once someone goes there. */
  options = $state.raw<RequestDestination[]>();
  optionsBusy = $state(false);
  optionsFailed = $state(false);
  async lookOptions() {
    const item = this.wanted;
    if (this.optionsBusy || this.options || this.unaskable || !item) return;
    this.optionsBusy = true; this.optionsFailed = false;
    try { this.options = (await api<{ destinations: RequestDestination[] }>(`requests/options?mediaId=${item.id}`, undefined, 'GET')).destinations; }
    catch { this.optionsFailed = true; }
    finally { this.optionsBusy = false; }
  }
  /** The Request part came up, maybe before anything else of the menu was read. */
  async lookRequest() { if (!this.data) await this.load(); await this.lookOptions(); }
  /** Asks for it. `keep` also keeps it for later. */
  async request(ask: { server: string; sharp: boolean; seasons: number[]; keep: boolean }) {
    const item = this.wanted;
    if (!item) return false;
    const done = await this.#run('Your request', () => change('requests', { mediaId: item.id, instanceId: ask.server, is4k: ask.sharp, seasons: ask.seasons, watchlist: ask.keep }),
      { art: largeOf(item.backdrop ?? item.poster), icon: 'download', title: `Asked for ${item.title}`, line: 'Waiting for a yes' });
    if (done) { this.options = undefined; changed.set(item.id, { request: 'asked' }); }
    return done;
  }
  #back = new Set<string>();
  answer(request: Asked, action: 'cancel' | 'approve' | 'decline') {
    return this.#run('That request', async () => { await change(`requests/${request.id}`, { action }); this.options = undefined; if (action !== 'approve') { this.#back.add(request.id); if (this.wanted) changed.set(this.wanted.id, { request: undefined }); } }, action === 'approve' ? 'approved' : action === 'decline' ? 'declined' : 'cancelled');
  }
}
