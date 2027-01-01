// The artwork of one title while someone picks it: what there is, what everyone has, and what they are trying. No looks in here.
import type { ArtworkChoice, ArtworkOf, ArtworkSlot } from '#lib/media/artwork-choice.js';
import type { GalleryAsset, GalleryData } from '#lib/media/gallery.js';
import { change } from '#lib/ui/client.js';
import { Asked } from '../makers/asked.svelte';
import { told } from '../notes/told';
import { nameOf } from '../titles';
import { changedIn, dressed, optionsOf, picksOf, placeFor, placesOf, sizedBy, slotsOf, type Picked, type Place } from './choose';

export class Picking {
  #choice: Asked<ArtworkChoice>;
  #few: Asked<GalleryData>;
  /** With what Jellyfin has and is offered, which takes longer and joins what is there already. */
  #all: Asked<GalleryData>;
  /** What was saved here. Until then it is what the server said. */
  #kept = $state.raw<ArtworkOf<GalleryAsset>>();
  #now = $state.raw<Picked>();
  #place = $state<Place>();
  busy = $state(false);
  constructor(readonly id: string) {
    this.#choice = new Asked(`media/${id}/artwork`);
    this.#few = new Asked(`media/${id}/gallery`);
    this.#all = new Asked(`media/${id}/gallery?all=true`);
  }
  ask = () => { void this.#choice.once(); void this.#few.once(); void this.#all.once(); };
  again = () => { void this.#choice.load(); void this.#few.load(); void this.#all.load(); };
  stop = () => { this.#choice.stop(); this.#few.stop(); this.#all.stop(); };
  get stage() { return this.#choice.stage; }
  /** The title without anything picked for it. */
  readonly item = $derived.by(() => this.#choice.answer?.item);
  readonly name = $derived(this.item ? nameOf(this.item) : '');
  readonly #items = $derived.by(() => this.#all.answer?.items ?? this.#few.answer?.items ?? []);
  /** There may be more in a moment. */
  readonly coming = $derived.by(() => this.#all.stage === 'loading');
  readonly lacks = $derived.by(() => this.#all.stage === 'failed' || !!this.#all.answer?.failures?.length);
  readonly slots = $derived.by(() => (this.item ? slotsOf(this.item.kind).filter((slot) => this.options(slot).length || this.saved(slot)) : []));
  readonly places = $derived.by(() => placesOf(this.item?.kind ?? 'movie'));
  get place() { return this.#place ?? 'large'; }
  set place(to) { this.#place = to; }

  options = (slot: ArtworkSlot) => optionsOf(this.#items, slot, this.item?.kind ?? 'movie');
  automatic = (slot: ArtworkSlot) => sizedBy(this.#choice.answer?.automatic[slot], this.#items);
  saved = (slot: ArtworkSlot) => sizedBy((this.#kept ?? this.#choice.answer?.saved)?.[slot], this.#items);
  /** What was saved as someone came. It stands in front, and stays there, so nothing moves away under them once they save. */
  before = (slot: ArtworkSlot) => sizedBy(this.#choice.answer?.saved[slot], this.#items);
  readonly #was = $derived.by((): Picked => Object.fromEntries(Object.entries(this.#kept ?? this.#choice.answer?.saved ?? {}).map(([slot, one]) => [slot, one.id])));
  readonly now = $derived.by(() => this.#now ?? this.#was);
  readonly changed = $derived.by(() => changedIn(this.now, this.#was));
  readonly #picked = $derived.by((): ArtworkOf<GalleryAsset> => {
    const all: ArtworkOf<GalleryAsset> = {};
    for (const [slot, id] of Object.entries(this.now) as [ArtworkSlot, string | undefined][]) { const one = id && (this.saved(slot)?.id === id ? this.saved(slot) : this.options(slot).find((one) => one.id === id)); if (one) all[slot] = one; }
    return all;
  });
  /** The title as it would be with them. */
  readonly shown = $derived.by(() => (this.item ? dressed(this.item, this.#picked) : undefined));
  /** Nothing is saved by this. Without an id it is automatic again. */
  pick = (slot: ArtworkSlot, id?: string) => {
    if (this.busy) return;
    this.#now = { ...this.now, [slot]: id };
    this.place = placeFor(slot, this.item!.kind, this.place);
  };
  undo = () => { this.#now = undefined; };
  save = async () => {
    if (this.busy || !this.changed.length) return;
    this.busy = true;
    const picked = this.#picked, picks = picksOf(this.now, this.#was);
    try {
      await change(`media/${this.id}/artwork`, { picks });
      this.#kept = picked; this.#now = undefined;
      told.say({ icon: 'image', title: 'New artwork for everyone', line: this.name, art: this.shown?.poster ?? undefined });
    } catch (cause) { told.failed('The artwork', cause, this.save); } finally { this.busy = false; }
  };
}
