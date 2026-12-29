<!-- The cards of one letter, or of one row, in the shape of what they stand in. -->
<script lang="ts">
  import * as pool from '../row-styles/pool';
  import Title from '../card/Title.svelte';
  import { useCore } from '../core/core.svelte';
  import { entryOf } from '../core/library';
  import Work from '../core/Work.svelte';
  let { ids }: { ids: string[] } = $props();
  const core = useCore();
</script>

{#each ids as id (id)}{@const one = entryOf(id, '')}
  {#if 'work' in one}<Work work={one.work} onopen={() => {}} />{:else if 'title' in one}<Title title={pool.card(one.title, pool.factsOf(one.title))} kind={one.title.kind === 'show' ? 'series' : 'film'} caption picks={core.picks} onopen={() => {}} />{/if}
{/each}
