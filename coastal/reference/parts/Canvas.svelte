<!-- What the one in the middle stands on, and what helps to look at it. -->
<script lang="ts">
  import { Button, Cell, Cells, Picker, Slider, Stack, Switch } from '../../index';
  import { patternColours, patterns, startPattern, washes, type Pattern } from '../../tools/pattern';
  import { titles } from '../made-up';
  import { called, type Reference } from '../state.svelte';
  let { reference }: { reference: Reference } = $props();
  const pattern = $derived(reference.pattern), set = (part: Partial<Pattern>) => { reference.pattern = { ...pattern, ...part }; };
  const colours: Record<Pattern['colour'], string> = { info: 'Blue', success: 'Green', warning: 'Amber', danger: 'Red', ink: 'White' };
  const few = (all: readonly string[]) => all.map((value) => ({ value, label: called(value) }));
</script>

<Stack>
  <Cells title="Background">
    <Picker icon="image" label="Behind it" bind:value={reference.background} options={[{ value: 'pattern', label: 'Pattern' }, { value: 'black', label: 'Black' }, ...titles.map(({ id, name, wide }) => ({ value: id, label: name, art: wide, group: 'Pictures' }))]} />
    {#if reference.background === 'pattern'}
      <Picker icon="sparkle" label="Colour" value={pattern.colour} options={patternColours.map((value) => ({ value, label: colours[value] }))} onchange={(colour) => set({ colour: colour as Pattern['colour'] })} />
      <Picker icon="layers" label="Pattern" value={pattern.marks} options={few(patterns)} onchange={(marks) => set({ marks: marks as Pattern['marks'] })} />
      <Picker icon="moon" label="Light" value={pattern.wash} options={few(washes)} onchange={(wash) => set({ wash: wash as Pattern['wash'] })} />
      <Cell icon="ruler" label="Spacing" value={String(pattern.apart)}><Slider min={16} max={72} step={2} says={(px) => `${px} pixels`} bind:value={() => pattern.apart, (apart) => set({ apart })} /></Cell>
    {/if}
  </Cells>
  <Cells title="Looking at it">
    <Picker icon="sparkle" label="Highlight" empty="White" bind:value={reference.highlight} options={[{ value: '', label: 'White' }, { value: 'var(--success)', label: 'Green' }, { value: 'var(--warning)', label: 'Amber' }, { value: 'var(--info)', label: 'Blue' }, { value: 'var(--danger)', label: 'Red' }]} />
    <Cell icon="ruler" label="Distances"><Switch bind:on={reference.spaces} /></Cell>
    <Cell icon="history" label="Frame rate"><Switch bind:on={reference.rate} /></Cell>
  </Cells>
  <Button icon="undo" label="Reset" disabled={reference.background === 'pattern' && pattern === startPattern && !reference.highlight} onclick={() => { reference.background = 'pattern'; reference.pattern = startPattern; reference.highlight = ''; }} />
</Stack>
