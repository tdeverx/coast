import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { useRow } from '../layout/row.svelte';
import { pointed } from '../materials/pointed';

let many = 0;
/**
 * For what stands in a row of `Card`s and is none itself, like a `Guide` or a `Deck`: whether the pointer or the keyboard is on it, and whether it steps back because they are on another one.
 * `silent` is for what stands round a card, like a `Rank`: the card tells the row, and this only steps back with the rest. Call it while the piece is being made.
 */
export function useNearby(onpoint?: () => ((is: boolean) => void) | undefined, silent = false) {
  const id = `nearby ${++many}`, row = useRow();
  let over = $state(false), at = $state(false);
  const near = $derived(over || at), aside = $derived(row?.at !== undefined && row.at !== id && !near);
  $effect(() => { const is = near; untrack(() => { onpoint?.()?.(is); if (!silent) row?.point(id, is); }); });
  $effect(() => () => { if (!silent) row?.point(id, false); });
  const watch: Attachment<HTMLElement> = (node) => {
    const stop = pointed(node, (is) => { over = is; }), off = new AbortController(), { signal } = off;
    node.addEventListener('focusin', (event) => { at = (event.target as Element).matches(':focus-visible'); }, { signal });
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) at = false; }), { signal });
    return () => { stop(); off.abort(); };
  };
  return { watch, get near() { return near; }, get aside() { return aside; } };
}
