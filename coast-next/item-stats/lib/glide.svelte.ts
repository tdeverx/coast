import { onDestroy, untrack } from 'svelte';
import { useLink } from '../../../coastal/materials/linked.svelte';

/** Numbers that go to what they should be on a spring, in step with the glass. */
export function useGlide(want: () => number[]) {
  const link = useLink(); let now = $state.raw(untrack(want)), stop = () => {}, pace: number[] = [];
  $effect(() => { const to = want(); untrack(() => {
    stop(); if (link.still) { now = to; return; }
    now = to.map((n, i) => now[i] ?? n); pace = to.map((_, i) => pace[i] ?? 0);
    stop = link.run((dt) => { const t = Math.min(dt, 0.032); let on = false; now = now.map((n, i) => { pace[i]! += ((to[i]! - n) * 146 - pace[i]! * 21) * t; const next = n + pace[i]! * t; if (Math.abs(to[i]! - next) < 0.01 && Math.abs(pace[i]!) < 0.05) return to[i]!; on = true; return next; }); return on; });
  }); });
  onDestroy(() => stop());
  return { get now() { return now; } };
}
