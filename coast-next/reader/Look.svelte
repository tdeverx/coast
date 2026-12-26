<!-- How the book is set: size, space between lines, font and paper. The page changes with every step. -->
<script lang="ts">
  import { Cell, Cells, Picker, Segmented, Slider } from '../../coastal';
  import { faces, papers } from '../../src/lib/reading/pages/draw';
  import type { Reading } from './reading.svelte';
  let { reading, inside = false }: { reading: Reading; /** It already stands in glass. */ inside?: boolean } = $props();
  const spaces = { 1.3: 'Tight', 1.5: 'Normal', 1.75: 'Open' }, name = $derived(Object.entries(spaces).find(([value]) => Number(value) === reading.line)?.[1] ?? 'Normal');
</script>

<Cells material={inside ? 'fill' : 'glass'}>
  <Cell icon="uppercase" label="Size" value={String(reading.size)}><Slider min={13} max={34} says={(to) => `${to} points`} bind:value={() => reading.size, (to) => { if (to !== reading.size) { reading.size = to; reading.set(); } }} /></Cell>
  <Picker icon="lowercase" label="Font" options={faces.map(({ id, name }) => ({ value: id, label: name }))} value={reading.face} onchange={(to) => { reading.face = String(to); reading.set(); }} />
  <Picker icon="menu" label="Spacing" options={Object.entries(spaces).map(([value, label]) => ({ value, label }))} value={Object.entries(spaces).find(([, label]) => label === name)![0]} onchange={(to) => { reading.line = Number(to); reading.set(); }} />
</Cells>
<Segmented label="Paper" options={papers.map(({ id, name }) => ({ value: id, label: name }))} value={reading.paper} onchange={(to) => { reading.paper = to; reading.set(); }} />
