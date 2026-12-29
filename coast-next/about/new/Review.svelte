<!-- Concept piece, not in the kit: a stand-in for the review card that is being built, only here to see About next to it. -->
<script lang="ts">
  import { Icon, Text } from '../../../coastal';
  let { one }: { one: { from: string; stars: number; words: string } } = $props();
</script>

<div class="review" data-corner><span role="img" aria-label={`${one.stars} stars`}>{#each { length: Math.ceil(one.stars) } as _, i (i)}<i class:half={one.stars - i < 1}><Icon name="star" size="small" on tone="warning" /></i>{/each}</span><Text role="title" lines={3}>{one.words}</Text><Text>{one.from}</Text></div>

<style>
  .review { --corner: var(--radius); --side: var(--size-card); display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; width: var(--size-panel); height: calc(0.75 * var(--size-card)); padding: var(--space-gap); background: var(--fill-quiet); }
  span { display: flex; gap: var(--space-tight); }
  i { display: block; }
  .half { clip-path: inset(0 50% 0 0); }
</style>
