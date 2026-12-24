<!-- One thing gives way to the next in the same place. Halfway, both are there. -->
<script lang="ts" generics="T">
  import { tick, untrack, type Snippet } from 'svelte';
  import { useMotion } from './linked.svelte';
  let { id, what, by = 'focus', fit = false, children }: {
    /** Which one it is. Another one swaps, the same one only changes. Without one there is nothing. */
    id: string | undefined;
    /** What is handed to `children`. */
    what: T | undefined;
    /** Comes into focus, on refocus, or fades, on `--motion`. Focus is only for what no glass stands over. */
    by?: 'focus' | 'fade';
    /** As big as what is in it, and it moves from one size to the next the way glass splits and joins. The glass round it goes along. */
    fit?: boolean;
    /** Draws it, and hears whether it is still the one that counts. */
    children: Snippet<[what: T, here: boolean]>;
  } = $props();
  const motion = useMotion();
  let size = $state.raw<{ wide: number; high: number }>();
  /** Only the one that counts says how big it is, not the one that leaves. */
  const measure = (here: () => boolean) => (node: HTMLElement) => {
    if (!fit || !here()) return;
    const watch = new ResizeObserver(() => { if (node.offsetWidth !== size?.wide || node.offsetHeight !== size.high) size = { wide: node.offsetWidth, high: node.offsetHeight }; });
    watch.observe(node);
    return () => watch.disconnect();
  };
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

<div class="swap" class:fit bind:this={element} {@attach motion.size(() => size)}>
  {#each slots as slot, i (i)}<div class="slot" inert={!slot.here} {@attach measure(() => slot.here)} {@attach motion[by](() => slot.here)}>{#if slot.what !== undefined}{@render children(slot.what, slot.here)}{/if}</div>{/each}
</div>

<style>
  .swap { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); width: 100%; height: 100%; }
  .fit { --wide: 0px; --high: 0px; position: relative; display: block; width: var(--wide); height: var(--high); clip-path: inset(calc(-1 * var(--space-nest))); }
  .fit > .slot { position: absolute; inset: 0 auto auto 0; width: max-content; }
  .slot { grid-area: 1 / 1; min-width: 0; opacity: 0; visibility: hidden; }
</style>
