// The pages of Backstage and most of what they know are only fetched by whoever opens it, which is few people.
import type Inside from './Inside.svelte';
import type { Running } from './running.svelte';

let there = $state.raw<typeof Inside>();
/** The page, once it is here. */
export const inside = () => there;
export function bring(running: Running) {
  if (there && running.rest) return;
  void Promise.all([import('./Inside.svelte'), import('./rest.svelte')]).then(([{ default: Inside }, { Rest }]) => { running.rest ??= new Rest(); there = Inside; }, () => { /* A page that is opened asks again. */ });
}
