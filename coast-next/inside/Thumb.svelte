<!-- One part as the kit's own card in a row. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import Picture from './Picture.svelte';
  import { shortWords, stateWords, type Inside, type Place } from './data.svelte';
  let { inside, place, onopen }: { inside: Inside; place: Place; onopen: (from: HTMLElement) => void } = $props();
  let box = $state<HTMLElement>();
</script>

{#snippet picture()}<span class="box" data-corner data-shape={inside.shape} data-part={place.part.id} bind:this={box}><Picture {inside} part={place.part} /></span>{/snippet}
<Card name={place.part.name} {picture} shape={inside.shape} caption line="{shortWords(inside, place)}, {stateWords(inside, place.part).toLowerCase()}" onclick={() => onopen(box!)} />

<style>
  .box { --corner: var(--outer-corner, var(--radius)); --side: var(--size-card); position: relative; display: block; height: var(--outer-card, var(--size-card)); max-width: var(--width-page); aspect-ratio: var(--shape-wide); overflow: hidden; }
  .box[data-shape='square'] { aspect-ratio: var(--shape-square); }
  .box[data-shape='poster'] { aspect-ratio: var(--shape-poster); }
</style>
