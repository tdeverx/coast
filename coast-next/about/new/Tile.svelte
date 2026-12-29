<!-- Concept piece, not in the kit: 3. A card in a row, as high and on the same fill as the review cards. The story is a wide one, each fact one of its own. -->
<script lang="ts">
  import { Icon, Text } from '../../../coastal';
  import { useNearby } from '../../../coastal/elements/nearby.svelte';
  import type { Fact } from '../facts';
  import Values from './Values.svelte';
  let { story, fact }: { story?: string; fact?: Fact } = $props();
  const here = useNearby();
</script>

<div class="tile" data-corner class:wide={!!story} class:aside={here.aside} {@attach here.watch}>
  {#if story}<Text as="p" role="read">{story}</Text>
  {:else if fact}<span class="top"><Icon name={fact.icon} /><Text quiet>{fact.label}</Text></span><div><Values {fact} role="title" />{#if fact.line}<Text role="small" quiet>{fact.line}</Text>{/if}</div>{/if}
</div>

<style>
  .tile { --corner: var(--radius); --side: var(--size-card); display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-nest); box-sizing: border-box; width: calc(0.75 * var(--size-card)); height: calc(0.75 * var(--size-card)); padding: var(--space-gap); background: var(--fill-quiet); transition: opacity var(--motion); }
  .wide { width: min(var(--width-read), var(--width-page)); }
  .aside { opacity: var(--opacity-rest); }
  .top { display: flex; align-items: center; gap: var(--space-nest); }
</style>
