// What Coast tells someone, for one idea at a time. It stands in for the history of the hub, so the pill, Activity and Backstage are the real ones. All made up.
import { lasts, type Moment, type NoteContent } from '../../coastal';
import { from } from '../for-you/media';
import type { Hub } from '../hub/sidebar.svelte';
import { face } from '../hub-rows/going.svelte';
import { ideas } from './ideas';

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const title = (id: string) => from(0).find((one) => one.id === id)!;
const art = (id: string) => title(id).wide;
/** A title in front of a note, as round as a face. */
const cover = (id: string) => ({ name: title(id).name, art: title(id).wide });
const and = (all: string[]) => (all.length > 3 ? `${all[0]}, ${all[1]} and ${all.length - 2} others` : all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]!);

/** Neighbours that are one row until someone opens it. */
type Several = { head: NoteContent; of: Moment[]; /** Opened, it only names them. */ named?: string };
type Entry = Moment | Several;
const last = (all: Moment[]) => Math.max(...all.map(({ at }) => at)), first = (all: Moment[]) => Math.min(...all.map(({ at }) => at));
/** What the note at the end is about. */
type Told = { id: string; words: Omit<NoteContent, 'id'> };

export type How = 'say' | 'keep' | 'off';
export const kinds = [
  { title: 'Friends', kinds: [{ id: 'reactions', label: 'Reactions', icon: 'heart' }, { id: 'tips', label: 'Recommendations', icon: 'sparkle' }, { id: 'friends', label: 'New friends', icon: 'friends' }, { id: 'plans', label: 'Plans', icon: 'calendar' }] },
  { title: 'Library', kinds: [{ id: 'requests', label: 'Your requests', icon: 'ticket' }, { id: 'new', label: 'New on your list', icon: 'bookmark' }, { id: 'episodes', label: 'New episodes', icon: 'tv' }] },
  { title: 'Coast', kinds: [{ id: 'sync', label: 'Trakt', icon: 'refresh' }, { id: 'notices', label: 'From whoever runs it', icon: 'shield' }] },
] as const;
const all = kinds.flatMap((group) => group.kinds.map(({ id }) => id));
/** The ready sets. */
export const sets: Record<string, (id: string) => How> = {
  everything: () => 'say',
  calm: (id) => (['plans', 'requests', 'friends'].includes(id) ? 'say' : 'keep'),
  nothing: () => 'keep',
};

export class Calm {
  idea = $state(0);
  now = $state(Date.now());
  /** A movie has the whole screen. */
  film = $state(false);
  /** When Busy ends. */
  until = $state<string>();
  how = $state<Record<string, How>>(Object.fromEntries(all.map((id) => [id, sets.calm!(id)])));
  answered = $state<string>();
  /** What in Backstage can't wait, for its row in the sidebar. */
  urgent = $state.raw<NoteContent>();
  #yours = $state.raw<Entry[]>([]);
  #servers = $state.raw<Entry[]>([]);
  #open = $state.raw<string[]>([]);
  #said = $state.raw<NoteContent[]>([]);
  #waits: ReturnType<typeof setTimeout>[] = [];
  #clock = setInterval(() => { this.now = Date.now(); }, 10_000);

