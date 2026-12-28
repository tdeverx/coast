import { getContext, setContext } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { MARKED } from './grey';
import { useMotion } from './linked.svelte';

const KEY = Symbol('colours');

/**
 * What is in black and white gets its colours back while `near` says so, and loses them again. They come with the glass that comes over it and as softly, on refocus, and turned round halfway they go back from there.
 * Attach what it gives to what holds the pictures: not to anything round the glass over them, which would keep the old picture. What stands in a piece that says so has its colours too.
 * `hear` is told how much of them is there, for what draws its pictures itself. Call it while the piece is being made.
 */
export function useColours(near: () => boolean, hear?: (share: number) => void): Attachment<HTMLElement> {
  const round = getContext<(() => boolean) | undefined>(KEY), { share } = useMotion(), is = () => near() || !!round?.();
  setContext(KEY, is);
  return (node) => share('--colours', () => is() && (!!hear || !!node.querySelector(MARKED)), 'refocus', {
    // On its way it is taken along step by step. The fade is for a switch that is thrown, and would come after each of them.
    hear: (now) => { if (now) node.style.setProperty('--fades', '0s'); else node.style.removeProperty('--fades'); hear?.(now); },
  })(node);
}
