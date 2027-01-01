<!-- What they finished together, each with what everyone gave it between them. -->
<script lang="ts">
  import { Rank, Section } from '../../coastal';
  import { mean, month, wideOf, type Club } from './club.svelte';
  import Thing from './Thing.svelte';
  let { club }: { club: Club } = $props();
</script>

{#if club.done.length}
  <Section title="Finished together">{#each club.done as one (one.title.id)}<Rank place={mean(one.stars)} label={month(-one.ago)} art={wideOf(one.title)}><Thing of={one.title} tall line={`${one.by} picked it`} /></Rank>{/each}</Section>
{/if}
