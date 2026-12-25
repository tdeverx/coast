<!--
  The sheet of glass that goes from one card of a row to the next one someone points at, and takes its shape on the way. There it hands over to the glass of that card, which lies under its badges.
  `Section` places it with `glides`, a `Look` tells it where to go.
-->
<script lang="ts">
  import Surface from '../elements/Surface.svelte';
  import { useGlide, type Lying } from './gliding.svelte';
  import { useLink, useMotion } from './linked.svelte';
  const { follow, share } = useMotion(), link = useLink(), glide = useGlide();
  let host = $state<HTMLElement>(), trip = $state.raw<{ from: Box; to: Box }>(), off = $state(false), much = $state(1);
  type Box = { x: number; y: number; wide: number; high: number; curve: number };
  const boxOf = ({ node, round }: Lying): Box => {
    const row = host!.parentElement!, room = row.getBoundingClientRect(), box = node.getBoundingClientRect();
    // by hand: half as high is a circle
    return { x: box.left - room.left + row.scrollLeft, y: box.top - room.top, wide: box.width, high: box.height, curve: round ? box.height / 2 : parseFloat(getComputedStyle(row).getPropertyValue('--radius')) };
  };
  $effect(() => {
    const next = glide()?.trip;
    off = false; much = 1;
    trip = next && host && !link.still ? { from: boxOf(next.from), to: boxOf(next.to) } : undefined;
  });
  /** It lies where it came from first, and then it sets off. */
  const sets = () => link.run(() => { off = true; return false; });
  const at = $derived(off ? trip?.to : trip?.from);
</script>

<span class="host" bind:this={host} aria-hidden="true">
  {#key trip}{#if trip}
    <!-- by hand: whole for the first half of the way -->
    <span class="sheet" {@attach sets} {@attach follow('--x', () => at?.x, 'carry')} {@attach follow('--y', () => at?.y, 'carry')} {@attach follow('--wide', () => at?.wide, 'carry')} {@attach follow('--high', () => at?.high, 'carry')} {@attach follow('--curve', () => at?.curve, 'carry')}
      {@attach share('--here', () => !off, 'refocus', { hear: (now) => { much = Math.min(1, now * 2); }, gone: () => { trip = undefined; } })}>
      <Surface material="clear" size="panel" {much}><span class="high"></span></Surface>
    </span>
  {/if}{/key}
</span>

<style>
  .host { position: absolute; inset: 0 auto auto 0; pointer-events: none; }
  .sheet { --x: 0px; --y: 0px; --wide: 0px; --high: 0px; --curve: 0px; --outer-corner: var(--curve); position: absolute; left: var(--x); top: var(--y); width: var(--wide); }
  .high { display: block; height: calc(var(--high) - 2 * var(--space-gap)); }
  .sheet :global(.coastal-surface) { pointer-events: none; }
</style>
