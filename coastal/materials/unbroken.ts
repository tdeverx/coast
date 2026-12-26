import type { Attachment } from 'svelte/attachments';

/** A picture that does not load counts as none: it is not there to see, and never the browser's broken picture. One that loads after all is back. */
export const unbroken: Attachment<HTMLImageElement> = (node) => {
  const stop = new AbortController(), { signal } = stop;
  node.addEventListener('error', () => { node.style.visibility = 'hidden'; }, { signal });
  node.addEventListener('load', () => { node.style.visibility = ''; }, { signal });
  if (node.complete && node.currentSrc && !node.naturalWidth) node.style.visibility = 'hidden';
  return () => stop.abort();
};
