// What the one page of rows is handed: what it is about, what can be done with that, and its rows. For You, Discover, a genre, a studio, someone, and everything that
// can be opened are all one of these. A row says what is in it and as what it stands, never on which page it is. No looks in here.
import type { Featured, IconName } from 'coastal';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import type { Facts } from '../card/badges';
import type { Can } from '../card/menu/can';
import type { Known } from '../card/known.svelte';
import type { Along } from '../foot.svelte';
import type { Channel, One, Pile } from '../for-you/cards';
import type { Fixed } from '../for-you/spread';
import type { Visit } from '../for-you/visit.svelte';
import type { List } from '../library/lists';
import type { Filter } from '../progress/views';
import { because } from '../title/pages';
import type { Said as Friend } from '../title/friends';
import type { Clips, Picture, Sort, Uses } from '../title/gallery';
import type { Said as Review } from '../title/about';
import type { Piece } from '../together/model';
import type { One as Episode } from '../title/seasons';
import type { Drawing } from '../stats/pictures';
import type { What } from '../taste/taste.svelte';
import type { Shown } from '../titles';

/** One button at the top. */
export type Act = {
  icon: IconName; label: string; onclick?: () => void; href?: string;
  pressed?: boolean; whenOn?: { icon?: IconName; label?: string }; disabled?: boolean; busy?: boolean; whenBusy?: { label: string };
  /** A narrow screen has room for its icon only. */
  bare?: boolean;
};
/** What can be done with what stands at the top. Every page has the same buttons in the same order: what someone came for, what goes with it, keeping, liking, and all the rest its card can. */
export type Acts = {
  /** The reason someone came. Without one, a title that is not there can be asked for, and one that still comes can tell. */
  main?: Act[];
  /** Quiet ones beside it. */
  more?: Act[];
  /** What it is, so that it can be kept, liked and all its card can. `facts`: how things are with it now. */
  title?: Shown; facts?: Facts;
  person?: What;
  /** Just finished, so its stars are asked for right here. */
  stars?: boolean;
  /** A part of something, like an episode. It is ticked, not kept. */
  part?: boolean;
  /** There is much to say beside them, so a narrow screen leaves out what is behind the More button too. */
  tight?: boolean;
  /** Its pages elsewhere, for what has no menu of its own. */
  links?: { label: string; href: string }[];
  /** Something of it was brought up to the top, and this is the way back. */
  back?: Act;
};

export type Line = {
  label: string; icon?: IconName; number?: number; line?: string; long?: boolean; value?: string; href?: string; away?: boolean;
  plays?: 'now' | 'held'; pressed?: boolean; disabled?: boolean; onclick?: () => void;
};
export type Group = { label: string; /** Said over them. */ title?: string; lines: Line[] };
export type Person = { id: string | number; name: string; line?: string; art?: string | string[]; href?: string; onclick?: (event: MouseEvent) => void };

