import type { Attachment } from 'svelte/attachments';
import { waits } from '../tokens/hands';
import { unmarked } from './grey';
import { nearScreen } from './near';

/** Whoever uses the kit says here which smaller ones of a picture there are, the best first. Without it a picture only has itself. */
export const softer: { of?: (src: string) => readonly string[] } = {};

/**
 * What takes a moment to load is there in a smaller size first, and the picture itself takes its place without a jump.
 * One that comes at once asks for nothing else. The smaller ones lie behind it, so each is seen as soon as it is in.
 */
export const softened: Attachment<HTMLImageElement> = (node) => {
  if (!softer.of || (node.complete && node.naturalWidth)) return;
  const stop = new AbortController(), { signal } = stop;
  let wait: ReturnType<typeof setTimeout> | undefined, gone = () => {};
  const rest = () => { clearTimeout(wait); gone(); };
  // by hand: only once it can be drawn, or there is nothing there for a frame
  const clear = () => { rest(); void node.decode().catch(() => {}).then(() => { node.style.background = ''; }); };
  node.addEventListener('load', clear, { signal });
  gone = nearScreen(node, (near) => {
    clearTimeout(wait);
    if (!near) return;
    wait = setTimeout(() => {
      rest();
      const src = node.getAttribute('src');
      if (!src || (node.complete && node.naturalWidth)) return;
      const at = node.style.objectPosition || 'center';
      node.style.background = (softer.of?.(unmarked(src)) ?? []).map((one) => `url(${JSON.stringify(one)}) ${at} / cover no-repeat`).join(', ');
    }, waits.opens);
  });
  return () => { stop.abort(); rest(); };
};
