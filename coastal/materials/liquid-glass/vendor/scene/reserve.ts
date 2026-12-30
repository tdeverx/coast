/**
 * Coast: glass that is only held ready, like the lens a bar of choices keeps for a finger. Nothing of it is on the
 * screen, so what moves behind it need not be drawn with every picture: once, when the page has been still for a
 * moment, keeps it ready. The first shape it gets is drawn at once.
 */
export const RESERVE_AFTER_MS = 200;

interface Held {
  readonly options: { readonly body: boolean; readonly labelsInGlass: boolean; readonly unshown?: (() => number) | undefined };
  /** What it shows besides its body now, and what the last picture of it had. */
  readonly layers: { readonly size: number };
  readonly sentShapes: readonly unknown[] | null;
}

/** Whether nothing glass is on the screen, and nothing of it is still to be cleared from there. */
export function onlyHeld(surfaces: Iterable<Held>): boolean {
  for (const { options, layers, sentShapes } of surfaces) {
    if (options.unshown) continue;
    if (options.body || options.labelsInGlass || layers.size || sentShapes?.length) return false;
  }
  return true;
}
