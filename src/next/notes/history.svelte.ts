// Everything Coast told you, as its server has it, and what it told whoever runs it, which is kept apart. The pill and Activity read the same list, so an answer in one is an answer in both.
import { untrack } from 'svelte';
import { lasts, waits, type Moment, type NoteContent } from 'coastal';
import { api, ApiError, message, refreshAfterChange } from '#lib/ui/client.js';
import type { NotificationEntry, NotificationResult } from '#lib/notifications/model.js';
import type { FriendEntry } from '#lib/social/model.js';
import type { Busy } from '#lib/social/status.js';
import { Sent, wordsFor, type From } from './fewer';
import { gather, headOf, meanwhile, type One, type Span } from './gather';
import { takeSent } from '../share/sent';
import { askOf, kinOf, noteOf, together, type Answer, type Side, type Told, type Words } from './kinds';

export type { Side } from './kinds';
/** What the history cannot know or do by itself. */
export type Ways = {
  /** Whether this person runs the server, so they hear of that too. */
  runs: () => boolean;
  /** How much is unread and how many want to be friends, as the page knows it. When that changes there is something new to ask for. */
  news: () => { unread: number; asks: number };
  /** Goes to an address of Coast's, as the server names it. */
  go: (href: string) => void;
  /** Open a conversation from Activity or the pill. */
  ontalk?: (topic: NonNullable<Told['talk']>) => void;
  /** Joins a party. The note says you are in once this is done, and stays as it is for `false`. Without it the page of the party opens. */
  onjoin?: (party: string) => unknown;
  /** Plays a title. Without it that is not offered. */
  onplay?: (work: string) => unknown;
  /** Starts a plan. Without it that is not offered. */
  onstart?: (plan: string) => unknown;
  /** Joins what an Open friend watches. Without it that is not offered. */
  onalong?: (friend: string) => unknown;
  /** Why nothing is said right now, except for what is about right now. */
  holds?: () => Meanwhile | undefined;
  /** When they were last Busy, also while they still are. */
  quiet?: () => Busy | null | undefined;
  /** The pill is away for the open sidebar, so what someone just did there is said by Caption. */
  away?: () => boolean;
  /** Opens Activity, or the one of Backstage. */
  show?: (side: Side) => void;
  /** Says less of something from now on, or as much as before. */
  fewer?: (from: From, less: boolean) => unknown;
  /** Whose it is, for what this browser remembers. */
  me?: () => string;
};
type Meanwhile = 'film' | 'busy';
type Group = { id: string; at: number; told: Told; unread: string[]; fresh: boolean; /** It stands in a row with others, so it is none by itself. */ part?: boolean };
/** A part of it that someone looks for. */
type Sought = { side: Side; query: Record<string, string>; asks: boolean; entries?: NotificationEntry[]; next: NotificationResult['next']; failed?: boolean; going: AbortController };
/** Answered here. It says so for as long as this page is open, also once the server let go of it. */
type Answered = Pick<Group, 'id' | 'at' | 'told' | 'part'> & { note: NoteContent; waits?: boolean };

