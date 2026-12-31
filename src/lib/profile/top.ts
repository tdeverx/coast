import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** Dates belong to the release. Artwork and menu state belong to the reader. */
export type ProfileRows = {
  upcoming: { item: ShelfItem; date: string }[];
  /** What they are most into, the first of each kind first. It goes by their stars and by what they came back to. */
  best: ShelfItem[];
  both: ShelfItem[];
  apart: ShelfItem[];
  fresh: ShelfItem[];
};

export const backgrounds = ['picture', 'wall', 'glow'] as const;
export type ProfileLook = {
  as: typeof backgrounds[number];
  since: boolean;
  friends: boolean;
  now: boolean;
};
export const firstLook: ProfileLook = { as: 'picture', since: true, friends: true, now: true };

export const shared = ['activity', 'progress', 'ratings', 'insights'] as const;
export type Shares = Record<typeof shared[number], string[]> & {
  /** Every kind of media they use shows how far they are. */
  whole: boolean;
};

/** The switches and the picture picker belong to the owner. Other people get only what is shown. */
export type ProfileTop = {
  username: string; closed: true; since?: string;
  /** A managed profile outside the hours its home gave it, by the name it has there. */
  resting?: string;
  /** They already asked to see it, not long ago. */
  asked?: boolean;
} | {
  username: string;
  closed: false;
  id: string;
  mine: boolean;
  name: string;
  avatar: string | null;
  story: string;
  as: ProfileLook['as'];
  picture?: ShelfItem;
  since?: string;
  friends?: number;
  now: boolean;
  friend: boolean;
  /** A managed profile. It has no history, comments or parties, and no privacy settings: its home decides. */
  home?: true;
  canCompare: boolean;
  favourites: ShelfItem[];
  edit?: ProfileLook;
  /** Only for the owner who looks as a friend does: which kinds of media each part shares. */
  shares?: Shares;
};
