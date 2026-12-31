import type { Attachment } from 'svelte/attachments';
import { useMotion } from '../materials/linked.svelte';

/** A part steps back while another one is pointed at, as far and in the same time as a card in a row does. */
export function useAside() {
  const { share } = useMotion();
  return (there: () => boolean) => share('--aside', there, 'refocus', { little: true }) as Attachment<Element>;
}