// by hand: as often as Coast looks at everything else, how many the server takes at once, and how many pages to go through for something to show, and how many rows fill a side
const DAY = 86_400_000, AGAIN = 60_000, MOST = 60, PAGES = 3, FILLS = 12;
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
  /** The ones of those that are about the server. */
  #served = new Set<string>();
  /** The ones of those that Caption says, to the end, also when the pill is back by then. */
  #aloud = $state.raw<ReadonlySet<string>>(new Set());
  /** Being said right now, the newest first. */
  #saying = $state.raw<string[]>([]);
  #seen = $state.raw({ activity: Date.now(), backstage: Date.now() });
  /** Answered in the pill while it was only its activity, so what comes of it is said there too. */
  answered = $state<string>();
  /** What came while nothing was to be said, the oldest first. */
  #held: string[] = [];
  /** Notices for whoever comes by that are held back too, so the server hears later that they were said. */
  #unsaid: string[] = [];
  #holding?: Meanwhile;
  #letting?: ReturnType<typeof setTimeout>;
  /** What of that is one row now. */
  #spans = $state.raw<Span[]>([]);
  /** Rows that were opened, by what is in them. */
  #open = $state.raw<ReadonlySet<string>>(new Set());
  /** Said once, so not again. */
  #onced = new Set<string>();
  #sent: Sent;

  readonly #groups = $derived.by((): Group[] => this.#grouped(this.#entries, this.#asks));
  #grouped(entries: readonly NotificationEntry[], asks: readonly FriendEntry[]): Group[] {
    const can = { runs: this.ways.runs(), plays: !!this.ways.onplay, starts: !!this.ways.onstart, joins: !!this.ways.onalong };
    const all = new Map<string, { at: number; told: Told[]; unread: string[]; times: number[] }>();
    for (const entry of entries) {
      const told = noteOf(entry, can), id = told.same ?? entry.id, one = all.get(id) ?? { at: timeOf(entry.createdAt), told: [], unread: [], times: [] };
      one.told.push(told); one.times.push(timeOf(entry.createdAt));
      if (!entry.readAt) one.unread.push(entry.id);
      all.set(id, one);
    }
    for (const ask of asks) all.set(`ask ${ask.id}`, { at: timeOf(String((ask as { createdAt?: string }).createdAt ?? 0)) || this.#opened, told: [askOf(ask)], unread: [], times: [] });
    return [...all].map(([id, { at, told, unread, times }]) => ({ id, at, told: together(told, times, this.now), unread, fresh: at > this.#seen[told[0]!.side] }));
  }
  #one = (group: Group): One => ({ id: group.id, told: group.told, moment: this.#moment(group), parts: this.#parts(group) });
  #answered = ({ id, told, at, note, waits }: Answered): One => ({ id, told, answered: true, moment: { at, waits, note } });
  readonly #shown = $derived.by((): One[] => {
    const done = Object.values(this.#done).filter(({ part }) => !part);
    return [
      ...this.#groups.filter(({ id, told }) => !told.out && !this.#done[id]).map(this.#one),
      ...done.map(this.#answered),
    ].sort((a, b) => b.moment.at - a.moment.at);
  });
  readonly moments = $derived<Moment[]>(this.#shown.map(({ moment }) => moment));
  /** What is about you and your friends, and what is about the server. */
  readonly own = $derived<Moment[]>(this.#rows('activity'));
  readonly backstage = $derived<Moment[]>(this.#rows('backstage'));
  /** What someone looks for in one of them, and what of it was found. It is a list of its own, so what is new, and what was read, stays as it is in the whole. */
  #sought = $state.raw<Sought>();
  /** What was found, once there is an answer. */
  readonly found = $derived.by((): Moment[] | undefined => {
    const { side, entries, asks } = this.#sought ?? {};
    if (!entries) return;
    const groups = this.#grouped(entries, asks ? this.#asks : []).filter(({ told }) => told.side === side && !told.out).sort((a, b) => b.at - a.at);
    return gather(groups.map((group) => { const done = this.#done[group.id]; return done && !done.part ? this.#answered(done) : this.#one(group); }), [], this.#open, this.#flip);
  });
  readonly missed = $derived.by(() => !!this.#sought?.failed);
  /** Each thing that is about you and your friends, by itself, for whoever puts it in words of their own. */
  readonly each = $derived<readonly One[]>(this.#shown.filter(({ told }) => told.side === 'activity'));
  /** The same as in Activity, for a list that is not it: several of a kind open there. `said` is what another row already says. */
  lately = (said: (one: One) => boolean): Moment[] => gather(this.each.filter((one) => !said(one)), this.#spans, new Set(), (ids) => this.#see(ids, 'activity'));
  /** What Backstage cannot fix by itself, for its row in the sidebar. */
  readonly needs = $derived<NoteContent | undefined>(this.#shown.find(({ told, moment }) => told.side === 'backstage' && moment.waits)?.moment.note);
  /** All of that, the newest first, each with where it is settled. */
  readonly waiting = $derived(this.#shown.filter(({ told, moment }) => told.side === 'backstage' && moment.waits).map(({ told, moment }) => ({ note: moment.note, where: told.answers?.flatMap(({ does }) => ('go' in does ? [does.go] : []))[0] ?? told.open })));
  /** Said right now. Pressed there it goes, and leads where it leads. */
  readonly notes = $derived.by((): NoteContent[] => this.#spoken.map(({ note }) => note));
  /** The same by whose it is: what is about the server comes out of its own pill, where there is one. */
  readonly said = $derived.by((): Record<Side, NoteContent[]> => { const of = (side: Side) => this.#spoken.filter((one) => one.side === side).map(({ note }) => note); return { activity: of('activity'), backstage: of('backstage') }; });
  /** The same, with all that each is about. Another one of a kind joins the note that is still up. */
  readonly #spoken = $derived.by((): { note: NoteContent; ids: string[]; side: Side }[] => {
    const taken = new Set<string>(), all = new Map(this.#shown.map((one) => [one.id, one]));
    const joins = (one?: One) => (one && !one.moment.waits && !one.told.caption && !this.#done[one.id] ? kinOf(one.told) : undefined);
    return this.#saying.flatMap((id) => {
      if (taken.has(id)) return [];
      const local = this.#local.find((note) => note.id === id), kept = all.get(id);
      if (local) return [{ ids: [id], side: this.#served.has(id) ? 'backstage' : 'activity', note: { ...local, open: local.open ?? (() => this.leave(local)) } }];
      if (!kept || (kept.told.side === 'backstage' && !this.ways.runs())) return [];
      const kin = joins(kept), of = kin ? this.#saying.flatMap((other) => { const one = all.get(other); return one && joins(one) === kin ? [one] : []; }) : [kept];
      if (of.length === 1) { const { note } = kept.moment, { holds, side } = kept.told; return [{ ids: [id], side, note: { ...note, open: () => { this.leave(note); if (holds && holds.length > 1) this.#see([id], side); else note.open?.(); } } }]; }
      const ids = of.map((one) => one.id), last = ids.at(-1)!;
      for (const one of ids) taken.add(one);
      return [{ ids, side: kept.told.side, note: { ...headOf(kept.told.kin!, of), id: last, stays: lasts.read, open: () => { this.leave({ id: last }); this.#see(ids, kept.told.side); } } }];
    });
  });
  /** What cannot wait, so Caption says it. */
  readonly urgent = $derived(new Set(this.#shown.filter(({ told }) => told.caption).map(({ id }) => id)));
  /** Whether Caption says this one: what cannot wait, until it is answered in the pill, and what someone just did while the pill is away. */
  loud = ({ id }: Pick<NoteContent, 'id'>) => this.#aloud.has(id) || (this.urgent.has(id) && this.answered !== id);
  /** A party that asks for you right now. */
  readonly invite = $derived.by((): NoteContent | undefined => this.#shown.find(({ told, moment }) => told.party && moment.waits)?.moment.note);
  /** How many came since you last saw each. What Backstage waits for stands on its row, so that is not in the number. */
  readonly news = $derived({ activity: this.#since('activity'), backstage: this.#since('backstage') });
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
    this.#sent = new Sent(() => this.ways.me?.() ?? '');
    const seen = (side: Side) => this.#seen[side], look = (at: number, side: Side) => this.read(at, side);
    this.looked = {
      get activity() { return seen('activity'); }, set activity(at) { look(at, 'activity'); },
      get backstage() { return seen('backstage'); }, set backstage(at) { look(at, 'backstage'); },
    };
    // by hand: nothing on the line says more than the minute, so this is soon enough
    this.#clock = setInterval(() => {
      this.now = Date.now();
      // A friend who is on your episode right now may have stopped, which nothing else tells.
      if ((this.failed || this.#entries.some(({ kind }) => kind === 'friend-near')) && !document.hidden && this.now - this.#tried > AGAIN) void this.refresh();
    }, 10_000);
    this.#end = $effect.root(() => {
      $effect(() => {
        const { unread, asks } = this.ways.news();
        untrack(() => { if (unread !== this.#unread || asks !== this.#asking) { this.#asking = asks; void this.refresh(); } });
      });
      $effect(() => { const why = this.ways.holds?.(); untrack(() => this.#hold(why)); });
    });
  }

  /** Asks for the newest again. What came since is said, once, and never what was there before. */
  async refresh() {
    if (this.busy) { this.#again = true; return; }
    const { signal } = this.#going;
    this.busy = true; this.#tried = Date.now();
    try {
      const [result, friends] = await Promise.all([this.#page(), this.#asking > 0 ? api<FriendEntry[]>('social/friends?state=pending&home=true', undefined, 'GET', { signal }) : []]);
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
        this.#while();
      } else {
        const fresh = new Set(came);
        const ids = this.#entries.filter(({ id, createdAt }) => fresh.has(id) && timeOf(createdAt) > from).filter((entry) => !entry.said && !noteOf(entry).once).map((entry) => noteOf(entry).same ?? entry.id);
        for (const id of [...new Set([...ids, ...asks.filter(({ id }) => fresh.has(id)).map(({ id }) => `ask ${id}`)])].reverse()) this.#announce(id);
      }
      this.#once();
      if (this.#sought) void this.#seek(true);
      if (!this.moments.length) await this.#before('activity');
    } catch (cause) {
      if (!signal.aborted) this.failed = message(cause);
    } finally {
      this.busy = false;
      if (this.#again && !signal.aborted) { this.#again = false; void this.refresh(); }
    }
  }
  /** Looks for a part of it, all the way back: `asks` is what the server is asked. Without that it is the whole again. `friends`: whoever asks to be one belongs to it. */
  seek(side: Side, asks?: Record<string, string>, friends = false) {
    this.#sought?.going.abort();
    this.#sought = asks && { side, query: asks, asks: friends, next: null, going: new AbortController() };
    if (asks) void this.#seek(true);
  }
  /** What was found from before that. */
  further = () => this.#seek();
  /** As many as fill a side, or as far as is looked in one go. */
  async #seek(first = false) {
    const sought = this.#sought;
    if (!sought || (!first && (this.#seeking === sought.going || !sought.next))) return;
    const { signal } = sought.going, now = () => (this.#sought?.going === sought.going ? this.#sought : undefined);
    this.#seeking = sought.going;
    try {
      const had = first ? 0 : (this.found?.length ?? 0);
      for (let page = 0, next = first ? null : sought.next; page < PAGES; page++) {
        const { items, hasMore, next: then } = await api<NotificationResult>(`notifications?${new URLSearchParams({ ...sought.query, ...next })}`, undefined, 'GET', { signal });
        const is = now();
        if (!is) return;
        // The newest goes over what was found before, as with the whole.
        const known = is.entries ?? [], ids = new Set(items.map(({ id }) => id)), end = items.at(-1)?.createdAt, starts = first && !page;
        const older = starts && hasMore && end ? known.filter(({ id, createdAt }) => !ids.has(id) && createdAt <= end) : [];
        next = hasMore ? then : null;
        this.#sought = { ...is, failed: false, entries: starts ? [...items, ...older] : [...known, ...items.filter(({ id }) => !known.some((one) => one.id === id))], next: older.length ? is.next : next };
        if (older.length || !next || (this.found?.length ?? 0) >= had + FILLS) return;
      }
    } catch { const is = now(); if (is && !signal.aborted) this.#sought = { ...is, failed: true }; }
    finally { if (this.#seeking === sought.going) this.#seeking = undefined; }
  }
  #seeking?: AbortController;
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
  say(note: NoteContent, side: Side = 'activity') {
    this.now = Date.now();
    if (side === 'backstage') this.#served.add(note.id); else this.#served.delete(note.id);
    if (this.answered === note.id) this.answered = undefined;
    const aloud = new Set(this.#aloud); if (this.ways.away?.()) aloud.add(note.id); else aloud.delete(note.id);
    this.#aloud = aloud;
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
  /** `sent`: someone sent it away themselves, before its time was over. Who does that often is asked whether they want fewer. */
  leave = ({ id }: Pick<NoteContent, 'id'>, sent = false) => {
    const ids = this.#spoken.find(({ note }) => note.id === id)?.ids ?? [id], one = sent && this.#shown.find((other) => other.id === ids[0]);
    this.#saying = this.#saying.filter((other) => !ids.includes(other) && other !== id); this.#local = this.#local.filter((note) => note.id !== id);
    if (one && one.told.from && !one.moment.waits && !this.#done[one.id]) this.#fewer(one.told.from, one.told.words.faces);
  };
  stop() { this.#going.abort(); this.#sought?.going.abort(); clearInterval(this.#clock); clearTimeout(this.#letting); this.#end(); }

  /** Asks whoever sends the same thing away for the third time in a day. */
  #fewer(from: From, faces: NoteContent['faces']) {
    const { fewer } = this.ways, id = 'fewer', many = fewer ? this.#sent.away(from) : 0;
    if (!many) return;
    const { ask, about } = wordsFor(from), mine = from.id ? faces?.filter(({ name }) => name === from.name) : undefined;
    const icon = mine?.length ? undefined : ('bell' as const);
    const failed = (cause: unknown) => this.say({ id, icon: 'warning', tone: 'danger', title: 'That didn’t save', line: message(cause), stays: lasts.read });
    const set = async (less: boolean) => {
      try { await fewer!(from, less); } catch (cause) { failed(cause); return; }
      this.say(less ? { id, faces: mine, icon, title: 'Only in Activity now', line: about, stays: lasts.undo, actions: [{ text: 'Undo', icon: 'undo', runs: true, run: () => void set(false) }] } : { id, faces: mine, icon, title: 'As before', line: about, stays: lasts.brief });
    };
    this.say({ id, faces: mine, icon, title: ask, line: `You sent ${many} away today`, open: () => this.leave({ id }), actions: [{ text: 'Fewer', tone: 'success', run: () => void set(true) }, { text: 'Leave it', icon: 'close', run: () => this.leave({ id }) }] });
  }

  /** Nothing is said for now. What was being said waits too, and comes after, with all that came meanwhile. */
  #hold(why?: Meanwhile) {
    clearTimeout(this.#letting);
    if (why) {
      if (!this.#holding) {
        const waits = this.#saying.filter((id) => !this.#passes(id));
        this.#held = [...waits.toReversed(), ...this.#held]; this.#saying = this.#saying.filter((id) => !waits.includes(id));
      }
      // Busy while a movie plays is Busy.
      this.#holding = this.#holding === 'busy' ? 'busy' : why;
    } else if (this.#holding) this.#letting = setTimeout(() => { const was = this.#holding!, held = this.#held; this.#holding = undefined; this.#held = []; this.#let(held, was); this.#hush(this.#unsaid); this.#unsaid = []; this.#once(); }, waits.settles);
  }
  #passes(id: string) {
    const one = this.#shown.find((shown) => shown.id === id);
    return this.#local.some((note) => note.id === id) || !!this.#done[id] || !!one?.told.passes;
  }
  /** One of them is said as it is. More are one note, and one row. */
  #let(ids: string[], why: Meanwhile) {
    const unread = new Set(this.#groups.filter(({ id, unread }) => unread.length || id.startsWith('ask ')).map(({ id }) => id)), all = new Set(ids);
    const came = this.#shown.filter(({ id }) => all.has(id) && unread.has(id) && !this.#done[id]), own = came.filter(({ told }) => told.side === 'activity');
    for (const one of came.toReversed()) if (own.length < 2 || one.told.side === 'backstage') this.#announce(one.id);
    if (own.length < 2) return;
    const title = why === 'film' ? 'While you watched' : 'While you were busy', id = `meanwhile ${own.at(-1)!.id}`, span = own.map((one) => one.id);
    this.#spans = [{ id, title, ids: new Set(span) }, ...this.#spans];
    this.say({ ...meanwhile(title, own), id, stays: lasts.read, open: () => { this.leave({ id }); this.#see(span, 'activity'); } });
  }
  /** Coast was opened again after they were Busy, or while they are: what came since is still to be said. */
  #while() {
    const quiet = this.ways.quiet?.();
    if (!quiet) return;
    const holds = this.ways.holds?.() === 'busy', since = timeOf(quiet.since), until = holds ? Infinity : quiet.until ? timeOf(quiet.until) : 0;
    if (!holds && this.now - until > DAY) return;
    const came = this.#entries.filter((entry) => !entry.readAt && !entry.said && timeOf(entry.createdAt) > since && timeOf(entry.createdAt) < until && !noteOf(entry).once);
    const ids = [...new Set(came.map((entry) => noteOf(entry).same ?? entry.id))].filter((id) => !this.#passes(id)).toReversed();
    if (holds) { this.#held = [...new Set([...ids, ...this.#held])]; return; }
    this.#let(ids, 'busy');
    this.#hush(came.map(({ id }) => id));
  }
  /** Said once, whenever someone comes by. */
  #once() {
    for (const entry of this.#entries.toReversed()) {
      const told = noteOf(entry);
      if (!told.once || entry.said || entry.readAt || this.#onced.has(entry.id) || (told.side === 'backstage' && !this.ways.runs())) continue;
      if (told.passing && this.#holding) continue;
      this.#onced.add(entry.id);
      if (told.passing) { const { id } = entry; this.say({ ...told.words, id, stays: lasts.read, open: () => { this.leave({ id }); this.ways.show?.(told.side); } }, told.side); void this.#mark([id]); }
      else {
        this.#announce(told.same ?? entry.id);
        // Held back it is not said yet, so whoever leaves before the end hears it next time.
        if (this.#holding && !told.passes) this.#unsaid = [...this.#unsaid, entry.id]; else this.#hush([entry.id]);
      }
    }
  }
  /** Tells the server these were said, so no other page says them again. */
  #hush(ids: string[]) { if (ids.length) void api('notifications/toast-hidden', { ids: ids.slice(0, MOST) }).catch(() => { /* Then it is said once more, somewhere else. */ }); }
  /** Opens Activity at a row, with what is in it. */
  #see(ids: string[], side: Side) { this.#flip(ids, true); this.ways.show?.(side); }
  #flip = (ids: string[], open: boolean) => { const all = new Set(this.#open); for (const id of ids) if (open) all.add(id); else all.delete(id); this.#open = all; };
  #rows(side: Side) { return gather(this.#shown.filter(({ told }) => told.side === side), this.#spans, this.#open, this.#flip); }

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
    const many = () => this.#shown.filter(({ told }) => told.side === side).length, had = many();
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
    const read = this.#entries.filter((entry) => entry.readAt && noteOf(entry).side === side && !noteOf(entry).passing).map(({ readAt }) => timeOf(readAt!));
    if (read.length) return Math.max(...read);
    const all = this.#groups.filter(({ told }) => told.side === side && !told.out).map(({ at }) => at);
    return all.length ? Math.min(...all) - 1 : Date.now();
  }
  #since(side: Side) { return this.#shown.filter(({ told, moment: { at, note } }) => told.side === side && at > this.#seen[side] && !this.#done[note.id] && !(side === 'backstage' && told.waits)).length; }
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
    // What Backstage can do without anyone only counts. What an automation says there was asked for.
    if (!one || (one.told.side === 'backstage' && (!this.ways.runs() || !(one.told.waits || one.told.kin === 'automation')))) return;
    if (this.#holding && !one.told.passes) { this.#held = [...this.#held.filter((other) => other !== id), id]; return; }
    if (this.answered === id) this.answered = undefined;
    this.#saying = [id, ...this.#saying.filter((other) => other !== id)];
  }
  #moment(group: Group): Moment {
    const { id, at, told: { words, waits, answers, open, talk } } = group;
    const press = talk && this.ways.ontalk ? () => this.ways.ontalk?.(talk) : open ? () => this.ways.go(open) : undefined;
    return { at, waits, note: { ...words, id, stays: waits ? undefined : lasts.read, open: press, actions: answers?.map((answer) => this.#action(group, answer)) } };
  }
  /** What is in one notice about several, each with its own answers. */
  #parts({ id, at, told: { holds, side } }: Group): Moment[] | undefined {
    if (!holds || holds.length < 2) return;
    return holds.map(({ id: part, words, open, answers }) => {
      const group: Group = { id: `${id} ${part}`, at, told: { side, words, open, answers }, unread: [], fresh: false, part: true }, done = this.#done[group.id];
      return done ? { at, note: done.note } : this.#moment(group);
    });
  }
  #action(group: Group, answer: Answer) { return { text: answer.text, icon: answer.icon, tone: answer.tone, run: () => void this.#answer(group, answer) }; }
  async #answer(group: Group, answer: Answer) {
    const { does, then } = answer, { go, onjoin, onplay, onstart, onalong } = this.ways;
    if ('go' in does) { this.leave(group); go(does.go); return; }
    if ('join' in does && !onjoin) { this.leave(group); if (group.told.open) go(group.told.open); return; }
    if (this.#answering.has(group.id)) return;
    this.#answering.add(group.id);
    try {
      const went = 'send' in does ? await api(does.send, does.body) : 'join' in does ? await onjoin!(does.join) : 'play' in does ? await onplay?.(does.play) : 'along' in does ? await onalong?.(does.along) : await onstart?.(does.start);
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
  #put({ id, at, told, part }: Group, words: Words, waits = false, actions?: NoteContent['actions']) {
    const open = told.open;
    this.#done = { ...this.#done, [id]: { id, at, told, part, waits: waits || undefined, note: { ...words, id, actions, stays: waits ? undefined : lasts.undo, open: open ? () => this.ways.go(open) : undefined } } };
  }
}
