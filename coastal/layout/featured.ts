import type { Face } from '../elements/note';
import type { Part } from '../elements/crop';
import type { SkyName } from '../tokens/sky';

/** A fact that leads somewhere: to a page with `href`, or to whatever `onclick` opens. */
export type Fact = { label: string; href?: string; onclick?: () => void };
/** A fact in words alone, for where nothing can be pressed. */
export const factSays = (fact: string | Fact) => (typeof fact === 'string' ? fact : fact.label);

/** What a `Hero` shows of one thing. Only what there is: what is left out leaves no gap. */
export type Featured = {
  id: string;
  name: string;
  /** Its name as a picture, see-through round it. */
  logo?: string;
  /** Someone: their picture in a circle over the name, with how they are. */
  face?: Face;
  /** Posters as a leaning wall in place of a picture, for a place that is what it has made. It scrolls while it is pointed at. */
  wall?: string[];
  /** What has only a cover, like an album or a book: that stands there whole, on the side away from the words, with its own colours behind it. */
  cover?: { art: string; as?: 'book' | 'comic' | 'record'; thick?: number };
  /** A wide picture, or several to try in turn: the next is only asked for when the one before did not load. Without one there is a glow in its `tint`. */
  art?: string | string[];
  /** Its picture would give something away, like that of an episode someone has not seen. Only its colours are there. */
  sealed?: boolean;
  /** A `Sky` in place of a picture, for a page that has something to say about itself: that it is empty, or did not load. Its story is there on a phone too. */
  sky?: SkyName;
  /** It is on its way: empty shapes stand where its words and its buttons will. Its name is what a screen reader says meanwhile. */
  loading?: boolean;
  /** Which part of the picture stays in sight, like `50% 20%`. */
  focus?: string;
  /** A colour out of its picture, for the dark under the words. */
  tint?: string;
  /** What it belongs to, like the show of an episode. In parts, each with a comma after it, where some of them lead somewhere like a fact does. */
  path?: string | (string | Fact)[];
  /** Which part of it this is about, under its logo or name, like the name of an episode under that of its show. */
  part?: string;
  /** Short, and the most important first. What does not fit on one line is left out. One that leads somewhere looks the same and answers when it is pointed at. */
  facts?: (string | Fact)[];
  /** What it is about, in a few sentences. Three lines of it are shown, and none on a phone. */
  story?: string;
  /** A few words beside the buttons, like why it is here or how far in you are. */
  note?: string;
  trailer?: {
    /** Left out while it is still being looked up. */
    src?: string;
    /** The part of the video that is film, in px of the video itself. The rest are black bars, and stays out of sight. */
    part?: Part;
    /** Its address, or where its film is, is still being looked up. The picture stays until that is known. */
    wait?: boolean;
    /** Where it goes on, in seconds, when some of it was seen elsewhere. */
    from?: number;
  };
};
