// Everything Coast told you, as its server has it, and what it told whoever runs it, which is kept apart. The pill and Activity read the same list, so an answer in one is an answer in both.
import { untrack } from 'svelte';
import { lasts, type Moment, type NoteContent } from 'coastal';
import { api, ApiError, message, refreshAfterChange } from '#lib/ui/client.js';
import type { NotificationEntry, NotificationResult } from '#lib/notifications/model.js';
import type { FriendEntry } from '#lib/social/model.js';
import { takeSent } from '../share/sent';
import { askOf, noteOf, together, type Answer, type Side, type Told, type Words } from './kinds';

export type { Side } from './kinds';
/** What the history cannot know or do by itself. */
export type Ways = {
  /** Whether this person runs the server, so they hear of that too. */
  runs: () => boolean;
  /** How much is unread and how many want to be friends, as the page knows it. When that changes there is something new to ask for. */
  news: () => { unread: number; asks: number };
  /** Goes to an address of Coast's, as the server names it. */
  go: (href: string) => void;
  /** Joins a party. The note says you are in once this is done, and stays as it is for `false`. Without it the page of the party opens. */
  onjoin?: (party: string) => unknown;
  /** Plays a title. Without it that is not offered. */
  onplay?: (work: string) => unknown;
  /** Starts a plan. Without it that is not offered. */
  onstart?: (plan: string) => unknown;
};
type Group = { id: string; at: number; told: Told; unread: string[]; fresh: boolean };
/** Answered here. It says so for as long as this page is open, also once the server let go of it. */
type Answered = Pick<Group, 'id' | 'at' | 'told'> & { note: NoteContent; waits?: boolean };

// by hand: as often as Coast looks at everything else, how many the server takes at once, and how many pages to go through for something to show
const AGAIN = 60_000, MOST = 60, PAGES = 3;
const timeOf = (text: string) => new Date(text).getTime();

