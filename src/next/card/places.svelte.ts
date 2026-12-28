// How someone wants their cards, for every kind: the shape, the name under it, and which badge stands where. Every page with cards reads the same one, so a change shows everywhere at once, and Coast keeps it with the account.
import { corners, moved, type Corner, type Corners } from 'coastal';
import type { CardPlaces } from '#lib/card-places.js';
import { api } from '#lib/ui/client.js';
import { colouredAtFirst, standard, type BadgeId, type Kind } from './badges';

const same = (one: Corners, other: Corners) => corners.every((corner) => (one[corner] ?? []).join() === (other[corner] ?? []).join());

export type Shape = 'poster' | 'wide' | 'square' | 'circle';
/** The first is what it is until someone picks another. */
export const shapes: Record<Kind, Shape[]> = { film: ['poster', 'wide'], series: ['poster', 'wide'], episode: ['wide', 'poster'], album: ['square', 'circle'], book: ['poster'], game: ['poster', 'wide'] };
/** What is not set goes by the row it stands in. */
export type Look = { shape?: Shape; caption?: boolean };

export class Places {
  /** Only what someone changed, as the account has it. */
  #kept = $state.raw<CardPlaces>({});
  /** It could not be kept the last time. */
  failed = $state(false);
  #last: Promise<unknown> = Promise.resolve();
  now = $derived<Record<Kind, Corners>>({ film: this.#of('film'), series: this.#of('series'), episode: this.#of('episode'), album: this.#of('album'), book: this.#of('book'), game: this.#of('game') });
  #of(kind: Kind): Corners { return this.#kept[kind]?.corners ?? standard[kind]; }
  /** What the account says, when it is read again. A change that is still on its way stays. */
  take(kept: CardPlaces | undefined) { this.#kept = kept ?? {}; }
  #keep(kind: Kind, part: NonNullable<CardPlaces[Kind]>) {
    const { corners: placed, shape, caption } = { ...this.#kept[kind], ...part };
    const one = { ...(placed && !same(placed, standard[kind]) && { corners: placed }), ...(shape !== undefined && { shape }), ...(caption !== undefined && { caption }) };
    const { [kind]: _, ...rest } = this.#kept;
    this.#put(Object.keys(one).length ? { ...rest, [kind]: one } : rest);
  }
  #put(next: CardPlaces) {
    this.#kept = next;
    // One after the other, so the last one set is the one that stays.
    this.#last = this.#last.then(() => api('settings', { cards: next })).then(() => { this.failed = false; }, () => { this.failed = true; });
  }
  set = (kind: Kind, corner: Corner, ids: string[]) => this.#keep(kind, { corners: moved(this.now[kind], corner, ids) as NonNullable<CardPlaces[Kind]>['corners'] });
  shape = (kind: Kind) => this.#kept[kind]?.shape ?? shapes[kind][0]!;
  /** A poster says its name itself, the other shapes mostly do not. */
  caption = (kind: Kind, asked = false) => this.#kept[kind]?.caption ?? (asked || this.shape(kind) !== 'poster');
  looks = (kind: Kind): Look => ({ shape: this.#kept[kind]?.shape, caption: this.#kept[kind]?.caption });
  look = (kind: Kind, part: Look) => this.#keep(kind, part);
  back = (kind: Kind) => this.#keep(kind, { corners: undefined, shape: undefined, caption: undefined });
  changed = (kind: Kind) => !!this.#kept[kind];
  /** Whether a badge is in colour. It is the same on every kind of card. */
  coloured = (id: BadgeId) => this.#kept.colours?.[id] ?? colouredAtFirst(id);
  colour = (id: BadgeId, on: boolean) => {
    const { colours, ...rest } = this.#kept, { [id]: _, ...others } = colours ?? {}, next = on === colouredAtFirst(id) ? others : { ...others, [id]: on };
    this.#put(Object.keys(next).length ? { ...rest, colours: next } : rest);
  };
  /** Every badge that has a place somewhere. */
  readonly placed = $derived(new Set(Object.values(this.now).flatMap((where) => Object.values(where).flatMap((ids) => (ids ?? []) as BadgeId[]))));
}
export const places = new Places();
