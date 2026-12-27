<!-- One bar of glass with everyone in it. The clear glass goes from face to face, and the screen behind it is theirs. -->
<script lang="ts">
  import { Avatar, Dock, Edge, Plane, Segmented, Stack } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import Name from '../Name.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
  const options = $derived(picking.all.map(({ id, name }) => ({ value: id, label: name })));
</script>

<Edge at="bottom" shade stands={high * 0.3} />
<Plane><Dock at="bottom" wide><Stack center gap="gap">
  <Name {picking} large />
  <Answer {picking} />
  <Segmented large label="Profiles" {options} bind:value={() => picking.front, picking.look}>{#snippet item({ value, label })}<Avatar name={label} art={picking.all.find(({ id }) => id === value)!.face} />{/snippet}</Segmented>
</Stack></Dock></Plane>