export class History {
  now = $state(Date.now());
  /** The first of it is still on its way. */
  ready = $state(false);
  busy = $state(false);
  /** Why nothing came, when nothing came. It is asked for again by itself. */
  failed = $state('');
  /** There is more from before, for `more`. */
  readonly older = $derived.by(() => !!this.#next);
  #entries = $state.raw<NotificationEntry[]>([]);
  #asks = $state.raw<FriendEntry[]>([]);
  #next = $state.raw<NotificationResult['next']>(null);
  #done = $state.raw<Record<string, Answered>>({});
  #local = $state.raw<NoteContent[]>([]);
  /** Being said right now, the newest first. */
  #saying = $state.raw<string[]>([]);
  #seen = $state.raw({ activity: Date.now(), backstage: Date.now() });
  /** Answered in the pill while it was only its activity, so what comes of it is said there too. */
  answered = $state<string>();

  readonly #groups = $derived.by((): Group[] => {
    const can = { runs: this.ways.runs(), plays: !!this.ways.onplay, starts: !!this.ways.onstart };
    const all = new Map<string, { at: number; told: Told[]; unread: string[] }>();
    for (const entry of this.#entries) {
      const told = noteOf(entry, can), id = told.same ?? entry.id, one = all.get(id) ?? { at: timeOf(entry.createdAt), told: [], unread: [] };
      one.told.push(told);
      if (!entry.readAt) one.unread.push(entry.id);
      all.set(id, one);
    }
    for (const ask of this.#asks) all.set(`ask ${ask.id}`, { at: timeOf(String((ask as { createdAt?: string }).createdAt ?? 0)) || this.#opened, told: [askOf(ask)], unread: [] });
    return [...all].map(([id, { at, told, unread }]) => ({ id, at, told: together(told), unread, fresh: at > this.#seen[told[0]!.side] }));
  });
  readonly #shown = $derived.by(() => {
    const done = Object.values(this.#done);
    return [
      ...this.#groups.filter(({ id, told }) => !told.out && !this.#done[id]).map((group) => ({ id: group.id, told: group.told, moment: this.#moment(group) })),
      ...done.map(({ id, told, at, note, waits }) => ({ id, told, moment: { at, waits, note } })),
    ].sort((a, b) => b.moment.at - a.moment.at);
  });
  readonly moments = $derived<Moment[]>(this.#shown.map(({ moment }) => moment));
  /** What is about you and your friends, and what is about the server. */
  readonly own = $derived<Moment[]>(this.#shown.filter(({ told }) => told.side === 'activity').map(({ moment }) => moment));
  readonly backstage = $derived<Moment[]>(this.#shown.filter(({ told }) => told.side === 'backstage').map(({ moment }) => moment));
  /** Said right now. Pressed there it goes, and leads where it leads. */
  readonly notes = $derived.by((): NoteContent[] => this.#saying.flatMap((id) => {
    const local = this.#local.find((note) => note.id === id), kept = this.#shown.find((one) => one.id === id);
    if (local) return [{ ...local, open: local.open ?? (() => this.leave(local)) }];
    if (!kept || (kept.told.side === 'backstage' && !this.ways.runs())) return [];
    const { note } = kept.moment;
    return [{ ...note, open: () => { this.leave(note); note.open?.(); } }];
  }));
  /** What cannot wait, so Caption says it. */
  readonly urgent = $derived(new Set(this.#shown.filter(({ told }) => told.caption).map(({ id }) => id)));
  /** A party that asks for you right now. */
  readonly invite = $derived.by((): NoteContent | undefined => this.#shown.find(({ told, moment }) => told.party && moment.waits)?.moment.note);
  /** How many came since you last saw each. */
  readonly news = $derived({ activity: this.#since(this.own, 'activity'), backstage: this.#since(this.backstage, 'backstage') });
  /** When you last saw each, to bind a `Timeline` to. As that moves up, what came in between is read. */
  readonly looked: Record<Side, number>;

  #opened = Date.now();
  /** From here on something is new, on the server's clock. */
  #from?: number;
  #unread = -1;
  #asking = -1;
  #tried = 0;
  #again = false;
  #reading = new Set<string>();
  #answering = new Set<string>();
  #going = new AbortController();
  #clock: ReturnType<typeof setInterval>;
  #end: () => void;

  constructor(private ways: Ways) {
    const seen = (side: Side) => this.#seen[side], look = (at: number, side: Side) => this.read(at, side);
    this.looked = {
      get activity() { return seen('activity'); }, set activity(at) { look(at, 'activity'); },
      get backstage() { return seen('backstage'); }, set backstage(at) { look(at, 'backstage'); },
    };
    // by hand: nothing on the line says more than the minute, so this is soon enough
    this.#clock = setInterval(() => {
      this.now = Date.now();
      if (this.failed && !document.hidden && this.now - this.#tried > AGAIN) void this.refresh();
    }, 10_000);
    this.#end = $effect.root(() => {
      $effect(() => {
        const { unread, asks } = this.ways.news();
        untrack(() => { if (unread !== this.#unread || asks !== this.#asking) { this.#asking = asks; void this.refresh(); } });
      });
    });
  }

  /** Asks for the newest again. What came since is said, once, and never what was there before. */
  async refresh() {
    if (this.busy) { this.#again = true; return; }
    const { signal } = this.#going;
    this.busy = true; this.#tried = Date.now();
    try {
      const [result, friends] = await Promise.all([this.#page(), this.#asking > 0 ? api<FriendEntry[]>('social/friends?state=pending', undefined, 'GET', { signal }) : []]);
      if (signal.aborted) return;
      const from = this.#from, known = new Set([...this.#entries.map(({ id }) => id), ...this.#asks.map(({ id }) => id)]);
      // Whoever you asked yourself is in there too.
      const asks = friends.filter(({ requestedBy, userId }) => requestedBy === userId);
      const came = [...result.items.filter(({ id, readAt }) => !readAt && !known.has(id)), ...asks.filter(({ id }) => !known.has(id))].map(({ id }) => id);
      this.#take(result);
      this.#asks = asks;
      this.#unread = result.unread;
      this.failed = '';
      this.now = Date.now();
      if (from === undefined) {
        this.#from = timeOf(result.snapshot);
        this.#seen = { activity: this.#last('activity'), backstage: this.#last('backstage') };
        this.ready = true;
        // Someone who came here by a friend's link hears whose it is, though that was told a moment before this page was there.
        const work = takeSent(), sent = work && this.#entries.find(({ kind, readAt, media }) => kind === 'recommendation' && !readAt && media?.id === work);
        if (sent) this.#announce(noteOf(sent).same ?? sent.id);
      } else {
        const fresh = new Set(came);
        const ids = this.#entries.filter(({ id, createdAt }) => fresh.has(id) && timeOf(createdAt) > from).map((entry) => noteOf(entry).same ?? entry.id);
        for (const id of [...new Set([...ids, ...asks.filter(({ id }) => fresh.has(id)).map(({ id }) => `ask ${id}`)])].reverse()) this.#announce(id);
      }
      if (!this.moments.length) await this.#before('activity');
    } catch (cause) {
      if (!signal.aborted) this.failed = message(cause);
    } finally {
      this.busy = false;
      if (this.#again && !signal.aborted) { this.#again = false; void this.refresh(); }
    }
  }
  /** Goes further back, for whoever reached the top of what is there, which they have seen by then. Says whether there was anything. */
  async more(side: Side = 'activity') {
    if (this.busy || !this.#next) return false;
    this.busy = true;
    void this.#mark(this.#groups.filter(({ told }) => told.side === side && !told.out).flatMap(({ unread }) => unread));
    try { return await this.#before(side); }
    catch (cause) { if (!this.#going.signal.aborted) this.failed = message(cause); return false; }
    finally {
      this.busy = false;
      if (this.#again && !this.#going.signal.aborted) { this.#again = false; void this.refresh(); }
    }
  }
  /** Seen up to then, so it is read, here and in the classic interface. What is older and still unread stays that way until someone gets to it. */
  read(upTo = Date.now(), side: Side = 'activity') {
    // Nobody is looking.
    if (document.hidden) return;
    const was = this.#seen[side];
    if (upTo > was) this.#seen = { ...this.#seen, [side]: upTo };
    if (!this.ready) return;
    void this.#mark(this.#groups.filter(({ at, told }) => told.side === side && !told.out && at <= upTo && (at > was || told.waits)).flatMap(({ unread }) => unread));
  }

  /** Something only this page knows, like what you just did. It is said, and not kept. */
  say(note: NoteContent) {
    this.now = Date.now();
    if (this.answered === note.id) this.answered = undefined;
    this.#local = [note, ...this.#local.filter(({ id }) => id !== note.id)];
    this.#saying = [note.id, ...this.#saying.filter((id) => id !== note.id)];
  }
  /** Another thing to say in its place, if it is still being said. */
  change(note: NoteContent) { this.#local = this.#local.map((one) => (one.id === note.id ? note : one)); }
  /** For the pill: an answer there is said there, on top, as one of the newest three. */
  here = (note: NoteContent): NoteContent => ({ ...note, actions: note.actions?.map((action) => ({ ...action, run: () => { this.answered = note.id; this.#saying = this.#saying.filter((id) => id !== note.id).toSpliced(2, 0, note.id); action.run(); } })) });
  /** Joined from somewhere else, so the invite is answered. */
  joined(party: string) {
    const group = this.#groups.find(({ told }) => told.party === party), then = group?.told.answers?.[0]?.then;
    if (group && then && !this.#done[group.id]) this.#settle(group, then);
  }
  leave = ({ id }: Pick<NoteContent, 'id'>) => { this.#saying = this.#saying.filter((one) => one !== id); this.#local = this.#local.filter((note) => note.id !== id); };
  stop() { this.#going.abort(); clearInterval(this.#clock); this.#end(); }

  #page(next?: NotificationResult['next']) { return api<NotificationResult>(`notifications${next ? `?${new URLSearchParams(next)}` : ''}`, undefined, 'GET', { signal: this.#going.signal }); }
  /** The newest page goes over what is known. What the server no longer has in that stretch is gone, and older pages stay. */
  #take({ items, hasMore, next }: NotificationResult) {
    const known = new Set(this.#entries.map(({ id }) => id)), end = items.at(-1), ids = new Set(items.map(({ id }) => id));
    const meets = !this.#entries.length || !hasMore || items.some(({ id }) => known.has(id));
    const rest = hasMore && meets && end ? this.#entries.filter(({ id, createdAt }) => !ids.has(id) && createdAt <= end.createdAt) : [];
    if (!rest.length) this.#next = hasMore ? next : null;
    // An answer that failed is still there, one that worked is not brought back by what is new.
    const came = new Set(items.filter(({ id }) => !known.has(id)).map((entry) => noteOf(entry).same ?? entry.id));
    if (known.size) this.#done = Object.fromEntries(Object.entries(this.#done).filter(([id]) => !came.has(id)));
    // Read here while this page was on its way.
    const read = new Map(this.#entries.map(({ id, readAt }) => [id, readAt]));
    this.#entries = [...items.map((entry) => ({ ...entry, readAt: entry.readAt ?? read.get(entry.id) ?? null })), ...rest];
  }
  /** Pages from before, until there is one with something to show. */
  async #before(side: Side) {
    const many = () => (side === 'activity' ? this.own : this.backstage).length, had = many();
    for (let page = 0; page < PAGES && this.#next && many() === had; page++) {
      const { items, hasMore, next } = await this.#page(this.#next);
      if (this.#going.signal.aborted) return false;
      const known = new Set(this.#entries.map(({ id }) => id));
      this.#entries = [...this.#entries, ...items.filter(({ id }) => !known.has(id))];
      this.#next = hasMore ? next : null;
    }
    return many() > had;
  }
  /** When someone last read any of it. Never: from just before the first there is. */
  #last(side: Side) {
    const read = this.#entries.filter((entry) => entry.readAt && noteOf(entry).side === side).map(({ readAt }) => timeOf(readAt!));
    if (read.length) return Math.max(...read);
    const all = this.#groups.filter(({ told }) => told.side === side && !told.out).map(({ at }) => at);
    return all.length ? Math.min(...all) - 1 : Date.now();
  }
  #since(moments: Moment[], side: Side) { return moments.filter(({ at, note }) => at > this.#seen[side] && !this.#done[note.id]).length; }
  async #mark(all: string[]) {
    const ids = all.filter((id) => !this.#reading.has(id));
    for (const id of ids) this.#reading.add(id);
    try {
      for (let at = 0; at < ids.length; at += MOST) {
        const { ids: read } = await api<{ ids: string[] }>('notifications/seen', { ids: ids.slice(at, at + MOST) }, 'POST', { signal: this.#going.signal });
        const done = new Set(read), now = new Date().toISOString();
        this.#unread -= this.#entries.filter(({ id, readAt }) => !readAt && done.has(id)).length;
        this.#entries = this.#entries.map((entry) => (done.has(entry.id) && !entry.readAt ? { ...entry, readAt: now } : entry));
      }
    } catch { /* Still unread, so the next look tries again. */ } finally { for (const id of ids) this.#reading.delete(id); }
  }

  #announce(id: string) {
    const one = this.#shown.find((shown) => shown.id === id);
    if (!one || (one.told.side === 'backstage' && !this.ways.runs())) return;
    if (this.answered === id) this.answered = undefined;
    this.#saying = [id, ...this.#saying.filter((other) => other !== id)];
  }
  #moment(group: Group): Moment {
    const { id, at, told: { words, waits, answers, open } } = group;
    return { at, waits, note: { ...words, id, stays: waits ? undefined : lasts.read, open: open ? () => this.ways.go(open) : undefined, actions: answers?.map((answer) => this.#action(group, answer)) } };
  }
  #action(group: Group, answer: Answer) { return { text: answer.text, icon: answer.icon, tone: answer.tone, run: () => void this.#answer(group, answer) }; }
  async #answer(group: Group, answer: Answer) {
    const { does, then } = answer, { go, onjoin, onplay, onstart } = this.ways;
    if ('go' in does) { this.leave(group); go(does.go); return; }
    if ('join' in does && !onjoin) { this.leave(group); if (group.told.open) go(group.told.open); return; }
    if (this.#answering.has(group.id)) return;
    this.#answering.add(group.id);
    try {
      const went = 'send' in does ? await api(does.send, does.body) : 'join' in does ? await onjoin!(does.join) : 'play' in does ? await onplay?.(does.play) : await onstart?.(does.start);
      if (went === false || this.#going.signal.aborted) return;
      this.#settle(group, then ?? group.told.words);
      if (answer.leads) go(answer.leads);
      // What it changed on the page comes along after, so nobody waits for that.
      if ('send' in does) void refreshAfterChange(does.send).catch(() => {});
    } catch (cause) {
      if (this.#going.signal.aborted) return;
      const gone = cause instanceof ApiError && [403, 404, 409].includes(cause.status);
      this.#put(group, { icon: 'warning', tone: 'danger', title: 'Your answer didn’t save', line: message(cause) }, !gone, gone ? undefined : [{ ...this.#action(group, answer), text: 'Try again', icon: undefined, tone: undefined }]);
    } finally { this.#answering.delete(group.id); }
  }
  #settle(group: Group, then: Words) { this.#put(group, then); void this.#mark(group.unread); }
  #put({ id, at, told }: Group, words: Words, waits = false, actions?: NoteContent['actions']) {
    const open = told.open;
    this.#done = { ...this.#done, [id]: { id, at, told, waits: waits || undefined, note: { ...words, id, actions, stays: waits ? undefined : lasts.undo, open: open ? () => this.ways.go(open) : undefined } } };
  }
}
