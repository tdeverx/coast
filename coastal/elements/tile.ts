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
  /** A picture `behind` runs out towards the name, the way a row in the side has its artwork: whole at the end, and nothing left of it under the name. Without it all of it is there, only darker towards the name. */
  fades?: boolean;
  /** In a `row`, the `line` stands beside the label and not under it. For a line as short as a number. */
  inline?: boolean;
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
