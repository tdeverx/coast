<!-- Concept piece, not in the kit: 1. The words are the card. It is made of its own artwork out of focus, with the poster at one end. -->
<script lang="ts">
  import { Avatar, Blurred, Text } from '../../../coastal';
  import { useNearby } from '../../../coastal/elements/nearby.svelte';
  import * as pool from '../../row-styles/pool';
  import { still, wait, type Review } from '../said';
  import Stars from './Stars.svelte';
  let { one, onclick }: { one: Review; onclick: () => void } = $props();
  const here = useNearby();
</script>

<button type="button" data-corner class:aside={here.aside} {onclick} {@attach here.watch}>
  <span class="ground"><Blurred art={still(one.title)} /></span>
  <img src={pool.tallOf(one.title)} alt={one.title.name} draggable="false" />
  <span class="says">
    <Stars stars={one.stars} />
    <span class="words">{#if one.words}<Text role="title">{one.words}</Text>{:else}<Text quiet>{wait}</Text>{/if}</span>
    <span class="who"><Avatar {...one.from} /><Text lines={1}>{one.from.name}</Text></span>
  </span>
</button>

<style>
  button { --corner: var(--radius); --side: var(--size-card); position: relative; display: flex; flex: none; width: min(var(--width-read), var(--width-page)); height: var(--size-card); padding: var(--space-nest); overflow: hidden; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  .ground { position: absolute; inset: 0; }
  .ground::after { content: ''; position: absolute; inset: 0; background: var(--fill-shade); transition: background var(--motion); }
  button:is(:hover, :focus-visible) .ground::after { background: color-mix(in srgb, var(--canvas) var(--opacity-off), transparent); }
  .aside .ground::after { background: color-mix(in srgb, var(--canvas) var(--opacity-rest), transparent); }
  img { position: relative; height: 100%; aspect-ratio: var(--shape-poster); object-fit: cover; border-radius: calc(var(--radius) - var(--space-nest)); }
  .says { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-gap); padding: var(--space-nest) var(--space-gap); }
  .words { flex: 1; min-height: 0; overflow: hidden; text-wrap: pretty; }
  .who { --outer-height: var(--size-control-small); display: flex; align-items: center; gap: var(--space-nest); }
</style>
