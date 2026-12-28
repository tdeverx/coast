<!-- Seven days beside each other, each under its number, which is a window into what is on. Where there is no room for seven the days with something on stand below each other. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { screen } from '../tokens/screen';
  import Cutout from './Cutout.svelte';
  import Text from './Text.svelte';
  let { month, art, days, children }: {
    /** The month that begins here, said large above them. */
    month?: string;
    /** What shows through its name. */
    art?: string;
    /** `name` is its weekday. A `free` one has nothing on and steps back. */
    days: { id: string; name: string; number: number; art?: string; free?: boolean }[];
    /** What is on that day: wide `Card`s with their `caption`. They take the width there is. */
    children: Snippet<[id: string]>;
  } = $props();
</script>

<div class="part">
  {#if month}<h2><Cutout large text={month} {art} /></h2>{/if}
  <div class="week" class:narrow={screen.narrow}>{#each days as { id, name, number, art, free } (id)}{#if !free || !screen.narrow}
    <div class="day" class:free><div class="head"><Text role="small" quiet lines={1}>{name}</Text><span class="date"><Cutout as="number" text={String(number)} {art} aside={free} /></span></div>{#if !free}<div class="on">{@render children(id)}</div>{/if}</div>
  {/if}{/each}</div>
</div>

<style>
  .part { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  h2 { margin: 0; font: inherit; }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-gap); }
  .day { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-gap); }
  .head { display: grid; align-content: start; gap: var(--space-nest); }
  .date { display: block; height: calc(var(--size-card) / 3); } /* by hand: a third of a card, so the day stays smaller than what is on it */
  .on { container-type: inline-size; display: grid; gap: var(--space-gap); }
  .on > :global(*) { --outer-card: calc(100cqw / (var(--shape-wide))); } /* a wide card as wide as its day */
  .narrow { grid-template-columns: minmax(0, 1fr); row-gap: var(--space-section); }
  .narrow > .day { grid-template-columns: calc(var(--size-card) / 2) minmax(0, 1fr); } /* by hand: room for two digits */
</style>
