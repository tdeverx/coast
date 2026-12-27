import type { Snippet } from 'svelte';
import type { Face } from './note';
import type { IconName } from './Icon.svelte';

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
  /** The icon says enough: never the words, or only when there is no room for them. */
  bare?: boolean | 'tight';
  /** Fills the icon in, where it can be, like a star. */
  on?: boolean;
  tone?: 'success' | 'warning' | 'info' | 'danger';
  /** Who it is about, in place of the icon and the words. The first two are shown, the rest are counted. */
  faces?: Face[];
  /** While the card is `slim` it is as large as anything else to press, for the one that is a button before it is a badge, like whether you have seen this episode. Open, it is as small as every badge. */
  large?: boolean;
  /** Only there while the card is pointed at: what could be done, and says nothing about it now. */
  asks?: boolean;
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

/** The same without the corners at the foot, where the name stands. What was there comes after what is above it. */
export const raised = (where: Corners): Corners => ({ 'top-left': [...(where['top-left'] ?? []), ...(where['bottom-left'] ?? [])], 'top-right': [...(where['top-right'] ?? []), ...(where['bottom-right'] ?? [])] });

/** Gives a corner these badges. A badge stands in one corner, so it leaves the one it was in. */
export function moved(where: Corners, corner: Corner, ids: readonly string[]): Corners {
  return Object.fromEntries(corners.map((one) => [one, one === corner ? [...ids] : (where[one] ?? []).filter((id) => !ids.includes(id))]));
}
