import type { Artwork, Kind, Picture, Sample, Slot } from '../../src/next/awards/artwork';
import { bring, galleryOf, load, titles, type Named } from './pictures';

/** What the studio asks TMDB for in Coast, out of the made-up titles here. */
export class MadeUp implements Artwork {
  sample = $state.raw<Sample>();
  notice = $state('');
  busy = $state(false);
  query = $state('');
  found = $state.raw<Named[]>([]);
  readonly ready = titles;
  readonly asks = false;
  #named = $state.raw<Named>();
  #own = $state('');
  #last = 0;
  readonly gallery = $derived(this.#named && galleryOf(this.#named));
  readonly wide = $derived.by(() => { const { gallery, sample } = this; return sample?.scenePath === 'own' ? this.#own : gallery && Object.values(gallery).flat().find(({ id }) => id === sample?.scenePath)?.url; });

  async #run(action: (stale: () => boolean) => Promise<void>) {
    const mine = ++this.#last, stale = () => mine !== this.#last;
    this.busy = true;
    this.notice = '';
    try { await action(stale); }
    catch (cause) { if (!stale()) this.notice = cause instanceof Error ? cause.message : 'Could not load artwork.'; }
    finally { if (!stale()) this.busy = false; }
  }
  chosen = (slot: Slot) => (slot === 'logo' ? this.sample?.logoPath : this.sample?.scenePath);
  start = () => this.preview('movie/101');
  preview = (id: string) => void this.#run(async (stale) => {
    const named = titles.find((one) => one.id === id);
    if (!named) return;
    const all = galleryOf(named), logo = all.logos[0]!, scene = all.backdrops[0]!, [front, back] = await Promise.all([load(logo), load(scene)]);
    if (stale()) return;
    this.#named = named;
    this.sample = { title: { id, title: named.title, year: named.year }, country: named.country, stats: { genre: named.genre, rating: null, votes: null, runtime: null, seasons: null, episodes: null }, logo: front, scene: back, logoPath: logo.id, scenePath: scene.id };
  });
  choose = this.preview;
  shuffle = () => { const pool = titles.filter(({ id }) => id !== this.sample?.title.id); this.preview(pool[Math.floor(Math.random() * pool.length)]!.id); };
  search = () => {
    const words = this.query.trim().toLowerCase();
    this.found = words ? titles.filter(({ title }) => title.toLowerCase().includes(words)) : [];
    this.notice = words && !this.found.length ? 'No matching titles.' : '';
  };
  #find = (kind: Kind, id: string): Picture | undefined => this.gallery?.[kind].find((one) => one.id === id);
  read = async (kind: Kind, id: string) => { const picture = this.#find(kind, id); if (!picture) throw new Error('No such picture.'); return load(picture); };
  #put = (slot: Slot, art: Sample['logo'], id: string) => { if (this.sample) this.sample = { ...this.sample, [slot]: art, [`${slot}Path`]: id }; };
  pick = (kind: Kind, id: string, slot: Slot) => void this.#run(async (stale) => { const art = await this.read(kind, id); if (!stale()) this.#put(slot, art, id); });
  own = (file: File | undefined, slot: Slot) => void this.#run(async (stale) => {
    if (!file) return;
    const art = await bring(file).catch(() => { throw new Error('This file could not be read as a picture.'); });
    if (stale()) return;
    if (slot === 'scene') this.#own = URL.createObjectURL(file);
    this.#put(slot, art, 'own');
  });
  stop = () => { if (this.#own) URL.revokeObjectURL(this.#own); };
}
