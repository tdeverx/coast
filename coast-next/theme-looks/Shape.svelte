<!-- What one theme is made of, one material at a time, in the look it is asked for. -->
<script lang="ts">
  import { Button, Field, Segmented, Text, extras, plainFinish, tinting, type Finish, type Slot, type Tint, type IconName } from '../../coastal';
  import { tints } from '../../coastal/plain';
  import { slots } from '../materials/slots';
  import { longest } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import Bead from './Bead.svelte';
  import Much from './Much.svelte';
  import Steps from './Steps.svelte';
  import Tints from './Tints.svelte';
  let { themes, look, at = $bindable('primary') }: { themes: Themes; look: 'slabs' | 'posters' | 'views' | 'strips' | 'beads'; at?: Slot } = $props();
  const slot = $derived(slots.find(({ id }) => id === at)!), own = $derived(themes.theme[at]);
  const put = (change: Partial<Finish>) => themes.set(at, change);
  type Part = 'amount' | 'opacity' | 'blur' | 'border' | 'gradient' | 'shadow';
  const numbers = $derived([
    own.kind === 'glass' ? { part: 'amount', label: 'Tint', icon: 'sliders', least: tinting.least, most: tinting.most } : { part: 'opacity', label: 'Tint', icon: 'sliders', least: plainFinish.opacity.least, most: plainFinish.opacity.most },
    ...(own.kind === 'plain' ? [{ part: 'blur', label: 'Blur', icon: 'eye', least: plainFinish.blur.least, most: plainFinish.blur.most, unit: ' px' }] : []),
    { part: 'border', label: 'Border', icon: 'layers', least: extras.least, most: extras.most }, { part: 'gradient', label: 'Gradient', icon: 'sparkle', least: extras.least, most: extras.most }, { part: 'shadow', label: 'Shadow', icon: 'moon', least: extras.least, most: extras.most },
  ] as { part: Part; label: string; icon: IconName; least: number; most: number; unit?: string }[]);
  const as = $derived(({ slabs: 'fader', posters: 'bar', strips: 'number', beads: 'dial', views: 'bar' } as const)[look]);
  const colours = $derived(({ slabs: 'beads', posters: 'band', strips: 'band', beads: 'wheel', views: 'beads' } as const)[look]);
  const stepped = ({ least, most, part, unit = '' }: (typeof numbers)[number]) => [0, 0.25, 0.5, 0.75, 1].map((share) => { const value = Math.round(least + share * (most - least)); return { name: `${value}${unit}`, change: { [part]: value } }; });
  const nearest = (value: number, { least, most }: { least: number; most: number }) => Math.round(((value - least) / (most - least)) * 4);
  const names = Object.keys(tints) as Tint[];
</script>

<div class={['shape', look]}>
  <div class="which">
    <Segmented label="Material" options={slots.map(({ id, label }) => ({ value: id, label }))} bind:value={() => at as string, (to) => { at = to as Slot; }} />
    <Segmented label="Made of" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => own.kind as string, (kind) => put({ kind: kind as Finish['kind'] })} />
  </div>
  {#if look === 'views'}
    <Steps label="Colour" theme={themes.theme} of={at} options={names.map((tint) => ({ name: tint[0]!.toUpperCase() + tint.slice(1), change: { tint, ...(own.kind === 'glass' && own.amount < 25 ? { amount: 45 } : {}) } }))} on={names.indexOf(own.tint)} onpick={put} />
    <div class="sets">{#each numbers as one (one.part)}<Steps label={one.label} theme={themes.theme} of={at} options={stepped(one)} on={nearest(own[one.part], one)} onpick={put} />{/each}</div>
  {:else}
    <div class="colours"><Tints as={colours} value={own.tint} onchange={(tint) => put({ tint, ...(own.kind === 'glass' && !own.amount ? { amount: 40 } : {}) })}>{#snippet middle(name)}<Bead theme={themes.theme} of={at} words={name} />{/snippet}</Tints></div>
    <div class="numbers">{#each numbers as { part, ...one } (one.label)}<Much {as} {...one} value={Math.round(own[part])} onchange={(to) => put({ [part]: to })} />{/each}</div>
  {/if}
  {#if themes.mine && themes.now}{@const one = themes.now}<div class="name"><Text role="small" quiet>Name</Text><Field length={longest} value={one.name} onchange={themes.rename} /><Button icon="trash" label="Remove" danger onclick={() => themes.remove(one)} /></div>{/if}
</div>

<style>
  .shape { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-edge); width: 100%; pointer-events: auto; }
  .which, .name { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-gap); }
  .numbers { display: flex; flex-wrap: wrap; gap: var(--space-gap); }
  .slabs { grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(1.25 * var(--size-panel))), 1fr)); align-items: start; padding-block: var(--space-gap); }
  .slabs .numbers { grid-area: 1 / 2 / span 3 / auto; justify-content: space-between; }
  @container (max-width: 1000px) { .slabs .numbers { grid-area: auto; } }
  .posters .numbers { display: grid; gap: var(--space-nest); }
  .strips .numbers { gap: var(--space-edge) var(--space-section); }
  .views .sets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-panel)), 1fr)); gap: var(--space-edge); }
  .beads { justify-items: center; }
  .beads .which, .beads .numbers, .beads .name { justify-content: center; }
</style>
