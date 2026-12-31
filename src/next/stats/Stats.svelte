<!-- What someone did with it, as pictures that take turns. Which of them is up is for whoever looks to choose. -->
<script lang="ts">
  import { Graph, Section, Segmented } from 'coastal';
  import type { Drawing } from './pictures';
  let { drawings, onnear }: { drawings: Drawing[]; onnear?: () => void } = $props();
  let chosen = $state<string>(), pace = $state<string>();
  const one = $derived(drawings.find(({ id }) => id === chosen) ?? drawings[0]!), speed = $derived(one.paces?.find(({ value }) => value === pace) ?? one.paces?.[0]);
</script>

{#snippet end()}<Segmented label="Stats" options={drawings.map(({ id, label }) => ({ value: id, label }))} bind:value={() => one.id, (id) => (chosen = id)} />{/snippet}
{#snippet foot()}<Segmented label="How many a day" options={one.paces!.map(({ value, label }) => ({ value, label }))} bind:value={() => speed!.value, (to) => (pace = to)} />{/snippet}
<Section title="Stats" list="whole" end={drawings.length > 1 ? end : undefined} {onnear}>
  <Graph name={one.label} form={speed?.form ?? one.form} foot={one.paces ? foot : undefined} />
</Section>
