// What the one page of rows is handed: what it is about, what can be done with that, and its rows. For You, Discover, a studio, someone, and everything that can be opened are all one of these. No looks in here.
import type { Featured, IconName } from '../../coastal';
import type { Made } from '../card/badges';
import type { Shown } from '../card/titles';
import type { Any, Focus, Spec } from './rows';

export type Act = { icon: IconName; label: string; onclick: () => void };
export type About = { title: Shown; kind: Made; here: boolean };
export type Sheet = {
  /** What the top says. More than one take turns, and without any the page begins with its first row. */
  top?: Featured[];
  /** What can be done with the one at the top. The first are the reason someone came, the rest stand quietly beside them. */
  acts?: (id: string) => { main: Act[]; more?: Act[] };
  /** What the one at the top is, so that it can be kept, liked and all its card can, the same on every page. `here`: it can be played. */
  about?: (id: string) => About;
  /** Just finished, so its stars are asked for at the top. */
  stars?: boolean;
  /** Something of it was brought up to the top, and this is the way back. */
  back?: Act;
  /** Its own rows, in their order. */
  rows: Spec[];
  /** The rows after those, for as long as someone scrolls. */
  more?: { kind: Any; focus?: Focus };
};
