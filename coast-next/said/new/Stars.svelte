<!-- Concept piece, not in the kit: the stars someone gave, only to be seen. The gold ones of a `Rating`, small. -->
<script lang="ts">
  import { Icon } from '../../../coastal';
  import { starsOf } from '../said';
  let { stars }: { stars: number } = $props();
</script>

<span role="img" aria-label={starsOf(stars)}>{#each { length: Math.ceil(stars) } as _, i (i)}<i class:half={stars - i < 1}><Icon name="star" size="small" on tone="warning" /></i>{/each}</span>

<style>
  span { display: flex; gap: var(--space-tight); }
  i { display: block; }
  .half { clip-path: inset(0 50% 0 0); }
</style>
