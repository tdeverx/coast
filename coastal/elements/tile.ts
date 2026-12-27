import type { ComponentProps } from 'svelte';
import type Avatar from './Avatar.svelte';
import type { IconName } from './Icon.svelte';

/** What a `Tile` says. What it is decides its start: a picture in its own shape, a person, or an icon. How much it matters decides its `fit`. */
export type TileContent = {
  id: string;
  label: string;
  icon: IconName;
  /** A quarter of the grid, half of it, one line, a row with a picture, or the big one. */
  fit?: 'tile' | 'half' | 'line' | 'row' | 'banner';
  /** Quietly: under the label where there is a second line, at the end where there is not. */
  line?: string;
  art?: string;
  /** The shape of the picture. `behind` fills the tile with it, dark enough to read on. */
  shape?: 'poster' | 'square' | 'circle' | 'behind';
  /**
   * How the name keeps readable with a picture `behind`. Without it that only darkens towards the name. `soft` goes out of focus under the name.
   * `side` is how a row in the side has its artwork: whole at the end, and nothing left of it under the name.
   */
  reads?: 'soft' | 'side';
  /** A few pictures beside each other, for what is in it, in place of `art` and like `reads="side"`. Each is as high as the tile, in the `shape`, and the first stands at the end. */
  covers?: string[];
  /**
   * How a `row` stands its icon, its name and its line. Without it the icon stands beside the two. `line` has all three on one line, `round` puts the icon on a round body like a row in the side,
   * `large` leaves the icon out and has the name as large as a title, and `over` has the icon and the line small above that.
   */
  lays?: 'line' | 'round' | 'large' | 'over';
  /** Someone, drawn as an `Avatar`, with how they are. */
  person?: Pick<ComponentProps<typeof Avatar>, 'name' | 'status'>;
  /** How far along it is, 0 to 1. */
  done?: number;
  /** Has no body of its own until it is pointed at, for what is not yours. */
  bare?: boolean;
  /** You are there now. */
  here?: boolean;
  /** Leads further in, and says so with an arrow. */
  opens?: boolean;
  /** A real link, out of the app. */
  href?: string;
  /** Said once, above the first of its sort. */
  above?: string;
  /** For a screen reader, instead of the label and the line. */
  says?: string;
};
