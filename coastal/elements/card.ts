import type { Snippet } from 'svelte';
import type { Face } from './note';
import type { IconName } from './Icon.svelte';
import type { SignOf } from './sign-of';

/**
 * How a card answers, and how it says that it is picked or how far along it is. The card and its options are the same in all of them.
 * `lift` is today's. `edge`: the inner border of the old card. `track`: that border fills as you go. `frame`: the picture lets go of its edge.
 * `glass`: a sheet of glass comes over it. `spot`: the others step back. `stage`: both at once. `glide`: both, with one sheet for the whole row that goes from card to card, see `Section`.
 * `lens`: a round glass follows the pointer over it, and all else goes darker. `frost`: the others go under frosted glass. `plate`: it stands on a plate with its name. `cut`: what it says stands in a bite out of its corner.
 */
export const lookNames = ['lift', 'edge', 'track', 'frame', 'glass', 'spot', 'stage', 'glide', 'lens', 'frost', 'plate', 'cut'] as const;
export type LookName = (typeof lookNames)[number];
/** Those that show how far along it is themselves, so no badge has to. */
export const shows = (look: LookName) => look === 'track' || look === 'frame' || look === 'plate' || look === 'cut';

/**
 * How the pictures in a list get along. `frame`: all have the same wide frame. A title with a wide picture fills it, any other stands whole in it, on its own colours. `fill`: the same, but a cover without a wide picture is cut to fill it.
 * `even`: each keeps its shape, and is as large as the next. `own`: each is as high as the row and its name starts where it ends, for a list with one shape in it.
 */
export const fitNames = ['frame', 'fill', 'even', 'own'] as const;
export type FitName = (typeof fitNames)[number];

export const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type Corner = (typeof corners)[number];

/**
 * One thing worth knowing about a title before it is opened. It says something that is different for this person, or
 * now, like how far they got. What is always true of a title, like its year, is no badge: it goes in the line under the card.
 * Leave a badge out when there is nothing to say.
 */
export type CardBadge = {
  /** Its name in `Corners`. */
  id: string;
  /** What it says. With only an icon or faces to show, a screen reader still says it. */
  label: string;
  icon?: IconName;
  /** An icon that shows how much, how far or when, in place of the plain one. See `Sign`. */
  sign?: SignOf;
  /** The icon says enough: never the words, or only when there is no room for them. */
  bare?: boolean | 'tight';
  /** Fills the icon in, where it can be, like a star. */
  on?: boolean;
  tone?: 'success' | 'warning' | 'info' | 'danger';
  /** Who it is about, in place of the icon and the words. The first two are shown, the rest are counted. */
  faces?: Face[];
  /** Light keeps passing through it, for the few that stand out. */
  lit?: boolean;
  /** The colour of that light, like one out of the picture. */
  colour?: string;
  /** `Cell`s for what is behind it. It then answers the pointer and the hand like any button. */
  menu?: Snippet;
  /** In place of a `menu`, for what is elsewhere. */
  onclick?: () => void;
};

/** Which badges may stand in which corner. A corner shows the first one in its list that has something to say. */
export type Corners = Partial<Record<Corner, readonly string[]>>;

/** What each corner shows. A badge that is in two lists is shown once. */
export function placed(badges: readonly CardBadge[], where: Corners): Partial<Record<Corner, CardBadge>> {
  const shown: Partial<Record<Corner, CardBadge>> = {}, used = new Set<string>();
  for (const corner of corners) {
    const badge = where[corner]?.map((id) => badges.find((one) => one.id === id)).find((one) => one && !used.has(one.id));
    if (badge) { shown[corner] = badge; used.add(badge.id); }
  }
  return shown;
}

/** Gives a corner these badges. A badge stands in one corner, so it leaves the one it was in. */
export function moved(where: Corners, corner: Corner, ids: readonly string[]): Corners {
  return Object.fromEntries(corners.map((one) => [one, one === corner ? [...ids] : (where[one] ?? []).filter((id) => !ids.includes(id))]));
}
