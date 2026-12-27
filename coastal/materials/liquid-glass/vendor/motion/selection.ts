import type { Rect } from "../protocol";

/** UiUi TabBar::itemAtPosition gives the committed tab priority in overlapping frames. */
export function tabAt(slots: readonly Rect[], selected: number, x: number): number {
  const covers = (r: Rect) => x >= r.x && x < r.x + r.width;
  const current = slots[selected];
  return current && covers(current) ? selected : slots.findIndex(covers);
}
