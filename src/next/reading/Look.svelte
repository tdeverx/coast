<!-- How the words of a book are set: size, space between lines, font and paper. The page changes with every step. -->
<script lang="ts">
  import { Cell, Cells, Picker, Segmented, Slider, Stack } from 'coastal';
  import { lines, reach } from '#lib/reading/look.js';
  import { faces, papers } from '#lib/reading/pages/draw.js';
  import type { Reading } from './reading.svelte';
  let { reading }: { reading: Reading } = $props();
  const spaces = [{ value: 'tight', label: 'Tight' }, { value: 'normal', label: 'Normal' }, { value: 'open', label: 'Open' }] as const;
  const space = $derived(spaces.find(({ value }) => lines[value] === reading.look.line)?.value ?? 'normal');
</script>

<Stack>
  <Cells material="fill">
    <Cell icon="uppercase" label="Size" value={String(reading.look.size)}><Slider min={reach.least} max={reach.most} says={(to) => `${to} points`} bind:value={() => reading.look.size, (size) => { if (size !== reading.look.size) reading.set({ size }); }} /></Cell>
    <Picker icon="lowercase" label="Font" options={faces.map(({ id, name }) => ({ value: id, label: name }))} value={reading.look.face} onchange={(face) => reading.set({ face: String(face) })} />
    <Picker icon="menu" label="Spacing" options={[...spaces]} value={space} onchange={(to) => reading.set({ line: lines[to as keyof typeof lines] })} />
  </Cells>
  <Segmented label="Paper" options={papers.map(({ id, name }) => ({ value: id, label: name }))} value={reading.look.paper} onchange={(paper) => reading.set({ paper })} />
</Stack>
