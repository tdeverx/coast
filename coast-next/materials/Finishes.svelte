<!-- What everything is made of: glass or not, its colour and how much of that there is, and its edge, light and shadow. One group for each material, and every change is there at once. -->
<script lang="ts">
  import { Cell, Cells, Picker, Slider, Swap, extras, plainFinish, swatchOf, tinting, type Tint } from '../../coastal';
  import type { Values } from '../settings/list.svelte';
  import { tints as presets } from '../../coastal/plain';
  import { finishOf } from './finishes';
  import { slots } from './slots';
  let { settings }: { settings: Values } = $props();
  const now = $derived(settings.now);
  const tints = Object.keys(presets).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1), art: swatchOf(value as Tint) }));
  const ids = ['', '-tint', '-amount', '-blur', '-opacity', '-border', '-gradient', '-shadow'], every = slots.flatMap(({ id }) => ids.map((part) => id + part));
  const list = $derived(settings.known.filter(({ id }) => every.includes(id))), changed = $derived(list.some(settings.changed));
  const back = () => { for (const { id, start } of list) settings.now[id] = start; };
  const parts = ['border', 'gradient', 'shadow'] as const, signs = { border: 'layers', gradient: 'sparkle', shadow: 'moon' } as const;
</script>

{#snippet much(id: string, icon: 'eye' | 'sliders' | 'layers' | 'sparkle' | 'moon', label: string, value: number, { least, most }: { least: number; most: number }, unit = '%')}
  <Cell {icon} {label} value={`${Math.round(value)}${unit}`}><Slider min={least} max={most} says={(value) => `${value}${unit}`} bind:value={() => value, (next) => { settings.now[id] = next; }} /></Cell>
{/snippet}

{#each slots as { id, label, line, glass } (id)}
  {@const own = finishOf(now, id)}
  <Cells title={label} message={line}>
    <Picker icon="layers" label="Material" options={[{ value: 'glass', label: `${glass} glass` }, { value: 'plain', label: 'Plain' }]} bind:value={() => own.kind as string, (kind) => { settings.now[id] = kind as string; }} />
    <Picker label="Colour" options={tints} bind:value={() => own.tint as string, (tint) => { settings.now[`${id}-tint`] = tint as string; }} />
    {#if own.kind === 'glass'}{@render much(`${id}-amount`, 'sliders', 'Tint', own.amount, tinting)}{:else}{@render much(`${id}-opacity`, 'sliders', 'Tint', own.opacity, plainFinish.opacity)}{/if}
    <Swap fit="high" id={own.kind} what={own.kind}>{#snippet children(kind)}{#if kind === 'plain'}{@render much(`${id}-blur`, 'eye', 'Blur', own.blur, plainFinish.blur, ' px')}{/if}{/snippet}</Swap>
    {#each parts as part (part)}{@render much(`${id}-${part}`, signs[part], part[0]!.toUpperCase() + part.slice(1), own[part], extras)}{/each}
  </Cells>
{/each}
<Cells label="All of it"><Cell icon="retry" label="Back to glass" disabled={!changed} onclick={back} /></Cells>
