export type Rect = { x: number; y: number; wide: number; high: number };
export type ComicPage = { art: string; wide: number; high: number; /** x, y, wide and high of each, in the order they are read. */ panels: [number, number, number, number][] };
/** by hand: between two pages on the table, in the px of a page */
const BESIDE = 200;
/** Every panel of every page, where it lies on the table, and where its page begins. */
export function stepsOf(pages: ComicPage[]): { page: number; left: number; place: Rect }[] {
  let left = 0;
  return pages.flatMap(({ wide, high, panels }, page) => {
    const from = left;
    left += wide + BESIDE;
    return (panels.length ? panels : [[0, 0, wide, high] as const]).map(([x, y, w, h]) => ({ page, left: from, place: { x: from + x, y, wide: w, high: h } }));
  });
}
/** How large the table is drawn, and where, so all of this is in the middle of the view. */
export function fitted(rect: Rect, view: { wide: number; high: number; /** Kept free at the top and the foot. */ free?: number }) {
  const scale = Math.min(view.wide / rect.wide, (view.high - 2 * (view.free ?? 0)) / rect.high);
  return { scale, x: view.wide / 2 - (rect.x + rect.wide / 2) * scale, y: view.high / 2 - (rect.y + rect.high / 2) * scale };
}
/** Everything but this, as a `clip-path`. */
export function holeIn({ x, y, wide, high }: Rect, view: { wide: number; high: number }) {
  const at = (...points: number[][]) => points.map(([x, y]) => `${x!.toFixed(1)}px ${y!.toFixed(1)}px`).join(', ');
  return `polygon(evenodd, ${at([0, 0], [view.wide, 0], [view.wide, view.high], [0, view.high], [0, 0], [x, y], [x + wide, y], [x + wide, y + high], [x, y + high], [x, y])})`;
}
