<!-- Things in a line that slides under a mark that stands still. The one under the mark is chosen. Sideways, or up and down. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { hand, within } from './hand';
  let { many, value, onchange, gap, down = false, label, says, item }: { many: number; value: number; onchange: (at: number) => void; /** px from one to the next */ gap: number; down?: boolean; label: string; says?: (at: number) => string; item: Snippet<[at: number, on: boolean]> } = $props();
  const link = useLink();
  let at = $state(value), held = false, stop: (() => void) | undefined;
  $effect(() => { const to = value; if (!held && !stop) at = to; });
  const settle = () => { stop?.(); stop = link.run((dt) => { const to = within(Math.round(at), 0, many - 1), left = to - at; if (Math.abs(left) < 0.01) { at = to; stop = undefined; return false; } at += left * Math.min(1, dt * 14); return true; }); };
  const pull = hand(({ dx, dy, first, last }) => {
    if (first) { stop?.(); stop = undefined; held = true; }
    at = within(at - (down ? dy : dx) / gap, -0.4, many - 0.6);
    const near = within(Math.round(at), 0, many - 1);
    if (near !== value) onchange(near);
    if (last) { held = false; settle(); }
  });
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]; if (by) { event.preventDefault(); onchange(within(value + by, 0, many - 1)); } };
  // by hand: no more than this many to either side are drawn.
  const reach = 16;
  const shown = $derived(Array.from({ length: many }, (_, i) => i).filter((i) => Math.abs(i - at) <= reach));
</script>

<div class="tape" class:down role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={many - 1} aria-valuenow={value} aria-valuetext={says?.(value)} onkeydown={key} {@attach pull}>
  {#each shown as i (i)}<span class="one" class:on={i === value} style:--off="{(i - at) * gap}px">{@render item(i, i === value)}</span>{/each}
</div>

<style>
  .tape { position: relative; width: 100%; height: 100%; overflow: hidden; touch-action: pan-y; cursor: ew-resize; pointer-events: auto; -webkit-user-select: none; user-select: none; }
  .tape.down { touch-action: none; cursor: ns-resize; }
  .tape:focus-visible { outline: var(--size-line) solid var(--accent); outline-offset: calc(-1 * var(--size-line)); border-radius: var(--space-nest); }
  .one { position: absolute; left: 50%; top: 50%; translate: calc(-50% + var(--off)) -50%; display: grid; place-items: center; white-space: nowrap; }
  .down .one { translate: -50% calc(-50% + var(--off)); }
</style>
