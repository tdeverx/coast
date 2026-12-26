/**
 * How a page of an e-book is turned without a button: the arrow keys, a swipe, or a press on the page's left or right
 * third. A press in the middle, on a link or while words are marked does nothing, so reading and marking stay as they are.
 */
export type Turn = 'previous' | 'next';

export const turnOfKey = (key: string): Turn | undefined => key === 'ArrowLeft' ? 'previous' : key === 'ArrowRight' ? 'next' : undefined;

/** `from` and `to` are where the press began and ended across the page, `down` how far it moved along it. */
export function turnOfPress({ from, to, down, width }: { from: number; to: number; down: number; width: number }): Turn | undefined {
  const across = to - from;
  // A swipe goes with the page: pulling it left brings the next one.
  if (Math.abs(across) >= 40 && Math.abs(across) > Math.abs(down) * 1.5) return across < 0 ? 'next' : 'previous';
  if (Math.abs(across) > 8 || Math.abs(down) > 8 || width <= 0) return undefined;
  return to < width / 3 ? 'previous' : to > width * 2 / 3 ? 'next' : undefined;
}
