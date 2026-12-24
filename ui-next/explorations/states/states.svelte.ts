// The demo's state: which state is showing, in which take, and what happens when you try again.
import { titles, type Person } from '../shared/data';
import { Coast, type Page } from '../demo/coast.svelte';
import { titleHero } from '../demo/heroes';
import { Hub } from '../sidebar/system/hub.svelte';
import type { Hero } from '../../system/hero/hero';

export const states = [
  { id: 'loading', name: 'Loading' }, { id: 'empty', name: 'Empty' }, { id: 'row', name: 'One row' }, { id: 'failed', name: 'Failed' },
  { id: 'jellyfin', name: 'Jellyfin down' }, { id: 'offline', name: 'Offline' }, { id: 'lost', name: 'Not found' }, { id: 'soon', name: 'Not here yet' }
] as const;
export type State = (typeof states)[number]['id'];
export const takes = [
  { id: 'sky', name: 'Sky', line: 'The page is the coast itself, and the weather says what is going on.' },
  { id: 'colour', name: 'Colour', line: 'The page keeps its shape. Everything is there in its colour before its picture.' },
  { id: 'last', name: 'Last seen', line: 'You never lose your page. It stays as you last saw it, and comes back into focus.' }
] as const;
export type Take = (typeof takes)[number]['id'];
/** How many tries before it works, so both answers can be seen. */
const needs: Partial<Record<State, number>> = { failed: 2, jellyfin: 2, offline: 1 };
const start: Extract<Page, { kind: 'place' }> = { kind: 'place', medium: 'watch', name: 'For You' };

