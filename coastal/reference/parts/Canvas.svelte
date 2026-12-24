<!-- What it all stands on, and what helps to look at it. -->
<script lang="ts">
  import { Cell, Cells, Picker, Switch } from '../../index';
  import { titles } from '../made-up';
  import type { Reference } from '../state.svelte';
  let { reference }: { reference: Reference } = $props();
</script>

<Cells label="Canvas">
  <Picker icon="image" label="Background" empty="Black" bind:value={reference.background} options={[{ value: '', label: 'Black' }, ...titles.map(({ id, name, wide }) => ({ value: id, label: name, art: wide }))]} />
  <Picker icon="sparkle" label="Highlight" empty="White" bind:value={reference.highlight} options={[{ value: '', label: 'White' }, { value: 'var(--success)', label: 'Green' }, { value: 'var(--warning)', label: 'Amber' }, { value: 'var(--info)', label: 'Blue' }, { value: 'var(--danger)', label: 'Red' }]} />
  <Cell icon="ruler" label="Distances"><Switch bind:on={reference.spaces} /></Cell>
  <Cell icon="history" label="Frame rate"><Switch bind:on={reference.rate} /></Cell>
</Cells>
