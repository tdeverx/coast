// Everything the menu of a game, a book, a comic, a volume or music knows and does. It asks Coast the same things the classic
// menu asks, and saves through the same doors, so both interfaces always agree. No looks in here.
import { randomId } from '#lib/diagnostics.js';
import type { WorkActionState, WorkList, WorkListPage } from '#lib/media/work-actions.js';
import { publicSharePath } from '#lib/sharing/policy.js';
import type { CheckinTrackPage } from '#lib/social/checkins.js';
import type { FriendEntry } from '#lib/social/model.js';
import { api, change, message, refreshAfterChange } from '#lib/ui/client.js';
import { retryMenuRead } from '#lib/ui/controls/menu-read-retry.js';
import type { Relationship } from '#lib/ui/relationships.js';
import { any, books, games, music, type Ask, type Session } from './catalogue-asks';
import { heard, offersOf, paged, type Thing, type Viewer } from './catalogue-offers';
import { editionsOf, gameOf, nowOf, pagesOf, pastOfListen, pastOfReading, pastOfSession, readingStateOf, statusOf, type GameDetail, type ListenRow, type Past, type ReadingRow, type RoundRow, type RoundRows, type RoundState, type SessionRow, type Reading } from './catalogue-shape';
import { told } from '../../notes/told';
import { mayUnrate } from '../../together/unrate';
import { changed } from './changed.svelte';

/** How something ended. `said` is empty where the classic menu says nothing; `why` is empty when it was only too soon to ask.
 *  `undo` and `confirm` are there for the shape a film's menu has too. For these kinds Coast knows neither. */
export type Done = { ok: true; said: string; undo?: () => Promise<void> } | { ok: false; why: string; confirm?: { title: string; line: string } };
/** Something to pick from, that comes a page at a time. */
export type Pages<Item> = { items: Item[]; more: boolean; page: number };
export type Choice = { id: string; title: string };
export type Link = { id: string; address: string };
export type Ways = {
  /** `page.data`, as it is now. */
  viewer: () => Viewer;
  /** On someone else's profile or library, where nothing can be changed. */
  looking?: () => boolean;
  /** Starts the player or opens the reader. That part is not in here. */
  onplay?: (thing: Thing, how: { shuffle?: boolean; read?: boolean }) => unknown;
};

const stale = 'Saved. Actions could not refresh; reopen or retry loading them.';
const nothing = <Item>(): Pages<Item> => ({ items: [], more: false, page: 0 });
const joined = <Item extends { id: string }>(old: Item[], more: Item[]) => [...old, ...more.filter(({ id }) => !old.some((one) => one.id === id))];
const midnight = (day: string) => new Date(`${day}T00:00:00.000Z`);

export class Catalogue {
  #thing = $state.raw<Thing>(undefined!);
  #ways: Ways;
  /** What the server says of it. */
  #state = $state.raw<WorkActionState>();
  #rows = $state.raw<Pages<RoundRow>>(nothing());
  #detail = $state.raw<GameDetail>();
  #reread = $state.raw<{ startedAt: string | null; completedAt: string | null }>();
  #reaction = $state<string>();
  #past = $state.raw<Pages<Past>>();
  /** Which time through a game, which version and which platform someone picked here. */
  #round = $state<string>();
  #edition = $state<string>();
  #platform = $state<string>();
  #checkedInTo = $state.raw<Choice>();

  /** Asking what there is to do. */
  loading = $state(false);
  /** Saving something. One thing at a time. */
  working = $state(false);
  /** Why it could not be read. */
  failed = $state('');
  /** The lists it can go in. */
  lists = $state.raw<Pages<WorkList>>(nothing());
  /** The tracks of an artist: to check in to, and to log. */
  tracks = $state.raw<Pages<Choice>>(nothing());
  songs = $state.raw<Pages<Choice>>(nothing());
  friends = $state.raw<Pages<FriendEntry>>(nothing());

  #reading?: AbortController;
  #first?: Promise<boolean>;
  /** The same session or listen, tried again, is kept once. */
  #tries = new Map<string, string>();

