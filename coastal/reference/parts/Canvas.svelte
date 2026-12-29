<!-- What the one in the middle stands on, and what helps to look at it. -->
<script lang="ts">
  import { Button, Cell, Cells, Picker, Stack, Switch } from '../../index';
  import { Background } from '../../studio';
  import { titles } from '../made-up';
  import { plain, type Reference } from '../state.svelte';
  let { reference }: { reference: Reference } = $props();
</script>

<Stack>
  <Cells title="Background">
    <Background bind:ground={reference.ground} start={plain} arts={titles.map(({ id, name, wide }) => ({ id, name, art: wide }))} />
  </Cells>
  <Cells title="Looking at it">
    <Picker icon="sparkle" label="Highlight" empty="White" bind:value={reference.highlight} options={[{ value: '', label: 'White' }, { value: 'var(--success)', label: 'Green' }, { value: 'var(--warning)', label: 'Amber' }, { value: 'var(--info)', label: 'Blue' }, { value: 'var(--danger)', label: 'Red' }]} />
    <Cell icon="ruler" label="Distances"><Switch bind:on={reference.spaces} /></Cell>
    <Cell icon="history" label="Frame rate"><Switch bind:on={reference.rate} /></Cell>
  </Cells>
  <Button icon="undo" label="Reset" disabled={reference.ground === plain && !reference.highlight} onclick={() => { reference.ground = plain; reference.highlight = ''; }} />
</Stack>