export class Demo extends Coast {
  state = $state<State>('loading'); look = $state<Take>('sky');
  /** Over: the page is simply there. */
  clear = $state(false);
  trying = $state(false); tries = $state(0); held = $state(false); long = $state(false);
  row = $state<'failed' | 'loading' | 'here'>('failed');
  static #stock = Hub;
  #wait: ReturnType<typeof setTimeout>[] = [];
  constructor() { super(); this.take = { id: 'states', name: '', line: '', home: 'tabs', faces: 'line', slim: 'opens' }; this.asks = this.asks.filter(a => a.kind !== 'party'); }
  #after(ms: number, run: () => void) { this.#wait.push(setTimeout(run, ms)); }
  #stop() { this.#wait.forEach(clearTimeout); this.#wait = []; }
  show(state: State, look = this.look) {
    this.#stop(); this.hush(); const same = state === this.state && !this.clear; this.look = look; this.state = state; this.clear = this.trying = this.long = false; this.tries = 0; this.row = 'failed'; this.finding = false;
    const none = state === 'empty', fresh = none ? undefined : new Demo.#stock(); this.asks = fresh?.asks.filter(a => a.kind !== 'party') ?? []; this.news = fresh?.news ?? []; fresh?.stop(); this.take = { ...this.take, slim: none ? 'pill' : 'opens' };
    const at = this.app.now.page, to: Extract<Page, { kind: 'place' }> = state === 'soon' ? { kind: 'place', medium: 'listen', name: 'For You' } : start;
    if (at.kind !== 'place' || at.medium !== to.medium || at.name !== to.name) { this.medium = to.medium; this.place = to.name; this.app.swap(to); }
    if (state === 'loading') this.#load(same ? 3000 : 3600);
    if (look === 'last' && !this.right) { if (state === 'jellyfin') this.#after(700, () => this.say({ art: 'saltglass', text: 'Jellyfin is away', line: 'Only playing has to wait', go: { kind: 'home' } })); if (state === 'failed') this.#after(700, () => this.say({ art: 'saltglass', text: 'This page didn’t refresh', line: 'Showing it from 8:40', go: { kind: 'home' } })); if (state === 'offline') this.#after(700, () => this.say({ art: 'saltglass', text: 'You’re offline', line: 'Showing Coast from 8:40', go: { kind: 'home' } })); }
  }
  #load(ms: number) { this.#after(2600 + ms, () => { if (this.held) this.long = true; }); this.#after(ms, () => { if (!this.held) this.done(); }); }
  hold() { this.held = !this.held; if (this.state !== 'loading') return; if (this.held) { if (this.clear) this.show('loading'); } else this.done(); }
  done() { this.#stop(); this.clear = true; this.trying = this.long = false; }
  again() {
    if (this.trying) return; this.trying = true;
    this.#after(1700, () => {
      this.tries++; this.trying = false; if (this.tries < (needs[this.state] ?? 1)) return;
      const state = this.state; this.done();
      if (state === 'jellyfin') this.#after(900, () => this.say({ art: 'saltglass', text: 'Jellyfin is back', line: 'Carry on with Saltglass', go: { kind: 'title', id: 'saltglass' } }));
    });
  }
  againRow() { this.row = 'loading'; this.#after(1900, () => this.row = 'here'); }
  /** Whether the state has this page. The others carry on as usual. */
  has(page: Page) {
    if (this.clear) return false;
    if (this.state === 'soon') return page.kind === 'place' && page.medium !== 'watch';
    if (this.state === 'row') return page.kind === 'place' && page.name === 'For You';
    if (this.state === 'jellyfin') return page.kind === 'title' || page.kind === 'place' && page.name === 'For You';
    if (this.state === 'empty') return page.kind !== 'title' && page.kind !== 'settings' && page.kind !== 'person';
    return true;
  }
  /** Friends watch from the same Jellyfin, so they stop with it. Steam doesn't. */
  override get friends(): Person[] {
    if (this.clear) return super.friends;
    if (this.state === 'loading' && this.look !== 'last' || this.state === 'empty') return [];
    if (this.state === 'offline') return super.friends.map(p => ({ ...p, party: undefined, status: 'offline' as const, seen: 'Around at 8:40' }));
    if (this.state === 'jellyfin') return super.friends.map(p => p.title && titles[p.title].kind !== 'game' ? { ...p, title: undefined, party: undefined, progress: undefined } : p);
    return super.friends;
  }
}

const plain = { line: { state: 'none' as const }, actions: [] };
const empties: Record<string, [title: string, story: string, button: string]> = {
  'For You': ['Nothing here yet', 'Play, save or rate something and this page starts to fill.', 'Find something'], Films: ['No films yet', 'They appear here as Jellyfin adds them.', 'Ask for a film'], Shows: ['No shows yet', 'They appear here as Jellyfin adds them.', 'Ask for a show'],
  Later: ['Nothing saved yet', 'Press the bookmark on anything to keep it here.', 'Find something'], Lists: ['No lists yet', 'Put a few things together and share them.', 'Make a list'], requests: ['No requests yet', 'Ask for anything that isn’t in the library.', 'Ask for something'], friends: ['No friends yet', 'See what they’re on and watch together.', 'Invite someone'], activity: ['All caught up', 'News from friends and requests lands here.', 'Find something']
};
/** The words are the same in every take: what is going on, what it means for you, and one thing to do. */
export function wordsFor(d: Demo, page: Page): Hero {
  const id = `${d.state}-${d.tries}-${'name' in page ? page.name : page.kind}`, retry = { text: d.trying ? 'Trying' : 'Try again', icon: 'retry' as const, busy: d.trying };
  const name = 'name' in page && page.name ? page.name : page.kind, medium = page.kind === 'place' ? { watch: 'Films and shows', listen: 'Music', read: 'Reading', play: 'Games' }[page.medium] : 'This page';
  switch (d.state) {
    case 'loading': return { ...plain, id: 'loading', title: '', line: { state: 'none', text: d.long ? 'Taking longer than usual' : undefined } };
    case 'empty': { const [title, story, text] = empties[name] ?? empties['For You']; return { ...plain, id, title, story, primary: { text, icon: name === 'friends' || name === 'Lists' ? 'plus' : 'search' } }; }
    case 'jellyfin': return { ...plain, id, title: d.tries ? 'Still away' : 'Jellyfin is away', story: 'Playing has to wait. Your lists, ratings and requests still work.', primary: retry, actions: [{ icon: 'server', label: 'Check the connection' }], line: { state: 'none', text: 'Since 8:40' } };
    case 'offline': return { ...plain, id, title: 'You’re offline', story: 'Coast comes back as soon as you do.', primary: retry };
    case 'lost': return { ...plain, id, title: 'Nothing here', story: 'The link may be old, or this has moved.', primary: { text: 'Back to For You', icon: 'home' }, actions: [{ icon: 'search', label: 'Search' }] };
    case 'soon': return { ...plain, id, title: `${medium} ${medium === 'Games' || medium === 'Films and shows' ? 'aren’t' : 'isn’t'} here yet`, story: 'It’s still being built.', primary: { text: 'Back to For You', icon: 'home' } };
    default: return { ...plain, id, title: d.tries ? 'Still not loading' : 'This page didn’t load', story: 'Nothing of yours is lost.', primary: retry };
  }
}
/** Last seen: the page's own hero, saying only what is different about it. */
export function lastFor(d: Demo, page: Page): Hero {
  const own = titleHero(page.kind === 'title' ? page.id : 'saltglass', page.kind === 'title' ? page.part : undefined, d, page.kind === 'title' ? page.name : undefined), w = wordsFor(d, page);
  return { ...own, id: `last-${d.state}-${d.tries}`, primary: w.primary, line: { state: 'none', text: { jellyfin: d.tries ? 'Jellyfin is still away' : 'Jellyfin is away', offline: 'You’re offline', failed: d.tries ? 'Still from 8:40' : 'From 8:40' }[d.state as string] } };
}
