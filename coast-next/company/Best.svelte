<!-- What someone loves most of one type: the first of it large, the others as lines beside it. -->
<script lang="ts">
  import { Rank, Section } from '../../coastal';
  import type { Thing } from './data';
  import One from './One.svelte';
  let { title, things }: { title: string; things: Thing[] } = $props();
</script>

<Section {title} size="large" high={4} steps>
  <Rank as="step" spans><One one={things[0]!} large /></Rank>
  {#each things.slice(1) as one, i (one.id)}<Rank as="line" place={i + 2}><One {one} side /></Rank>{/each}
</Section>
