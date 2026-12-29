<!-- Concept piece, not in the kit: 10. One line for each thing said: who, the words, and at the end where it was. -->
<script lang="ts">
  import { Avatar, Text } from '../../../coastal';
  import { useNearby } from '../../../coastal/elements/nearby.svelte';
  import { type Face } from '../../../coastal';
  let { from, text, place, art, onclick }: { from: Face; text: string; place: string; /** Left out on its own page. */ art?: string; onclick: () => void } = $props();
  const here = useNearby();
</script>

<button type="button" data-corner class:short={!art} class:aside={here.aside} {onclick} {@attach here.watch}>
  <Avatar {...from} /><span class="words"><Text lines={3}>{text}</Text><Text quiet lines={1}>{place}</Text></span>{#if art}<img src={art} alt="" draggable="false" />{/if}
</button>

<style>
  button { --corner: var(--radius); --side: var(--height-rows); --outer-height: var(--size-control); display: flex; align-items: center; gap: var(--space-gap); width: 100%; height: var(--height-rows); padding: var(--space-nest); padding-inline-start: var(--space-gap); border: 0; background: var(--fill-quiet); color: inherit; font: inherit; text-align: start; cursor: pointer; transition: background var(--motion), opacity var(--motion); }
  button:is(:hover, :focus-visible) { background: var(--fill-ahead); }
  .aside { opacity: var(--opacity-rest); }
  .words { flex: 1; min-width: 0; display: grid; gap: var(--space-tight); }
  img { height: 100%; aspect-ratio: var(--shape-wide); object-fit: cover; border-radius: calc(var(--radius) - var(--space-nest)); }
  .short { --side: var(--height-row); height: auto; min-height: var(--height-row); padding: var(--space-gap); }
</style>