  readonly own = $derived<Moment[]>(this.#lay(this.#yours));
  readonly backstage = $derived<Moment[]>(this.#lay(this.#servers));
  readonly moments = $derived([...this.own, ...this.backstage]);
  readonly notes = $derived(this.#said);
  constructor(private hub: () => Hub) {}

  leave = ({ id }: Pick<NoteContent, 'id'>) => { this.#said = this.#said.filter((one) => one.id !== id); };
  here = (note: NoteContent) => note;
  joined() {}
  stop() { clearInterval(this.#clock); this.#clear(); }
  #clear() { for (const wait of this.#waits) clearTimeout(wait); this.#waits = []; }

  #lay(entries: Entry[]): Moment[] {
    return entries.flatMap((entry): Moment[] => {
      if (!('of' in entry)) return [entry];
      const { head, of, named } = entry, open = this.#open.includes(head.id);
      const flip = () => { this.#open = open ? this.#open.filter((id) => id !== head.id) : [...this.#open, head.id]; };
      // Open, it stands before the first of them, so the order by time stays.
      if (open) return [{ note: { id: head.id, icon: 'layers', title: named ?? head.title, sign: 'down', open: flip }, at: first(of) - 1 }, ...of];
      return [{ note: { news: head.big ? undefined : of.length, ...head, open: flip }, at: last(of) }];
    });
  }
  #after(seconds: number, run: () => void) { this.#waits.push(setTimeout(run, seconds * 1000)); }
  /** Into the pill, or in place of the one with the same id. */
  #say({ id, words }: Told, more: Partial<NoteContent> = {}) {
    const note: NoteContent = { id, stays: lasts.read, open: () => this.#show(id), ...words, ...more };
    const there = this.#said.some((one) => one.id === id);
    this.#said = there ? this.#said.map((one) => (one.id === id ? note : one)) : [note, ...this.#said];
  }
  /** Pressed in the pill: Activity, with it at the end. */
  #show(id: string) { this.leave({ id }); const hub = this.hub(); hub.open = true; hub.beside = undefined; hub.place = 'activity'; }
  #add(entry: Entry) { this.now = Date.now(); this.#yours = [...this.#yours, entry]; }

  /** Starts an idea from the beginning. */
  start = (idea = this.idea) => {
    const hub = this.hub();
    this.#clear();
    this.idea = idea; this.film = false; this.until = undefined; this.now = Date.now();
    this.#said = []; this.#open = []; this.#servers = []; this.#yours = this.#before();
    this.answered = undefined; this.urgent = undefined;
    hub.me = 'morgan'; hub.status = 'online'; hub.beside = undefined;
    hub.looked = { activity: this.now, backstage: this.now };
    if (idea) (this.#ideas[idea] ?? (() => {}))();
  };
  #inActivity(looked = this.now) { const hub = this.hub(); hub.looked = { ...hub.looked, activity: looked }; hub.open = true; hub.place = 'activity'; }
  #closed() { this.hub().open = false; }

  /** What was there already. */
  #before(): Entry[] {
    const { now } = this;
    return [
      { at: now - 3 * day, note: { id: 'recap', art: art('hollow-tide'), title: 'Your week is ready', line: '14 hours, 9 titles' } },
      { at: now - 1.2 * day, note: { id: 'ana', faces: [face('Ana')], art: art('paper-astronomers'), title: 'Ana said yes', line: '88% match' } },
      { at: now - day, note: { id: 'motel', art: art('parallax-motel'), title: 'Parallax Motel is here', line: 'You kept it for later' } },
    ];
  }
  #liked = (who: string, id: string, ago: number): Moment => ({ at: this.now - ago, note: { id: `${who}-${id}`, faces: [face(who)], art: art(id), title: `${who} loved your rating`, line: title(id).name } });
  #tip = (who: string, id: string, ago: number): Moment => ({ at: this.now - ago, note: { id: `${who}-tip-${id}`, faces: [face(who)], art: art(id), title: `${who} thinks you’d like this`, line: title(id).name } });
  #ready = (id: string, ago: number): Moment => ({ at: this.now - ago, note: { id: `ready-${id}`, art: art(id), title: `${title(id).name} is ready`, line: 'You asked for it' } });
  /** An ordinary stretch of a day, with neighbours in it. */
  #stretch() {
    const loved = [this.#liked('Mira', 'saltglass', 52 * minute), this.#liked('Theo', 'saltglass', 47 * minute), this.#liked('Wren', 'saltglass', 41 * minute), this.#liked('Bea', 'saltglass', 38 * minute)];
    const came = [this.#ready('winterkeep', 21 * minute), this.#ready('emberline', 19 * minute), this.#ready('low-sun', 12 * minute)];
    const plan: Moment = { at: this.now - 30 * minute, note: { id: 'plan', faces: [face('Devi')], art: art('night-ferry'), title: 'Devi is in for Friday', line: 'Night Ferry, 20:00' } };
    return { loved, came, plan };
  }
  #lovedHead = (of: Moment[], id = 'loved'): NoteContent => { const names = of.map(({ note }) => note.faces![0]!.name); return { id, faces: names.map(face), art: art('saltglass'), title: names.length > 2 ? `${names.length} loved your rating` : `${and(names)} loved your rating`, line: 'Saltglass' }; };
  #cameHead = (ids: string[], id = 'came'): NoteContent => ({ id, faces: ids.map(cover), title: `${ids.length} titles are ready`, line: and(ids.map((one) => title(one).name)) });

  #ideas: Record<number, () => void> = {
    1: () => {
      this.#closed();
      const sent = ['understory', 'kestrel-station', 'low-sun', 'glasshouse-nine'];
      sent.forEach((id, i) => this.#after(0.6 + i * 1.8, () => {
        this.#say({ id: 'tips', words: { faces: [face('Theo')], art: art(id), title: i ? `Theo sent you ${i + 1} titles` : 'Theo thinks you’d like this', line: title(id).name, news: i ? i + 1 : undefined } });
        const of = sent.slice(0, i + 1).map((one, at) => this.#tip('Theo', one, (sent.length - at) * 1000));
        this.#yours = [...this.#before(), of.length > 1 ? { head: { id: 'tips', faces: [face('Theo')], art: art(id), title: `Theo sent you ${of.length} titles`, line: title(id).name }, of } : of[0]!];
      }));
    },
    2: () => {
      this.#closed();
      const who = ['Mira', 'Theo', 'Wren', 'Bea'], came = ['winterkeep', 'emberline', 'low-sun'];
      who.forEach((_, i) => this.#after(0.6 + i * 1.6, () => {
        const of = who.slice(0, i + 1).map((name, at) => this.#liked(name, 'saltglass', (10 - at) * 1000)), head = this.#lovedHead(of);
        this.#say({ id: 'loved', words: head });
        this.#yours = [...this.#before(), of.length > 1 ? { head, of } : of[0]!];
      }));
      came.forEach((_, i) => this.#after(8 + i * 1.6, () => {
        const ids = came.slice(0, i + 1), one = this.#ready(ids[0]!, 0), head = i ? this.#cameHead(ids) : { ...one.note, id: 'came', faces: [cover(ids[0]!)] };
        this.#say({ id: 'came', words: head });
        const of = ids.map((id, at) => this.#ready(id, (3 - at) * 1000));
        const kept = this.#yours.filter((entry) => ('of' in entry ? entry.head.id : entry.note.id) !== 'came' && !('note' in entry && entry.note.id.startsWith('ready-')));
        this.#yours = [...kept, of.length > 1 ? { head, of } : of[0]!];
      }));
    },
    3: () => {
      this.#closed();
      ['Mira', 'Theo', 'Wren', 'Bea', 'Ana'].forEach((name, i) => this.#after(0.6 + (i ? 3.4 + i * 0.9 : 0), () => {
        const one = this.#liked(name, 'saltglass', 0);
        // Said once, and shortly. The rest only counts.
        if (!i) this.#say({ id: one.note.id, words: one.note }, { stays: lasts.brief });
        this.#add(one);
      }));
    },
    4: () => {
      const { loved, came, plan } = this.#stretch();
      this.#yours = [...this.#before(), { head: this.#lovedHead(loved), of: loved, named: '4 loved your rating' }, plan, { head: this.#cameHead(['winterkeep', 'emberline', 'low-sun']), of: came }];
      this.#inActivity(this.now - hour);
    },
    5: () => {
      const { loved, came, plan } = this.#stretch();
      this.#yours = [...this.#before(), { head: { ...this.#lovedHead(loved), big: true }, of: loved, named: '4 loved your rating' }, plan, { head: { ...this.#cameHead(['winterkeep', 'emberline', 'low-sun']), big: true, art: art('low-sun') }, of: came }];
      this.#inActivity(this.now - hour);
    },
    6: () => {
      const { loved, came, plan } = this.#stretch(), names = loved.map(({ note }) => note.faces![0]!.name);
      this.#yours = [...this.#before().map((entry) => ({ ...(entry as Moment), quiet: true })), { at: last(loved), quiet: true, note: { id: 'loved', title: `${and(names)} loved your rating`, line: 'Saltglass' } }, plan,
        { at: this.now - 26 * minute, quiet: true, note: { id: 'trakt', title: 'Everything from Trakt is in' } }, came[2]!, { at: this.now - 5 * minute, quiet: true, note: { id: 'list', title: 'Theo saved Understory from your list' } }];
      this.#inActivity(this.now - hour);
    },
    7: () => {
      const { loved, came, plan } = this.#stretch(), back = (all: Moment[], days: number) => all.map((one): Moment => ({ ...one, at: one.at - days * day, note: { ...one.note, id: `${one.note.id}-${days}` } }));
      const yesterday = back([...loved, plan], 1), before = back([...came, this.#tip('Theo', 'understory', 3 * hour)], 2);
      this.#yours = [
        { head: { id: 'day-2', faces: [cover('winterkeep'), cover('emberline'), face('Theo')], title: '4 things', line: 'Winterkeep, Emberline, Low Sun and Theo' }, of: before },
        { head: { id: 'day-1', faces: ['Mira', 'Theo', 'Devi'].map(face), title: '5 things', line: 'Mira, Theo, Wren, Bea and Devi' }, of: yesterday },
        this.#tip('Mira', 'glasshouse-nine', 18 * minute), came[2]!,
      ];
      this.#inActivity();
    },
    8: () => {
      const { loved, plan } = this.#stretch();
      const steps: { words: Omit<NoteContent, 'id'>; at: number }[] = [
        { at: this.now - 50 * minute, words: { art: art('winterkeep'), title: 'Winterkeep is approved', line: 'Asked on Monday' } },
        { at: 0, words: { art: art('winterkeep'), title: 'Winterkeep is coming', line: 'Approved today', done: 0.35 } },
        { at: 0, words: { art: art('winterkeep'), title: 'Winterkeep is coming', line: 'Nearly there', done: 0.85 } },
        { at: 0, words: { art: art('winterkeep'), title: 'Winterkeep is ready', line: 'Asked on Monday, here today', actions: [{ text: 'Play', icon: 'play', tone: 'success', run: () => {} }] } },
      ];
      steps.forEach(({ words, at }, i) => this.#after(i * 2.4, () => { this.now = Date.now(); this.#yours = [...this.#before(), loved[3]!, plan, { at: at || this.now, note: { id: 'request', ...words } }]; }));
      this.#yours = [...this.#before(), loved[3]!, plan, { at: steps[0]!.at, note: { id: 'request', ...steps[0]!.words } }];
      this.#inActivity();
    },
    9: () => { this.#closed(); this.film = true; this.#after(6, () => this.ends()); },
    10: () => { /* The page beside it asks for how long. */ },
    11: () => {
      const hub = this.hub(); hub.open = true; hub.place = undefined;
      ['scan', 'games', 'subtitles'].forEach((id, i) => this.#after(1.2 + i * 1.4, () => { this.now = Date.now(); this.#servers = [...this.#servers, { at: this.now, note: this.#trouble(id) }]; }));
    },
    12: () => {
      const hub = this.hub(), { now } = this;
      this.#servers = [
        { at: now - day, quiet: true, note: { id: 'night', title: 'A backup was made' } },
        { at: now - 3 * hour, quiet: true, note: { id: 'again', title: 'A library scan failed twice, then worked' } },
        { at: now - 2 * hour, quiet: true, note: { id: 'back', title: 'Jellyfin was away for 4 minutes' } },
        { at: now - 40 * minute, quiet: true, note: { id: 'late', title: 'Subtitles for Low Sun came late' } },
      ];
      hub.open = true; hub.place = 'backstage'; hub.at = ['activity'];
      this.#after(1.6, () => { this.now = Date.now(); this.#servers = [...this.#servers, { at: this.now, waits: true, note: { ...this.#trouble('key') } }]; });
    },
    13: () => {
      this.#closed();
      const { now } = this, row = (id: string, ago: number): Moment => ({ at: now - ago, note: this.#trouble(id) });
      const of = [row('scan', 7 * hour), row('match', 3 * hour)];
      const head: NoteContent = { id: 'morning', icon: 'server', title: 'Backstage, last night', line: '41 jobs ran, 2 need you', news: 2 };
      const backstage = (open?: string) => { this.#said = []; if (open) this.#open = [open]; const hub = this.hub(); hub.open = true; hub.place = 'backstage'; hub.at = ['activity']; };
      const came = (moment: Omit<Moment, 'at'>) => { this.now = Date.now(); this.#servers = [...this.#servers, { at: this.now, ...moment }]; };
      this.#servers = [{ head: { ...head, news: undefined }, of }];
      // Once a day, what happened meanwhile.
      this.#after(0.8, () => this.#say({ id: 'morning', words: head }, { open: () => backstage('morning') }));
      this.#after(5.6, () => this.leave(head));
      // Nobody else can fix this one, so it is said right away, and stands on the row until it is done.
      this.#after(6.8, () => {
        const key = this.#trouble('key'), done = () => { this.leave(key); this.urgent = undefined; this.#servers = this.#servers.map((entry) => ('note' in entry && entry.note.id === 'key' ? { at: this.hub().looked.backstage, note: { ...key, title: 'Comic Vine has a new key', line: 'New comics are coming in', actions: undefined } } : entry)); };
        const note = { ...key, actions: [{ text: 'Add key', run: done }] };
        came({ waits: true, note });
        this.urgent = note;
        this.#say({ id: 'key', words: note }, { stays: undefined, open: () => backstage() });
      });
      this.#after(11.5, () => { this.leave({ id: 'key' }); const hub = this.hub(); hub.open = true; hub.place = undefined; });
      // In the background: nothing is said, only the number on the row goes up.
      this.#after(13.5, () => came({ note: { id: 'covers', icon: 'image', title: '12 covers came late', line: 'IGDB was slow' } }));
      this.#after(15.2, () => came({ note: this.#trouble('games') }));
      this.#after(16.9, () => came({ note: this.#trouble('subtitles') }));
    },
    14: () => {},
    15: () => {
      this.#closed();
      ['understory', 'low-sun', 'glasshouse-nine'].forEach((id, i) => this.#after(0.6 + i * 2.2, () => { const tip = this.#tip('Theo', id, 0); this.#say({ id: tip.note.id, words: tip.note }); this.#add(tip); this.#after(1.6, () => this.leave(tip.note)); }));
      this.#after(7.6, () => {
        const id = 'fewer', done = (title: string, line: string) => this.#say({ id, words: { faces: [face('Theo')], title, line } }, { stays: lasts.undo, actions: [{ text: 'Undo', icon: 'undo', runs: true, run: () => ask() }] });
        const ask = () => this.#say({ id, words: { faces: [face('Theo')], title: 'Fewer from Theo?', line: 'You sent 3 away today' } }, { stays: undefined, actions: [{ text: 'Fewer', tone: 'success', run: () => done('Only in Activity now', 'What Theo recommends') }, { text: 'Leave it', icon: 'close', run: () => this.leave({ id }) }] });
        ask();
      });
    },
    16: () => {
      const came = ['winterkeep', 'emberline', 'low-sun', 'amber-route'], id = 'way';
      this.#closed();
      const steps = [[0, 0.15], [1, 0.35], [2, 0.6], [3, 0.85], [4, 1]] as const;
      steps.forEach(([many, done], i) => this.#after(0.6 + i * 2, () => {
        const ready = many === came.length, words = { faces: came.slice(0, 3).map(cover), art: art(came[Math.min(many, 3)]!), title: ready ? 'All 4 are ready' : many ? `${many} of 4 are ready` : '4 titles are on their way', line: ready ? and(came.map((one) => title(one).name)) : `${title(came[many]!).name} is next`, done: ready ? undefined : done };
        this.#say({ id, words }, { stays: ready ? lasts.read : undefined });
        this.#yours = [...this.#before(), { at: Date.now(), note: { id, ...words, open: () => {} } }];
      }));
    },
    17: () => {
      const status = { yes: { label: 'Coming', tone: 'success' }, maybe: { label: 'Not sure', tone: 'warning' }, no: { label: 'Can’t come', tone: 'danger' }, open: undefined } as const;
      const steps: { who: [string, keyof typeof status][]; line: string }[] = [
        { who: [['Devi', 'open'], ['Wren', 'open'], ['Theo', 'open'], ['Mira', 'open']], line: 'Night Ferry, nobody answered yet' },
        { who: [['Devi', 'yes'], ['Wren', 'open'], ['Theo', 'open'], ['Mira', 'open']], line: 'Night Ferry, 1 coming' },
        { who: [['Devi', 'yes'], ['Wren', 'yes'], ['Theo', 'maybe'], ['Mira', 'open']], line: 'Night Ferry, 2 coming, Theo isn’t sure' },
        { who: [['Devi', 'yes'], ['Wren', 'yes'], ['Theo', 'yes'], ['Mira', 'no']], line: 'Night Ferry, 3 coming, Mira can’t' },
      ];
      const put = ({ who, line }: (typeof steps)[number]) => { this.#yours = [...this.#before(), { at: Date.now(), note: { id: 'coming', big: true, faces: who.map(([name, how]) => ({ ...face(name), status: status[how] })), art: art('night-ferry'), title: 'Friday at 20:00', line } }]; };
      put(steps[0]!);
      steps.slice(1).forEach((step, i) => this.#after(1.6 + i * 1.8, () => put(step)));
      this.#inActivity();
    },
    18: () => {
      const shows = [['kestrel-station', 'S3 E7'], ['hollow-tide', 'S2 E1'], ['glasshouse-nine', 'S1 E4'], ['saltglass', 'S4 E2']] as const;
      const of = shows.map(([id, episode], i): Moment => ({ at: this.now - (shows.length - i) * 20 * minute, note: { id: `episode-${id}`, art: art(id), title: title(id).name, line: episode, actions: [{ text: 'Play', icon: 'play', tone: 'success', run: () => {} }] } }));
      this.#yours = [...this.#before(), { head: { id: 'week', big: true, faces: shows.map(([id]) => cover(id)), art: art('kestrel-station'), title: '4 new episodes this week', line: and(shows.map(([id]) => title(id).name)) }, of, named: 'New this week' }];
      this.#inActivity();
    },
    19: () => {
      this.#closed();
      const id = 'same', join = [{ text: 'Join', tone: 'success' as const, run: () => this.leave({ id }) }];
      // The same note moves along: first there is still time to wait, then both are at the same one.
      const steps = [{ title: 'Mira has almost caught up', line: 'Saltglass, 1 episode behind you' }, { title: 'Mira is on your episode', line: 'Saltglass, S1 E5' }];
      steps.forEach((step, i) => this.#after(0.8 + i * 6, () => {
        const words = { faces: [face('Mira')], art: art('saltglass'), actions: join, ...step };
        this.now = Date.now();
        this.#yours = [...this.#before(), { at: this.now, note: { id, ...words } }];
        this.#say({ id, words }, { stays: undefined });
      }));
    },
  };

  #trouble(id: string): NoteContent {
    return ({
      scan: { id, icon: 'warning', tone: 'danger', title: 'A library scan failed', line: 'Jellyfin, 3 times now', actions: [{ text: 'Run again', run: () => {} }] },
      games: { id, icon: 'gamepad', title: '4 games need a match', line: 'Steam and IGDB disagree' },
      match: { id, icon: 'warning', title: 'A file has no match', line: 'low.sun.2023' },
      subtitles: { id, icon: 'subtitles', title: 'Subtitles never arrived', line: 'Low Sun' },
      key: { id, icon: 'key', title: 'Comic Vine needs a new key', line: 'New comics wait until then', actions: [{ text: 'Add key', run: () => {} }] },
    } as Record<string, NoteContent>)[id]!;
  }
  /** What came meanwhile, as one note, and as one row that opens. */
  #meanwhile(called: string) {
    this.now = Date.now();
    const of = [this.#liked('Mira', 'saltglass', 80 * minute), this.#tip('Theo', 'understory', 55 * minute), this.#ready('winterkeep', 34 * minute), { at: this.now - 9 * minute, note: { id: 'plan', faces: [face('Devi')], art: art('low-sun'), title: 'Devi is in for Friday', line: 'Low Sun, 20:00' } }];
    const head: NoteContent = { id: 'meanwhile', faces: [face('Mira'), face('Theo'), face('Devi')], art: art('winterkeep'), title: called, line: 'Winterkeep is ready, and 3 more' };
    this.#yours = [...this.#before(), { head, of }];
    this.#say({ id: head.id, words: { ...head, news: of.length } }, { open: () => { this.#open = [head.id]; this.#show(head.id); } });
  }
  /** The movie is over. */
  ends = () => { if (!this.film) return; this.film = false; this.#after(1, () => this.#meanwhile('While you watched')); };
  /** Busy, and for how long. Here an hour is a few seconds. */
  quiet = (until: string) => {
    const hub = this.hub();
    this.#clear(); this.#said = [];
    this.until = until; hub.status = 'busy';
    this.#after(1.6, () => { this.#closed(); });
    this.#after(3.2, () => this.#say({ id: 'party', words: { faces: [face('Joss')], art: art('night-ferry'), title: 'Joss saved you a seat', line: 'Night Ferry, right now' } }, { stays: undefined, actions: [{ text: 'Join', tone: 'success', run: () => this.leave({ id: 'party' }) }, { text: 'Decline', icon: 'close', tone: 'danger', run: () => this.leave({ id: 'party' }) }] }));
    this.#after(8, () => { this.leave({ id: 'party' }); });
    this.#after(9, () => { hub.status = 'online'; this.until = undefined; this.#meanwhile('While you were busy'); });
  };
  /** All kinds at once. */
  set = (name: string) => { this.how = Object.fromEntries(all.map((id) => [id, sets[name]!(id)])); };
  readonly which = $derived(Object.keys(sets).find((name) => all.every((id) => sets[name]!(id) === this.how[id])) ?? '');
  go = (by: number) => this.start(ideas[(ideas.findIndex(({ n }) => n === this.idea) + by + ideas.length) % ideas.length]!.n);
}
