/**
 * Coast: how close two shapes have to be to melt into each other, apart from the renderer, so that a group can tell
 * whether there is anything for it to draw.
 */
import type { Rect } from "../protocol";

/** Merging, in CSS px: shapes start melting 7.33 px apart and fully merge at a 24 px radius. */
const MERGE_START_GAP = 7.33;
export const MERGE_MAX_RADIUS = 24;

/** From how far apart two that melt by at most `largest` do so at all. Smaller merges start closer. */
export const meltsFrom = (largest: number) => (MERGE_START_GAP * largest) / MERGE_MAX_RADIUS;

/** How far apart two boxes are, below 0 where they overlap. */
export function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)) - (a.width + b.width) / 2;
  const dy = Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) - (a.height + b.height) / 2;
  return Math.max(dx, dy);
}

/** Whether any two of these change each other's shape. While none do, each looks as it does by itself. */
export const anyMelts = (shapes: readonly { readonly rect: Rect; readonly merge: number }[]): boolean =>
  shapes.some((a, at) => shapes.some((b, other) => {
    const largest = Math.min(a.merge, b.merge);
    return other > at && largest > 0 && gapBetween(a.rect, b.rect) < meltsFrom(largest);
  }));
