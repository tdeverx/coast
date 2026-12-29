<!-- Concept piece, not in the kit: what someone gave, only to be seen. The gold stars of a `Rating`, small, or whether they recommend it, for a service without stars. -->
<script lang="ts">
  import { Icon, Text } from '../../../coastal';
  import { gave, type Review } from '../said';
  let { one }: { one: Review } = $props();
  const { stars, yes } = $derived(one);
</script>

{#if yes === undefined}
  <span role="img" aria-label={gave(one)}>{#each { length: Math.ceil(stars) } as _, i (i)}<i class:half={stars - i < 1}><Icon name="star" size="small" on tone="warning" /></i>{/each}</span>
{:else}
  <span class="says"><Icon name={yes ? 'check' : 'close'} size="small" tone={yes ? 'success' : 'danger'} /><Text>{gave(one)}</Text></span>
{/if}

<style>
  span { display: flex; gap: var(--space-tight); }
  .says { align-items: center; gap: var(--space-nest); }
  i { display: block; }
  .half { clip-path: inset(0 50% 0 0); }
</style>
