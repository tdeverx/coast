import { awardArtworkPicker } from '#lib/awards/artwork-picker.svelte.js';
import { imageUrl, readImage } from '#lib/awards/artwork.js';
import samples from '#lib/awards/samples.json';
import type { Artwork, Kind, Picture, Slot } from './artwork';

const kinds: Record<Kind, string> = { logos: 'Logo', backdrops: 'Backdrop', posters: 'Poster' };
const OWN = 'own';

/** The pictures of real titles, as TMDB has them. The titles that are always there are looked up without it. */
export class Tmdb implements Artwork {
  #from = awardArtworkPicker();
  /** The address of a scene someone brought, for as long as it is there. */
  #brought = $state('');
  readonly ready = samples.map(({ id, title, year }) => ({ id, title, year }));
  get sample() { return this.#from.sample; }
  readonly gallery = $derived.by(() => {
    const all = this.#from.gallery, as = (kind: Kind): Picture[] => (all?.[kind] ?? []).map(({ path, lang }, i) => ({ id: path, label: `${kinds[kind]} ${i + 1}${lang ? `, ${lang}` : ''}`, url: imageUrl(kind, path).replace('/w780/', '/w342/') }));
    return all && { logos: as('logos'), backdrops: as('backdrops'), posters: as('posters') };
  });
  readonly wide = $derived.by(() => { const path = this.sample?.scenePath; return !path ? undefined : path === OWN ? this.#brought || undefined : `/api/v1/artwork/tmdb/w1280${path}`; });
  get asks() { return !!this.#from.pending; }
  get notice() { return this.#from.notice; }
  get busy() { return this.#from.busy; }
  get query() { return this.#from.query; }
  set query(words) { this.#from.query = words; }
  get found() { return this.#from.titles; }
  chosen = (slot: Slot) => (this.#from.pending ? this.#from.pending[slot]?.path : slot === 'logo' ? this.sample?.logoPath : this.sample?.scenePath);
  start = () => void this.#from.start();
  preview = (id: string) => void this.#from.preview(id);
  choose = (id: string) => void this.#from.choose(id);
  search = () => { if (this.query.trim()) void this.#from.search(); };
  shuffle = () => void this.#from.shuffle();
  pick = (kind: Kind, id: string, slot: Slot) => void this.#from.pick(kind, id, slot);
  own = (file: File | undefined, slot: Slot) => {
    if (!file) return;
    if (slot === 'scene') { this.#leave(); this.#brought = URL.createObjectURL(file); }
    void this.#from.own(file, slot);
  };
  read = (kind: Kind, id: string) => readImage(imageUrl(kind, id), new AbortController().signal);
  #leave() { if (this.#brought) URL.revokeObjectURL(this.#brought); }
  stop = () => { this.#leave(); this.#from.destroy(); };
}