/** How well a title fits someone, and the way to everything that number is made of. */
export type Fits = { id: string; kind: string; score: number; onwhy?: () => void };
type Named = { name: string; /** Where all of it is. */ href?: string };
export type Spec = {
  key: string;
  /** Asks for what is in it, once the row above it comes near. A page that opens so only asks for what is in sight. Until what it gives back is through, the next row waits. */
  ask?: () => void | Promise<unknown>;
} & (
  /** Titles side by side. `guide`: the parts of one thing, where what you have seen is worth knowing whichever badges you picked. `onpick`: a press brings one up to the top in place of opening its page. */
  | (Named & { as: 'cards'; cards: One[]; /** Coast picked them for someone, so each says why it is there. */ why?: boolean; at?: number; large?: boolean; still?: boolean; guide?: boolean; caption?: boolean; here?: string; onpick?: (id: string) => void; onlook?: (id: string) => void; waits?: boolean })
  | { as: 'episodes'; all: Episode[] | 'failed' | undefined; at: number; opened?: string; onopened: (id: string | undefined) => void; onlook: (id: string) => void; /** What the page of one of them has, for a card with that page. Without it a press goes there. */ page?: (id: string) => Fill }
  | (Named & { as: 'best'; titles: Shown[] })
  | (Named & { as: 'people'; people: Person[] })
  /** Pictures of one title, all of one sort, and with `clips` its videos in the same row. `href` is where all pictures are. `uses`: what someone may do with a picture. `sized`: each says how many pixels it has. */
  | (Named & { as: 'pictures'; clips?: Clips; sort: Sort; pictures: Picture[]; here?: string; onpick: (id: string) => void; uses?: Uses; sized?: boolean })
  /** `add`: how another one is made, beside the title. The row is then there without any too, and says `none`. */
  | (Named & { as: 'decks' | 'records'; decks: Pick<Pile, 'id' | 'name' | 'line' | 'arts' | 'href'>[]; add?: Act; none?: { title: string; line: string } })
  /** Songs by how often they were played. */
  | (Named & { as: 'ranked'; songs: { id: string; name: string; line?: string; art?: string[]; onclick?: () => void }[] })
  /** `loose`: beside each other, as many as there is room for, with nothing round them. */
  | (Named & { as: 'lines'; groups: Group[]; loose?: boolean })
  /** `art`: a wide picture of it. `fits`: how well it fits whoever looks, and what opens all that is behind that. `about`: what a whole page is about that someone can have a taste for, so it says what they think of it. */
  | { as: 'about'; id: string; story?: string; art?: string; fits?: Fits; about?: What; rates?: { title: Shown; facts: Facts }; scores?: { from: string; value: string; href?: string }[]; reviews?: Review[]; details?: Line[] }
  | { as: 'friends'; friends: Friend[]; art?: string }
  /** Everything there is to get, as one picture. `says`: what stands under it while none is looked at. */
  | (Named & { as: 'mosaic'; art?: string; pieces: { id: string; name: string; line?: string; done?: boolean }[]; here?: string; says?: { name: string; line: string }; onpick: (id: string) => void })
  /** What someone did with it, each number as a picture of its own. */
  | { as: 'stats'; drawings: Drawing[] }
  | (Named & { as: 'guide'; days: Channel[]; start: number; on: Map<string, MediaView> })
  /** `over`: why it is there, over its name. `acts`: what to do with it, before the way to its page. */
  | { as: 'across'; item?: MediaView; over?: string; acts?: Act[] }
  /** Their own mix, where they left it. */
  | { as: 'mix' }
  | { as: 'together'; piece: Piece }
  /** What asks for itself: a list page by page, what someone is in the middle of, and the places of the library. */
  | { as: 'list'; list: List; shown?: (item: ShelfItem) => Shown; /** What stands before one, when that is another than before the last. */ mark?: (item: ShelfItem) => string | undefined; onfilled?: (items: ShelfItem[]) => void; /** It holds its place while it is asked for. */ waits?: boolean }
  | { as: 'progress'; filter: Filter; username?: string; onfilled?: (filled: boolean) => void }
  | { as: 'places' }
  /** Rows one after the other, for as long as someone scrolls or until they are through. `fixed`: the rows only this page has. `had`: someone comes back to it, so it is there at once and as long as it was. */
  | { as: 'visit'; visit: () => Visit; fixed?: (one: Fixed) => Spec | undefined; had?: boolean }
);
export type Is<As extends Spec['as']> = Extract<Spec, { as: As }>;

