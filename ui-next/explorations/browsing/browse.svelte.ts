// What browsing knows on top of the frame: which way round each idea is shown, and where you were in it.
import { getContext, setContext } from 'svelte';
import type { Coast, Page } from '../demo/coast.svelte';
import type { Medium } from '../demo/coast.svelte';

export type Way = 'full' | 'beside';
export type SceneId = 'pick' | 'albums' | 'collections' | 'episodes' | 'queue' | 'lists';
export const scenes: { id: SceneId; name: string; medium: Medium; place: string; page: Page }[] = [
  { id: 'pick', name: 'Pick for me', medium: 'watch', place: 'For You', page: { kind: 'place', medium: 'watch', name: 'Pick for me' } },
  { id: 'albums', name: 'Albums', medium: 'listen', place: 'Albums', page: { kind: 'place', medium: 'listen', name: 'Albums' } },
  { id: 'collections', name: 'Collections', medium: 'watch', place: 'Collections', page: { kind: 'place', medium: 'watch', name: 'Collections' } },
  { id: 'episodes', name: 'Episodes', medium: 'watch', place: 'Shows', page: { kind: 'title', id: 'saltglass', part: 'season' } },
  { id: 'queue', name: 'Queue', medium: 'listen', place: 'For You', page: { kind: 'place', medium: 'listen', name: 'Queue' } },
  { id: 'lists', name: 'Lists', medium: 'watch', place: 'Lists', page: { kind: 'saved', name: 'Lists' } }
];
/** Which idea a page of Coast shows, if it shows one. */
export const sceneOf = (p: Page): SceneId | undefined => p.kind === 'title' ? p.part === 'season' ? 'episodes' : undefined : p.kind === 'saved' ? p.name === 'Lists' ? 'lists' : undefined
  : p.kind !== 'place' ? undefined : p.name === 'Pick for me' ? 'pick' : p.name === 'Queue' ? 'queue' : p.name === 'Collections' ? 'collections' : p.name === 'Albums' ? 'albums' : undefined;

export class Browse {
  way = $state<Way>('full');
  /** Where you were in each, so flipping a take or leaving and coming back keeps your place. */
  at = $state<Record<string, number>>({ pick: 0, albums: 3, collections: 2, queue: 1 });
  list = $state<string | null>(null);
  later = $state<string[]>([]);
  no = $state<string[]>([]);
  /** The suggestion the feed opens on. */
  first = $state('understory');
  constructor(public coast: Coast) {}
  visit(id: SceneId) {
    const s = scenes.find(x => x.id === id)!; if (innerWidth < 1280) this.coast.right = false; if (innerWidth < 768) this.coast.left = false;
    this.coast.medium = s.medium; this.coast.place = s.place; this.coast.app.swap(s.page);
  }
  start(id: string, name: string) { this.coast.say({ art: id, text: `${name} is playing`, line: 'Living room', go: { kind: 'title', id } }); }
}
const key = Symbol('browse');
export const setBrowse = (b: Browse) => setContext(key, b);
export const useBrowse = () => getContext<Browse>(key);
