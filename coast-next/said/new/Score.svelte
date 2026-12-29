<!-- Concept piece, not in the kit: 3 on a title's own page. One number for everyone who said something in the same place, and the best of their words beside it. -->
<script lang="ts">
  import { Avatar, Cutout, Text } from '../../../coastal';
  import { useNearby } from '../../../coastal/elements/nearby.svelte';
  import { wait, type Review } from '../said';
  let { score, from, one, onclick }: { score: string; from: string; one: Review; onclick: () => void } = $props();
  const here = useNearby();
</script>

<button type="button" class:aside={here.aside} {onclick} {@attach here.watch}>
  <span class="score"><Text>{from}</Text><span class="number"><Cutout text={score} as="number" /></span></span>
  <span class="says"><Text role="title" lines={3}>{one.words ?? wait}</Text><span class="who"><Avatar {...one.from} /><Text lines={1}>{one.from.name}</Text></span></span>
</button>

<style>
  button { display: flex; flex: none; align-items: end; gap: var(--space-edge); padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; transition: opacity var(--motion); }
  .aside { opacity: var(--opacity-rest); }
  .score { display: grid; gap: var(--space-nest); }
  .number { display: block; height: var(--height-rows); }
  .says { display: grid; align-content: space-between; gap: var(--space-nest); width: var(--size-panel); height: var(--height-rows); }
  .who { --outer-height: var(--size-control-small); display: flex; align-items: center; gap: var(--space-nest); }
</style>