export type Sheet = {
  /** What it is about, for the name of the tab. */
  readonly name?: string;
  /** The kind of what it is about, so that the search knows where it lives, and whose page it is. */
  readonly lives?: string; readonly person?: string;
  /** Nothing is known yet, there is no such thing, or nothing answers. `what`: what is not there, as one word. */
  readonly waits?: { stage: 'loading' | 'gone' | 'failed'; what: string; again: () => void };
  /** What the top says. More than one take turns, and without any the page begins with its first row. */
  readonly top?: Featured[];
  /** The title the top is about, by its id. How well it fits whoever looks, and why, then stands with what is always true of it. */
  readonly fits?: string;
  /** Which of them is up. */
  onturn?: (at: number) => void;
  /** Something plays over it, so it rests. */
  readonly covered?: boolean;
  /** How long a picture stays at the top, where that is not as long as usual. */
  readonly hold?: number;
  acts?: (id: string) => Acts;
  readonly rows: Spec[];
  /** A long feed keeps only the rows near the screen mounted. */
  onend?: () => void;
  /** What the bar at the foot goes along. */
  along?: () => Along | undefined;
};
/** What a page has for whoever fills it. */
export type Hands = {
  /** Which friends were there, and how well it fits, for every card on the page at once. */
  readonly known: Known;
  readonly can: Can;
  readonly me: string;
  /** Rows and scores of their own, and what friends do. */
  readonly personal: boolean; readonly taste: boolean; readonly social: boolean;
  /** Changes when what someone watched, kept or liked has. */
  readonly revision: string;
  readonly socialRevision: string;
  /** Ends when the page goes. */
  readonly gone: AbortSignal;
  /** Back up to the top. */
  up: () => void;
  /** Brings one of a row into view, or the row itself to the top. */
  show: (key: string, at?: number) => void;
};
export type Fill = (hands: Hands) => Sheet;

/** How well a title fits someone, said as one of its facts: after what it is and its year, so it is there on a narrow screen too. Pressed, it says why. The reason stands beside the buttons where nothing else does. */
export const topFits = (top: Featured, score: number, why?: string, onclick?: () => void): Featured => ({ ...top, facts: [...(top.facts ?? []).slice(0, 2), onclick ? { label: `${score}% match`, onclick } : `${score}% match`, ...(top.facts ?? []).slice(2)], note: because(why, top.note) });
/** The same with everything there is to know about it. */
export const aboutFits = (one: Spec, fits: Fits): Spec => (one.as === 'about' ? { ...one, fits } : one);

/** Rows that ask for themselves once they are there. */
export const loads = ({ as }: Spec) => as === 'list' || as === 'progress' || as === 'places' || as === 'visit';
/** Whether there is anything in it. A row with nothing in it is not there, and leaves no gap. */
export function there(one: Spec): boolean {
  switch (one.as) {
    case 'cards': return !!one.waits || one.cards.length > 0;
    case 'best': return one.titles.length > 0;
    case 'people': return one.people.length > 0;
    case 'pictures': return one.pictures.length > 0 || !!one.clips?.all.length;
    case 'decks': case 'records': return one.decks.length > 0 || !!one.add;
    case 'across': return !!one.item;
    case 'ranked': return one.songs.length > 0;
    case 'lines': return one.groups.some(({ lines }) => lines.length > 0);
    case 'about': return !!(one.story || one.fits || one.rates || one.scores?.length || one.reviews?.length || one.details?.length);
    case 'friends': return one.friends.length > 0;
    case 'mosaic': return one.pieces.length > 0;
    case 'stats': return one.drawings.length > 0;
    case 'guide': return one.days.length > 0;
    // What friends or anyone else said, or room to be the first.
    case 'together': return one.piece.as !== 'quotes' || one.piece.own || !!(one.piece.words.length || one.piece.scores?.length || one.piece.outside?.length);
    default: return true;
  }
}
/**
 * Which rows may ask for what is in them: the first, and each one after a row that has come near. One with nothing in it is passed over.
 * `near`: what has come near. `filled`: whether a row that asks for itself turned out to have something, which is not known at first. `open`: it was asked for and there is no answer yet.
 */
export function asking(rows: Spec[], near: (key: string) => boolean, filled: (key: string) => boolean | undefined, open: (key: string) => boolean = () => false): string[] {
  const keys: string[] = [];
  for (const one of rows) {
    keys.push(one.key);
    const is = loads(one) ? (near(one.key) ? true : filled(one.key)) : there(one) || (open(one.key) ? undefined : false);
    // One picture across the page never says that it is near, so what stands under it is let in with it.
    if (is !== false && !near(one.key) && !(is && one.as === 'across')) break;
  }
  // Someone comes back to rows that are still there: all above them is there at once too, so they stand where they stood.
  const back = rows.findIndex((one) => one.as === 'visit' && one.had);
  return back < keys.length ? keys : rows.slice(0, back + 1).map(({ key }) => key);
}
