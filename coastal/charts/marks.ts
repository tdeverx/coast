import type { Attachment } from 'svelte/attachments';

const at = (event: Event) => { const mark = event.target instanceof Element && event.target.closest<HTMLElement>('[data-i]'); return mark ? Number(mark.dataset.i) : undefined; };
/** Which mark was pressed. */
export const markOf = at;

/**
 * Hears which mark of a chart a pointer is on: whatever in it says `data-i`. A mouse only has to point. A finger draws along it,
 * and only where `live` says so, since anywhere else it means to scroll or to press all of it.
 */
export const marks = (tell: (at: number | undefined) => void, live: () => boolean): Attachment<HTMLElement> => (node) => {
  const stop = new AbortController(), { signal } = stop;
  let last: number | undefined;
  const say = (now: number | undefined) => { if (now !== last) tell((last = now)); };
  /** A finger keeps the element it came down on, so what is under it is asked. */
  const under = ({ clientX, clientY }: PointerEvent) => { const mark = document.elementsFromPoint(clientX, clientY).map((one) => one.closest<HTMLElement>('[data-i]')).find((one) => one && node.contains(one)); return mark ? Number(mark.dataset.i) : undefined; };
  node.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') say(at(event)); else if (live()) say(under(event)); }, { signal });
  node.addEventListener('pointerdown', (event) => { if (event.pointerType !== 'mouse' && live()) say(at(event)); }, { signal });
  for (const name of ['pointerleave', 'pointercancel']) node.addEventListener(name, () => say(undefined), { signal });
  return () => stop.abort();
};
