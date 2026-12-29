<!-- What the award stands on, as in the reference of the kit. -->
<script lang="ts">
  import { Button, Cell, Cells, Picker, Slider, Stack, Switch } from '../../coastal';
  import { patternColours, patterns, startPattern, washes, type Pattern } from '../../coastal/studio';
  import type { Lab } from './lab.svelte';
  let { lab }: { lab: Lab } = $props();
  const pattern = $derived(lab.pattern), set = (part: Partial<Pattern>) => { lab.pattern = { ...pattern, ...part }; };
  const colours: Record<Pattern['colour'], string> = { info: 'Blue', success: 'Green', warning: 'Amber', danger: 'Red', ink: 'White' };
  const few = (all: readonly string[]) => all.map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }));
</script>

<Stack>
  <Cells title="Background">
    <Picker icon="sparkle" label="Colour" value={pattern.colour} options={patternColours.map((value) => ({ value, label: colours[value] }))} onchange={(colour) => set({ colour: colour as Pattern['colour'] })} />
    <Picker icon="layers" label="Pattern" value={pattern.marks} options={few(patterns)} onchange={(marks) => set({ marks: marks as Pattern['marks'] })} />
    <Picker icon="moon" label="Light" value={pattern.wash} options={few(washes)} onchange={(wash) => set({ wash: wash as Pattern['wash'] })} />
    <Cell icon="ruler" label="Spacing" value={String(pattern.apart)}><Slider min={16} max={72} says={(px) => `${px} pixels`} bind:value={() => pattern.apart, (apart) => set({ apart })} /></Cell>
  </Cells>
  <Cells title="Looking at it"><Cell icon="speed" label="Frame rate"><Switch bind:on={lab.rate} /></Cell></Cells>
  <Button icon="undo" label="Reset" disabled={pattern === startPattern} onclick={() => (lab.pattern = startPattern)} />
</Stack>
