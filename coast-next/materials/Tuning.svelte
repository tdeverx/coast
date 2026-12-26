<!-- One theme, one material at a time: glass or not, its colour, and its edge, light and shadow. Change one that comes with Coast and it goes on as your own. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Segmented, Slider, Stack, Swap, extras, plainFinish, swatchOf, tinting, type Finish, type Slot, type Tint } from '../../coastal';
  import { tints as presets } from '../../coastal/plain';
  import { slots } from './slots';
  import { longest } from './themes';
  import type { Themes } from './themes.svelte';
  let { themes, ongone }: { themes: Themes; /** It was removed. */ ongone?: () => void } = $props();
  let at = $state<Slot>('primary');
  const slot = $derived(slots.find(({ id }) => id === at)!), own = $derived(themes.theme[at]);
  const tints = Object.keys(presets).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1), art: swatchOf(value as Tint) }));
  const parts = ['border', 'gradient', 'shadow'] as const, signs = { border: 'layers', gradient: 'sparkle', shadow: 'moon' } as const;
  const put = (change: Partial<Finish>) => themes.set(at, change);
</script>

{#snippet much(part: 'amount' | 'blur' | 'opacity' | (typeof parts)[number], icon: 'eye' | 'sliders' | 'layers' | 'sparkle' | 'moon', label: string, { least, most }: { least: number; most: number }, unit = '%')}
  <Cell {icon} {label} value={`${Math.round(own[part])}${unit}`}><Slider min={least} max={most} says={(value) => `${value}${unit}`} bind:value={() => own[part], (next) => { if (next !== own[part]) put({ [part]: next }); }} /></Cell>
{/snippet}

<Stack>
  <Segmented label="Material" options={slots.map(({ id, label }) => ({ value: id, label }))} bind:value={() => at as string, (to) => { at = to as Slot; }} />
  <Cells label={slot.label} message={slot.line}>
    <Picker icon="layers" label="Material" options={[{ value: 'glass', label: `${slot.glass} glass` }, { value: 'plain', label: 'Plain' }]} bind:value={() => own.kind as string, (kind) => put({ kind: kind as Finish['kind'] })} />
    <Picker label="Colour" options={tints} bind:value={() => own.tint as string, (tint) => put({ tint: tint as Tint })} />
    {#if own.kind === 'glass'}{@render much('amount', 'sliders', 'Tint', tinting)}{:else}{@render much('opacity', 'sliders', 'Tint', plainFinish.opacity)}{/if}
    <Swap fit="high" id={own.kind} what={own.kind}>{#snippet children(kind)}{#if kind === 'plain'}{@render much('blur', 'eye', 'Blur', plainFinish.blur, ' px')}{/if}{/snippet}</Swap>
    {#each parts as part (part)}{@render much(part, signs[part], part[0]!.toUpperCase() + part.slice(1), extras)}{/each}
  </Cells>
  <Swap fit="high" id={themes.mine ? 'mine' : undefined} what={themes.mine ? themes.now : undefined}>{#snippet children(one)}
    <Cells label="This theme">
      <Cell icon="file" label="Name"><Field length={longest} value={one.name} onchange={themes.rename} /></Cell>
      <Cell icon="trash" label="Remove" danger onclick={() => { ongone?.(); themes.remove(one); }} />
    </Cells>
  {/snippet}</Swap>
</Stack>
