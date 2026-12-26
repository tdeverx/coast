<!-- What one theme is made of, one material at a time, in the look it is asked for. -->
<script lang="ts">
  import { Button, Field, Segmented, Text, extras, plainFinish, tinting, type Finish, type Slot, type Tint, type IconName } from '../../coastal';
  import { slots } from '../materials/slots';
  import { longest } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import Bead from './Bead.svelte';
  import Much from './Much.svelte';
  import Tints from './Tints.svelte';
  let { themes, look, at = $bindable('primary') }: { themes: Themes; look: 'slabs' | 'posters' | 'strips' | 'beads'; at?: Slot } = $props();
  const slot = $derived(slots.find(({ id }) => id === at)!), own = $derived(themes.theme[at]);
  const put = (change: Partial<Finish>) => themes.set(at, change);
  type Part = 'amount' | 'opacity' | 'blur' | 'border' | 'gradient' | 'shadow';
  const numbers = $derived([
    own.kind === 'glass' ? { part: 'amount', label: 'Tint', icon: 'sliders', least: tinting.least, most: tinting.most } : { part: 'opacity', label: 'Tint', icon: 'sliders', least: plainFinish.opacity.least, most: plainFinish.opacity.most },
    ...(own.kind === 'plain' ? [{ part: 'blur', label: 'Blur', icon: 'eye', least: plainFinish.blur.least, most: plainFinish.blur.most, unit: ' px' }] : []),
    { part: 'border', label: 'Border', icon: 'layers', least: extras.least, most: extras.most }, { part: 'gradient', label: 'Gradient', icon: 'sparkle', least: extras.least, most: extras.most }, { part: 'shadow', label: 'Shadow', icon: 'moon', least: extras.least, most: extras.most },
  ] as { part: Part; label: string; icon: IconName; least: number; most: number; unit?: string }[]);
  const as = $derived(({ slabs: 'fader', posters: 'bar', strips: 'number', beads: 'dial' } as const)[look]);
  const colours = $derived(({ slabs: 'beads', posters: 'band', strips: 'band', beads: 'wheel' } as const)[look]);
</script>

<div class={['shape', look]}>
  <div class="which">
    <Segmented label="Material" options={slots.map(({ id, label }) => ({ value: id, label }))} bind:value={() => at as string, (to) => { at = to as Slot; }} />
    <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => own.kind as string, (kind) => put({ kind: kind as Finish['kind'] })} />
  </div>
  <div class="colours"><Tints as={colours} value={own.tint} onchange={(tint) => put({ tint, ...(own.kind === 'glass' && !own.amount ? { amount: 40 } : {}) })}>{#snippet middle(name)}<Bead theme={themes.theme} of={at} words={name} />{/snippet}</Tints></div>
  <div class="numbers">{#each numbers as { part, ...one } (one.label)}<Much {as} {...one} value={Math.round(own[part])} onchange={(to) => put({ [part]: to })} />{/each}</div>
  {#if themes.mine && themes.now}{@const one = themes.now}<div class="name"><Text role="small" quiet>Name</Text><Field length={longest} value={one.name} onchange={themes.rename} /><Button icon="trash" label="Remove" danger onclick={() => themes.remove(one)} /></div>{/if}
</div>

<style>
  .shape { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); width: 100%; pointer-events: auto; }
  .which, .name { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-nest); }
  .numbers { display: flex; justify-content: space-between; gap: var(--space-nest); }
  .slabs { padding-block: var(--space-gap); }
  .posters .numbers { display: grid; grid-template-columns: minmax(0, 1fr); justify-content: stretch; }
  .strips .numbers { display: grid; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; }
  .beads { justify-items: center; }
  .beads .which, .beads .numbers, .beads .name { justify-content: center; }
</style>