  constructor(thing: Thing, ways: Ways) { this.#thing = thing; this.#ways = ways; }

  get thing() { return this.#thing; }
  get busy() { return this.loading || this.working; }
  get ready() { return !!this.#state; }
  get #game() { return gameOf(this.#state?.game, this.#detail, { edition: this.#edition, platform: this.#platform }); }
  /** Everything the menu shows. */
  readonly now = $derived.by(() => nowOf(this.#state, {
    unknown: heard(this.#thing.kind) && !this.#thing.workId, rows: this.#rows.items, detail: this.#detail, edition: this.#edition, platform: this.#platform,
    reaction: this.#reaction, past: this.#past?.items, reread: this.#reread,
    checkedInTo: this.#checkedInTo && this.#checkedInTo.id === this.#state?.activeCheckin?.workId ? this.#checkedInTo.title : undefined,
  }));
  /** What is offered of it. */
  readonly can = $derived.by(() => offersOf(this.#ways.viewer(), this.#thing, this.#state && { ...this.#state, game: this.#game }, this.#ways.looking?.()));
  readonly pages = $derived.by(() => pagesOf(this.#thing));
  readonly editions = $derived.by(() => (this.#detail ? editionsOf(this.#detail) : []));
  readonly platforms = $derived.by(() => [...(this.#detail?.selectedVersion.platforms ?? this.#game?.platforms ?? [])]);
  /** The day it came out, on this platform. */
  readonly release = $derived.by(() => { const day = this.#game?.releaseDate; return day ? midnight(day) : undefined; });
  /** Your profile stands before its picture. */
  get behind() { const { workId } = this.#thing; return !!workId && this.#ways.viewer().user?.settings?.profile?.backgroundMediaId === workId; }
  get moreRounds() { return this.#rows.more; }
  get morePast() { return !!this.#past?.more; }

  // Reading.
  /** The menu came up. */
  open = () => { if (!this.loading && (!this.#state || this.#behind)) void this.load(); };
  /** It got other stars somewhere else on the page. */
  get #behind() { const now = changed.of(this.#thing.id); return 'rating' in now && now.rating !== this.now.rating; }
  /** The menu is gone, or it is about something else now. */
  stop = () => { this.#reading?.abort(); this.#reading = undefined; this.#first = undefined; this.loading = false; };
  /** Asks again. False when that did not work, and `failed` says why. */
  load = (): Promise<boolean> => {
    this.#reading?.abort();
    const reading = this.#reading = new AbortController();
    return (this.#first = this.#load(reading.signal, () => this.#reading === reading));
  };
  #get<T>(path: string, signal: AbortSignal) { return retryMenuRead(() => api<T>(path, undefined, 'GET', { signal }), signal, () => !signal.aborted); }
  async #load(signal: AbortSignal, current: () => boolean) {
    const { workId } = this.#thing;
    if (!workId || !this.can.keep) return false;
    this.loading = true; this.failed = '';
    try {
      const state = await this.#get<WorkActionState>(`collection/${workId}${this.#round ? `?playthrough=${this.#round}` : ''}`, signal);
      if (!current()) return false;
      this.#state = state;
      const { rating, saved } = this.now;
      // Its cards say the same from now on.
      changed.set(this.#thing.id, { rating, saved });
      void this.#rest(workId, state, signal);
      return true;
    } catch (cause) {
      if (current() && !signal.aborted) this.failed = message(cause);
      return false;
    } finally { if (current()) this.loading = false; }
  }
  /** What the menu can do without for a moment. Each part that does not come is left out. */
  async #rest(workId: string, state: WorkActionState, signal: AbortSignal) {
    const get = async <T>(path: string, then: (value: T) => void) => { try { const value = await this.#get<T>(path, signal); if (!signal.aborted) then(value); } catch { /* It is not shown. */ } };
    const { kind } = this.#thing, reading = state.reading;
    if (!reading?.rereadId) this.#reread = undefined;
    await Promise.all([
      kind === 'game' && get<RoundRows>(`games/${workId}/playthroughs?page=1`, ({ items, hasMore }) => { this.#rows = { items, more: hasMore, page: 1 }; }),
      kind === 'game' && get<GameDetail>(this.#editionPath(workId, this.#edition ?? state.game?.gameId), (detail) => { this.#detail = detail; }),
      reading?.rereadId && get<{ progress?: { startedAt: string | null; completedAt: string | null } | null }>(`reading/${workId}`, ({ progress }) => { this.#reread = progress ?? undefined; }),
      heard(kind) && !this.#past && this.loadPast(),
      this.can.react && get<Record<string, { emoji: string; mine: boolean }[]>>(`social/reactions?targetKind=work&ids=${workId}`, (all) => { this.#reaction = all[workId]?.find(({ mine }) => mine)?.emoji; }),
    ]);
  }
  #editionPath = (workId: string, edition?: string) => `games/${workId}${edition && edition !== workId ? `?version=${edition}` : ''}`;
  /** Known, or asked for now. */
  async #ensure() {
    if (this.#state) return true;
    return (this.loading && this.#first) || this.load();
  }

  // Saving.
  /** Does it once it is known what it is about, and reads again. `ask` gives nothing when that is no longer there. */
  async #do<T = unknown>(ask: () => Ask | undefined, { after, needs = true, reload = true }: { after?: (result: T) => string | void; needs?: boolean; reload?: boolean } = {}): Promise<Done> {
    if (this.working) return { ok: false, why: '' };
    this.working = true;
    try {
      if (needs && !(await this.#ensure())) return { ok: false, why: this.failed };
      const it = ask();
      if (!it) return { ok: false, why: 'That is no longer there. Open the menu again.' };
      const result = await change<T>(it.path, it.body, it.method), said = after?.(result) ?? it.said;
      if (reload && !(await this.load()) && this.failed) this.failed = stale;
      else if (reload && this.#past) await this.loadPast(true);
      return { ok: true, said };
    } catch (cause) { return { ok: false, why: message(cause) }; }
    finally { this.working = false; }
  }
  get #work() { return this.#thing.workId; }
  /** Something about the title itself, for which nothing else has to be known. */
  #plain<T = unknown>(ask: (work: string) => Ask, more: { after?: (result: T) => string | void; reload?: boolean } = {}) { return this.#do<T>(() => (this.#work ? ask(this.#work) : undefined), { needs: false, ...more }); }
  #once(what: string) { const id = this.#tries.get(what) ?? randomId(); this.#tries.set(what, id); return id; }

  /** Music that came from a service: finds it in Coast, after which the rest can be done with it. */
  async lookUp(): Promise<Done> {
    const { id, connectionId, workId } = this.#thing;
    if (workId) return { ok: true, said: '' };
    if (this.working || !this.can.lookUp || !connectionId) return { ok: false, why: '' };
    this.working = true;
    try {
      const { item } = await api<{ item: { workId?: string } }>(`providers/${connectionId}/music/${encodeURIComponent(id)}`, undefined, 'GET');
      if (!item.workId) return { ok: false, why: 'Coast could not find this.' };
      this.#thing = { ...this.#thing, workId: item.workId };
      return (await this.load()) ? { ok: true, said: '' } : { ok: false, why: this.failed };
    } catch (cause) { return { ok: false, why: message(cause) }; }
    finally { this.working = false; }
  }

  // Playing, by whoever can.
  play = (shuffle = false) => (shuffle ? this.can.shuffle : this.can.play) && this.#ways.onplay?.(this.#thing, { shuffle });
  read = () => this.can.read && this.#ways.onplay?.(this.#thing, { read: true });

  // Any of them.
  /** Half stars, 0.5 to 5. Nothing, or 0, takes it away, which asks first where the words of a review would go too. */
  rate = async (stars?: number, sure = false): Promise<Done> => {
    if (!stars && !sure && this.#work) {
      const again = async () => { const done = await this.rate(0, true); if (!done.ok && done.why) told.failed('Your rating', new Error(done.why)); };
      try { if (!await mayUnrate(this.#work, again, this.#thing.kind === 'game')) return { ok: false, why: '' }; } catch (cause) { return { ok: false, why: message(cause) }; }
    }
    return this.#plain((work) => any.rate(work, stars || null));
  };
  /** The same one again takes it away. */
  react = (emoji: string) => this.#plain((work) => any.react(work, this.#reaction === emoji ? null : emoji), { after: () => { this.#reaction = this.#reaction === emoji ? undefined : emoji; } });
  #keep = (what: Relationship, on: boolean) => this.#plain((work) => any.keep(work, what, on));
  save = (on = !this.now.saved) => this.#keep('watchlist', on);
  collect = (on = !this.now.collected) => this.#keep('collected', on);
  like = (on = !this.now.liked) => this.#keep('favourite', on);
  queue = (on = !this.now.queued) => this.#keep('queued', on);
  background = (on = !this.behind) => this.#plain((work) => any.background(work, on), { reload: false });

  // Lists.
  /** The next ones, or the first again. */
  listsBusy = $state(false);
  listsFailed = $state(false);
  loadLists = async (again = false) => {
    this.listsBusy = true; this.listsFailed = false;
    const page = again ? 0 : this.lists.page, came = await this.#pageOfLists(again);
    this.listsBusy = false; this.listsFailed = !came && (!page || this.lists.more);
    return came;
  };
  #pageOfLists = (again: boolean) => this.#more(again, () => this.lists, (all) => { this.lists = all; }, async (work, page, signal) => {
    const { items, pages } = await this.#get<WorkListPage>(`collection/${work}/lists?page=${page}&reading=${paged(this.#thing.kind)}`, signal);
    return { items, more: page < pages };
  });
  inList = ({ count }: WorkList) => count > 0;
  async list(list: WorkList) { return this.#then(await this.#plain((work) => any.list(work, list)), () => this.loadLists(true)); }
  /** Of the list this card stands in. */
  moveIn = (list: string, entry: string, by: -1 | 1) => this.#do(() => any.move(list, entry, by), { needs: false, reload: false });
  takeOut = (list: string, entry: string) => this.#do(() => any.remove(list, entry), { needs: false, reload: false });
  async #then(done: Done, next: () => Promise<unknown>) { if (done.ok) await next(); return done; }

  /** One more page of something to pick from. The error is in `failed`. */
  async #more<Item extends { id: string }>(again: boolean, have: () => Pages<Item>, set: (all: Pages<Item>) => void, get: (work: string, page: number, signal: AbortSignal) => Promise<{ items: Item[]; more: boolean }>) {
    const work = this.#work, old = again ? nothing<Item>() : have(), before = have(), page = old.page + 1;
    if (!work || (old.page && !old.more)) return false;
    const signal = (this.#reading ??= new AbortController()).signal;
    try {
      const { items, more } = await get(work, page, signal);
      // Someone else was first, or it is about something else by now.
      if (signal.aborted || have() !== before) return false;
      set({ items: joined(old.items, items), more, page });
      return true;
    } catch (cause) { if (!signal.aborted) this.failed = message(cause); return false; }
  }

  // Checking in.
  loadTracks = (again = false) => this.#more(again, () => this.tracks, (all) => { this.tracks = all; }, async (work, page, signal) => {
    const { items, hasMore } = await this.#get<CheckinTrackPage>(`social/checkins/tracks?workId=${work}&page=${page}`, signal);
    return { items, more: hasMore };
  });
  /** Of an artist it is one track, and without a choice the first. */
  async checkIn(track?: Choice): Promise<Done> {
    if (this.#thing.kind !== 'artist') return this.#plain((work) => any.checkIn(work));
    if (!track && !this.tracks.page && !(await this.loadTracks())) return { ok: false, why: this.failed };
    const one = track ?? this.tracks.items[0];
    if (!one) return { ok: false, why: 'No known tracks to check in to.' };
    return this.#plain((work) => any.checkIn(one.id, work), { after: () => { this.#checkedInTo = one; } });
  }
  /** Ends it as if it was seen through, or as if it never was. */
  checkOut = (action: 'finish' | 'cancel') => this.#do<{ state: string }>(() => { const at = this.#state?.activeCheckin; return at ? any.checkOut(at.id, action) : undefined; }, { after: ({ state }) => (state === 'completed' ? 'Check-in finished.' : 'Check-in cancelled.') });

  // Games.
  /** The time through it that the menu is about. */
  async pickRound(round: string) {
    if (round === this.now.round) return;
    this.#round = round; this.#edition = this.#platform = undefined; this.#past = undefined;
    await this.load();
  }
  loadRounds = () => this.#more(false, () => this.#rows, (all) => { this.#rows = all; }, async (work, page, signal) => {
    const { items, hasMore } = await this.#get<RoundRows>(`games/${work}/playthroughs?page=${page}`, signal);
    return { items, more: hasMore };
  });
  /** The version what is done next is about, with the last time through that one. */
  async pickEdition(edition: string) {
    const work = this.#work;
    if (!work || edition === this.now.edition) return;
    const signal = (this.#reading ??= new AbortController()).signal;
    try {
      const detail = await this.#get<GameDetail>(this.#editionPath(work, edition), signal);
      if (signal.aborted) return;
      this.#detail = detail; this.#edition = edition; this.#platform = undefined; this.#past = undefined; this.#round = detail.playthroughs[0]?.id;
      await this.load();
    } catch (cause) { if (!signal.aborted) this.failed = message(cause); }
  }
  /** Goes with what is done next. Coast does not keep it by itself. */
  pickPlatform = (platform: string) => { this.#platform = platform; };
  /** The version it is about, or the game itself. */
  get #version() { return this.#game?.gameId ?? this.#work ?? ''; }
  /** What was made is what the menu is about from now on. */
  #made = ({ id }: { id?: string }) => { if (id) { this.#round = id; this.#edition = this.#platform = undefined; this.#past = undefined; } };
  /** Another time through it. `again` when it is not the first. */
  start = (again = !!this.#game?.playthrough) => this.#do<{ id: string }>(() => games.start(this.#version, { platform: this.#game?.platforms[0], again }), { after: this.#made });
  replay = (at?: Date) => this.#do<{ id: string }>(() => games.replay(this.#version, { platform: this.#game?.platforms[0], at }), { after: this.#made });
  #turn = (state: RoundState) => this.#do(() => { const one = this.#game?.playthrough; return one ? games.turn(one.id, statusOf[state]) : undefined; });
  /** How far you are, 0 to 100, and what you are doing with it. */
  progress = (done: number, state?: RoundState) => this.#do(() => { const one = this.#game?.playthrough; return one ? games.progress(one.id, state ? statusOf[state] : one.status, done) : undefined; });
  session = (session: Session) => {
    const what = () => `session ${this.#game?.playthrough?.id} ${session.minutes} ${+session.at} ${session.note ?? ''}`;
    return this.#do(() => { const one = this.#game?.playthrough; return one ? games.session(one.id, this.#once(what()), session) : undefined; }, { after: () => { this.#tries.delete(what()); } });
  };

  // Books and comics.
  get #place() { return this.#state?.reading; }
  /** The page you are on, and of how many. */
  toPage = (page: number, pages: number | undefined = this.now.pages, state?: Reading) => this.#do(() => (this.#work ? books.progress(this.#work, { state: state ? readingStateOf[state] : this.#place?.state ?? 'reading', page, pages }) : undefined));
  setReading = (state: Reading) => this.#plain((work) => books.state(work, readingStateOf[state]));
  unread = () => this.#plain((work) => books.unread(work));

  // What is the same thing for more than one of them.
  /** Played, read or listened to: now, or on a day. Of an artist it is one track. */
  async mark(at?: Date, track?: Choice): Promise<Done> {
    const { kind } = this.#thing;
    if (kind === 'game') return this.#do<{ id: string }>(() => games.played(this.#version, { round: this.#game?.playthrough?.id, platform: this.#game?.platforms[0], at }), { after: this.#made });
    if (paged(kind)) return this.#plain((work) => books.done(work, at));
    if (kind === 'artist' && !track) return { ok: false, why: 'Choose a track first.' };
    const what = `listen ${track?.id ?? this.#work} ${at ? +at : ''}`;
    return this.#plain((work) => music.log(track?.id ?? work, this.#once(what), { album: kind === 'album', at }), { after: () => { this.#tries.delete(what); } });
  }
  /** A game, on the day it came out. */
  async markOnRelease(): Promise<Done> {
    if (!(await this.#ensure())) return { ok: false, why: this.failed };
    return this.release ? this.mark(this.release) : { ok: false, why: 'Coast does not know when it came out.' };
  }
  /** Once more, from now or since a day. */
  again = (at?: Date) => (this.#thing.kind === 'game' ? this.replay(at) : this.#plain((work) => books.again(work, at)));
  /** No longer once more. A book goes back to where it was. */
  endAgain = () => (this.#thing.kind === 'game' ? this.#turn('dropped') : this.#do(() => { const at = this.#place; return this.#work && at?.rereadId ? books.end(this.#work, at.rereadId) : undefined; }));
  pause = () => (this.#thing.kind === 'game' ? this.#turn('paused') : this.setReading('paused'));
  resume = () => (this.#thing.kind === 'game' ? this.#turn('playing') : this.setReading('reading'));
  /** Out of what you are in the middle of. */
  hide = () => (this.#thing.kind === 'game' ? this.#turn('dropped') : this.setReading('dropped'));
  show = () => this.resume();
  /** Where you were in it. What you did with it stays. */
  forget = () => this.#plain((work) => (heard(this.#thing.kind) ? music.forget(work) : books.forget(work)));
  /** The tracks of an artist that can be logged. */
  loadSongs = (again = false) => this.#more(again, () => this.songs, (all) => { this.songs = all; }, async (work, page, signal) => {
    const { items, hasMore } = await this.#get<{ items: Choice[]; hasMore: boolean }>(`music/${work}/log-options?page=${page}`, signal);
    return { items, more: hasMore };
  });

  // Each time.
  /** `of`: the time through a game its sessions belong to. */
  get #pastOf() { const { kind } = this.#thing; return kind === 'game' ? { kind: 'game' as const, of: this.#game?.playthrough?.id } : { kind: heard(kind) ? 'music' as const : 'reading' as const, of: this.#work }; }
  /** The next ones, or the first again. They are in `now.past`. */
  async loadPast(again = false) {
    if (!(await this.#ensure())) return false;
    const { kind, of } = this.#pastOf;
    if (!of) return false;
    return this.#more<Past>(again, () => this.#past ?? (this.#past = nothing<Past>()), (all) => { this.#past = all; }, async (_, page, signal) => {
      type Rows<Row> = { items: Row[]; pages: number };
      if (kind === 'game') { const { sessions, pages } = await this.#get<{ sessions: SessionRow[]; pages: number }>(`game-playthroughs/${of}?page=${page}`, signal); return { items: sessions.map(pastOfSession), more: page < pages }; }
      if (kind === 'reading') { const { items, pages } = await this.#get<Rows<ReadingRow>>(`reading/${of}/history?page=${page}`, signal); return { items: items.map(pastOfReading), more: page < pages }; }
      const { items, pages } = await this.#get<Rows<ListenRow>>(`music/${of}/history?page=${page}`, signal);
      return { items: items.map(pastOfListen), more: page < pages };
    });
  }
  /** Takes one time out. Where you are now stays. */
  forgetPast = (id: string) => this.#do(() => { const { kind, of } = this.#pastOf; return of ? any.forgetPast(kind, of, id) : undefined; });

  // Friends.
  loadFriends = (again = false) => this.#more(again, () => this.friends, (all) => { this.friends = all; }, async (_, page, signal) => {
    const all = await this.#get<FriendEntry[]>(`social/friends?page=${page}`, signal);
    return { items: all.slice(0, 60).filter(({ state }) => state === 'accepted'), more: all.length > 60 };
  });
  recommend = (friend: string) => this.#plain((work) => any.recommend(work, friend), { reload: false });
  /** With `friends`, by their user id, it is a party. */
  plan = (at: Date, friends?: string[]) => this.#plain((work) => any.plan(work, at, this.can.party ? friends : undefined), { reload: false });

  // A link that plays or reads without signing in.
  linkSources = (): Promise<{ id: string; name: string }[]> => api(`sharing/sources?workId=${this.#work}`, undefined, 'GET');
  async link(choice: { from: string; hours: number; closes?: boolean }): Promise<Done & { link?: Link }> {
    const work = this.#work;
    if (!work || this.working) return { ok: false, why: '' };
    this.working = true;
    try {
      const { path, body } = any.link(work, choice, paged(this.#thing.kind)), { id, token } = await api<{ id: string; token: string }>(path, body);
      void refreshAfterChange('sharing').catch(() => {});
      return { ok: true, said: '', link: { id, address: publicSharePath(token) } };
    } catch (cause) { return { ok: false, why: message(cause) }; }
    finally { this.working = false; }
  }
  unlink = (link: string) => this.#do(() => any.unlink(link), { needs: false, reload: false });

  // For whoever looks after the server.
  /** It is known where the game came from, so it can be fetched from there again. */
  get refreshes() { return this.can.refresh && !!this.#detail?.identities?.some(({ provider }) => provider === 'igdb'); }
  /** Fetches a game's details again from where they came from. */
  async refresh(): Promise<Done> {
    const work = this.#work, detail = this.#detail, from = detail?.identities?.find(({ provider }) => provider === 'igdb');
    if (!work || !from) return { ok: false, why: 'Coast does not know where this game came from.' };
    try {
      const source = (await api<{ id: string; provider: string; configured?: boolean }[]>('providers', undefined, 'GET')).find(({ provider, configured }) => provider === 'igdb' && configured);
      return source ? this.#do(() => games.refresh(source.id, from.externalId)) : { ok: false, why: 'No games service is connected.' };
    } catch (cause) { return { ok: false, why: message(cause) }; }
  }
}
