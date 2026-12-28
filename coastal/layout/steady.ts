import { frames, type Link } from '../materials/linked.svelte';
import { waits } from '../tokens/hands';

/** A card that is pressed stays where it is, whatever comes, grows or goes above it because of that. Until it all rests, or someone scrolls. */
export function steady(link: Link, event: MouseEvent) {
  const column = event.currentTarget as HTMLElement;
  // By the way it came: what was pressed may be another piece by now, as a card that is picked for the first time.
  const card = event.composedPath().find((one): one is HTMLElement => one instanceof HTMLElement && one.classList.contains('card'));
  if (!card) return;
  const at = card.getBoundingClientRect().top, gone = new AbortController(), { signal } = gone;
  for (const by of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(by, () => gone.abort(), { signal, passive: true, capture: true });
  let moved = performance.now();
  frames(() => {
    if (signal.aborted || !card.isConnected || card.closest('[inert]') || performance.now() - moved > waits.settles) { gone.abort(); return false; }
    const off = card.getBoundingClientRect().top - at;
    // Less than a pixel is only rounding.
    if (Math.abs(off) >= 1) { moved = performance.now(); link.shift(column, off); }
    return true;
  });
}
