// What Coast knows about the cards of a page, for as long as the page is there, and only what whoever looks may know.
import { page } from '$app/state';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { Known, fits } from './known.svelte';

/** Call it while the page is being made. */
export function knowing() {
  // As plain answers: the session check every minute brings new data that says the same, and nothing is asked for again because of it.
  const friends = $derived(!!page.data.capabilities?.social), taste = $derived(fits(page.data));
  const known = new Known(() => ({ friends, taste, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  return known;
}
