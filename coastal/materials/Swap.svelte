<!-- One thing gives way to the next in the same place. Halfway, both are there. -->
<script lang="ts" generics="T">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMotion } from './linked.svelte';
  let { id, what, by = 'focus', children }: {
    /** Which one it is. Another one swaps, the same one only changes. Without one there is nothing. */
    id: string | undefined;
    /** What is handed to `children`. */
    what: T | undefined;
    /** Comes into focus, on refocus, or fades, on `--motion`. Focus is only for what no glass stands over. */
    by?: 'focus' | 'fade';
    /** Draws it, and hears whether it is still the one that counts. */
    children: Snippet<[what: T, here: boolean]>;
  } = $props();
  const motion = useMotion();
  // Two places that take turns, so the one that leaves keeps what it said until it is out of sight.
  let slots = $state.raw<{ what?: T; here: boolean }[]>([{ here: false }, { here: false }]);
  let turn = 0, last: string | undefined, element = $state<HTMLDivElement>();

  $effect.pre(() => {
    const next = id, item = what;
    untrack(() => {
      const swaps = next !== last, had = swaps && !!element?.contains(document.activeElement);
      if (swaps && next !== undefined) turn = 1 - turn;
      last = next;
      const mine = turn;
      slots = slots.map((slot, i) => (i !== mine ? { ...slot, here: false } : next === undefined ? { ...slot, here: false } : { what: item, here: true }));
      // Whoever got here with the keyboard stays here.
      if (had && next !== undefined) void tick().then(() => element?.children[mine].querySelector<HTMLElement>('button, a')?.focus());
    });
  });
</script>

<div class="swap" bind:this={element}>
  {#each slots as slot, i (i)}<div class="slot" inert={!slot.here} {@attach motion[by](() => slot.here)}>{#if slot.what !== undefined}{@render children(slot.what, slot.here)}{/if}</div>{/each}
</div>

<style>
  .swap { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); width: 100%; height: 100%; }
  .slot { grid-area: 1 / 1; min-width: 0; opacity: 0; visibility: hidden; }
</style>
