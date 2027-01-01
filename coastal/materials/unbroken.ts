import type { Attachment } from 'svelte/attachments';
import { again, missed } from '../elements/missing';
import { softened } from './softer';

/** A picture that does not load counts as none: it is not there to see, and never the browser's broken picture. One that loads after all is back, and the first time it fails it is asked for once more after a moment. One that takes a moment is there in a smaller size first, see `softened`. */
export const unbroken: Attachment<HTMLImageElement> = (node) => {
  const stop = new AbortController(), { signal } = stop;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fail = () => {
    node.style.visibility = 'hidden';
    clearTimeout(timer);
    const src = node.getAttribute('src');
    if (!src) return;
    missed(src);
    const wait = again([src]);
    if (wait !== undefined) timer = setTimeout(() => { if (node.getAttribute('src') === src) node.src = src; }, wait);
  };
  node.addEventListener('error', fail, { signal });
  node.addEventListener('load', () => { clearTimeout(timer); node.style.visibility = ''; }, { signal });
  if (node.complete && node.currentSrc && !node.naturalWidth) fail();
  const soft = softened(node);
  return () => { stop.abort(); clearTimeout(timer); soft?.(); };
};
