// The one row of stats on the page of anything. Its numbers are asked for as it comes near. No looks in here.
import { untrack } from 'svelte';
import { page } from '$app/state';
import type { Stats } from '#lib/stats/model.js';
import { Asked } from '../makers/asked.svelte';
import type { Hands, Spec } from '../page/sheet';
import type { Drawing } from './pictures';
import type { Crowd } from './says';

/** `of`: what it is about, once that is known. `drawn`: what there is to draw of the answer. Whoever has no account of their own does not get it. */
export function stats(hands: Hands, of: () => string | undefined, drawn: (stats: Stats, crowd: Crowd) => Drawing[], also?: () => Promise<unknown> | undefined) {
  let asked = $state.raw<{ id: string; numbers: Asked<Stats> }>();
  const here = () => (hands.can.all ? of() : undefined), numbers = $derived(asked && asked.id === here() ? asked.numbers : undefined), answer = $derived(numbers?.answer);
  let near = $state(false);
  const load = () => { const id = here(); if (!id) return; if (asked?.id !== id) { asked?.numbers.stop(); asked = { id, numbers: new Asked<Stats>(`stats/${id}`) }; } return asked.numbers.once(); };
  const ask = () => { near = true; return Promise.all([load(), also?.()]); };
  // Another one came up to the top, or something about this one changed.
  $effect(() => { const id = here(); if (near && id) untrack(() => void load()); });
  let seen: string | undefined;
  $effect(() => { const now = `${hands.revision} ${hands.socialRevision}`; untrack(() => { if (seen !== undefined && seen !== now) void asked?.numbers.load(true); seen = now; }); });
  $effect(() => () => untrack(() => asked?.numbers.stop()));
  const drawings = $derived(answer ? drawn(answer, { me: { name: 'You', art: (page.data as { user?: { settings?: { profile?: { avatar?: string } } } }).user?.settings?.profile?.avatar }, people: answer.people }) : []);
  return { get row(): Spec { return { key: 'stats', as: 'stats', ask, drawings }; } };
}
