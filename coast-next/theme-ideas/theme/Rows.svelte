<!-- 1. Rows. Every theme is one line made of itself: the line is its secondary material with a picture running out behind the name, the badge its primary, the knob its controls. The one in use opens into the kit's own lines. -->
<script lang="ts">
  import { Cell, Cells, Icon, Picker, Segmented, Slider, Stack, Surface, swatchOf, Switch, Text, Themed, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Made from '../Made.svelte';
  import { extras, lights, muchOf, pictureFor, plain, said, slots, tintNames, withMuch } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('primary');
  const now = $derived(themes.theme[slot]);
  const colours = tintNames.map((value) => ({ value, label: said(value), art: swatchOf(value) }));
</script>

<Stack>
  <Stack gap="nest">
    {#each themes.all as one, i (one.id)}
      {@const on = themes.now?.id === one.id}
      <Themed theme={one.theme}>
        <Surface material="glass" size="row" art={pictureFor(i).wide} whole={false} pressed={on} tells={{ ticked: true }} onclick={() => themes.pick(one)}>
          <span class="row"><Made theme={one.theme} slot="primary" size="small"><Text role="small">4K</Text></Made><Text lines={1}>{one.name}</Text><span class="end">{#if on}<Icon name="check" />{/if}<Made theme={one.theme} slot="controls" shape="circle" size="small" label="Controls" /></span></span>
        </Surface>
      </Themed>
    {/each}
  </Stack>
  <Tools {themes} />
  <Segmented label="Material" options={slots.map(({ id, label }) => ({ value: id, label }))} bind:value={() => slot, (to) => (slot = to as Slot)} />
  <Cells label={slot} message={slots.find(({ id }) => id === slot)!.line}>
    <Cell icon="layers" label="Glass"><Switch on={now.kind === 'glass'} onchange={(on) => themes.set(slot, { kind: on ? 'glass' : 'plain' })} /></Cell>
    <Picker label="Colour" options={colours} bind:value={() => now.tint as string, (to) => themes.set(slot, { tint: to as typeof now.tint })} />
    <Cell icon="sparkle" label="Tint" value={`${muchOf(now)}`}><Slider value={muchOf(now)} onchange={(to) => themes.set(slot, withMuch(now, to))} /></Cell>
    {#if now.kind === 'plain'}<Cell icon="eye" label="Blur" value={`${now.blur}`}><Slider max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot, { blur })} /></Cell>{/if}
    {#each lights as part (part)}<Cell icon="sliders" label={said(part)} value={`${now[part]}`}><Slider max={extras.most} value={now[part]} onchange={(to) => themes.set(slot, { [part]: to })} /></Cell>{/each}
  </Cells>
</Stack>

<style>
  .row { display: flex; align-items: center; gap: var(--space-nest); width: 100%; min-width: 0; }
  .end { display: flex; align-items: center; gap: var(--space-nest); margin-inline-start: auto; }
</style>
