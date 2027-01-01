// What Backstage knows, for as long as the app is open: every page of it in the sidebar reads the same, so a step further in never waits for what is there already.
import { Kept } from '../../automations/kept.svelte';
import type { Hub } from '../../hub/hub.svelte';
import type { Rest } from './rest.svelte';
import { Server } from './installation.svelte';
import { lineOf, parts, type PartId } from './parts';
import { Watching } from './watching.svelte';
import { Works } from './doing.svelte';

/** Read again after this long, once someone looks. */
const stale = 15_000;
type Reads = { stage: string; load: (quiet?: boolean) => Promise<unknown> };
export class Running {
  readonly kept = new Kept();
  readonly settings = new Server();
  /** Who watches. The way in on the main page says it too. */
  readonly watching = new Watching();
  /** What Coast does by itself. */
  readonly works = new Works();
  /** The rest, and the pages that show it. They come with the first thing someone opens. */
  rest = $state.raw<Rest>();
  /** The page a canvas was opened from. Without one, an address led straight to it. */
  from = '';
  /** Off to a canvas, from this page. From one canvas to another the way out stays the same. */
  leaves = ({ pathname, href }: Pick<URL, 'pathname' | 'href'>) => { if (!pathname.startsWith('/backstage/')) this.from = href; };
  #read = new Map<Reads, number>();
  /** Asks for it the first time, and later again without a word. */
  look = (what: Reads) => {
    const before = this.#read.get(what), now = Date.now();
    if (before !== undefined && now - before < stale && what.stage !== 'failed') return;
    this.#read.set(what, now);
    void what.load(what.stage === 'ready').catch(() => { /* What is shown stays. */ });
  };
  /** The part an automation stands in, by what it is about. */
  about = (id: string): PartId | undefined => { const one = this.kept.one(id); return one && (one.about ? ({ requests: 'requests', playback: 'playback', tasks: 'automations' } as const)[one.about] : one.ready ? 'messages' : 'automations'); };
  /** What stands over a page. */
  titleOf = (address: string): string => {
    const [area, id] = address.split('/');
    return parts.find((one) => one.id === address)?.label ?? lineOf(address)?.label ?? (area === 'automations' ? this.kept.one(id)?.name : this.rest?.titleOf(address)) ?? 'Backstage';
  };
}
const known = new WeakMap<Hub, Running>();
/** Made in a root of its own: whatever asks first is closed again one day, and what is worked out in here would stand still with it. */
export const runningOf = (hub: Hub): Running => {
  let running = known.get(hub);
  if (!running) { $effect.root(() => { running = new Running(); }); known.set(hub, running!); }
  return running!;
};
