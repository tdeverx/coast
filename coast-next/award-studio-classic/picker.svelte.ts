import type { Art } from '../../renderers/awards/index.js';
import { bring, galleryOf, load, titles, type Kind, type Named, type Slot } from './pictures';

type Stats = { genre: string; rating: null; votes: null; runtime: null; seasons: null; episodes: null };
export type Sample = { title: { id: string; title: string; year: string }; named: Named; country: string; stats: Stats; logo: Art; scene: Art; chosen: Record<Slot, string> };

/** Which title an award is about, and which of its pictures. What the lab asks TMDB for comes out of the made-up titles here. */
export class Picker {
  sample = $state.raw<Sample>();
  notice = $state('');
  busy = $state(false);
  query = $state('');
  found = $state.raw<Named[]>([]);
  #last = 0;
  gallery = $derived(this.sample && galleryOf(this.sample.named));

  async #run(action: (stale: () => boolean) => Promise<void>) {
    const mine = ++this.#last, stale = () => mine !== this.#last;
    this.busy = true;
    this.notice = '';
    try { await action(stale); }
    catch (cause) { if (!stale()) this.notice = cause instanceof Error ? cause.message : 'Could not load artwork.'; }
    finally { if (!stale()) this.busy = false; }
  }
  preview = (id: string) => this.#run(async (stale) => {
    const named = titles.find((one) => one.id === id);
    if (!named) return;
    const all = galleryOf(named), logo = all.logos[0]!, scene = all.backdrops[0]!, [front, back] = await Promise.all([load(logo), load(scene)]);
    if (stale()) return;
    this.sample = { title: { id, title: named.title, year: named.year }, named, country: named.country, stats: { genre: named.genre, rating: null, votes: null, runtime: null, seasons: null, episodes: null }, logo: front, scene: back, chosen: { logo: logo.id, scene: scene.id } };
  });
  shuffle = () => { const pool = titles.filter(({ id }) => id !== this.sample?.title.id); return this.preview(pool[Math.floor(Math.random() * pool.length)]!.id); };
  search = () => {
    const words = this.query.trim().toLowerCase();
    this.found = words ? titles.filter(({ title }) => title.toLowerCase().includes(words)) : [];
    this.notice = words && !this.found.length ? 'No matching titles.' : '';
  };
  #put = (slot: Slot, art: Art, id: string) => { if (this.sample) this.sample = { ...this.sample, [slot]: art, chosen: { ...this.sample.chosen, [slot]: id } }; };
  pick = (kind: Kind, id: string, slot: Slot) => this.#run(async (stale) => {
    const picture = this.gallery?.[kind].find((one) => one.id === id);
    if (!picture) return;
    const art = await load(picture);
    if (!stale()) this.#put(slot, art, id);
  });
  own = (file: File | undefined, slot: Slot) => this.#run(async (stale) => {
    if (!file) return;
    const art = await bring(file).catch(() => { throw new Error('This file could not be read as a picture.'); });
    if (!stale()) this.#put(slot, art, 'own');
  });
}
