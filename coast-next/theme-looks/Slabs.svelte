<!-- Slabs: a pane of the material itself for each theme, all over one picture. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Named } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import { sharedTall } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
</script>

{#snippet slab(one: Named)}
  <Themed theme={one.theme}><Surface material="glass" size="panel" holds label={one.name} pressed={one.id === themes.now?.id} onclick={() => themes.pick(one)}>
    <span class="face"><span class="top"><Bits theme={one.theme} what="button" size="small" /><span class="half"><Bits theme={one.theme} what="slider" size="small" /></span></span><span class="foot"><Text role="title" lines={1}>{one.name}</Text>{#if one.id === themes.now?.id}<Icon name="check" />{/if}</span></span>
  </Surface></Themed>
{/snippet}

<div class="on" data-corner>
  <img src={sharedTall} alt="" draggable="false" />
  {#if tunes}
    <div class="held"><Bits theme={themes.theme} what="button" /><Bits theme={themes.theme} what="slider" /></div>
    <Surface material="glass" size="panel"><Shape {themes} look="slabs" /></Surface>
  {:else}<div class="slabs">
    {#each themes.all as one (one.id)}{@render slab(one)}{/each}
    <button class="add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text>New</Text></button>
  </div>{/if}
</div>

<style>
  .on { --corner: var(--radius); --outer-corner: calc(var(--radius) - var(--space-nest)); --side: var(--size-panel); position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); padding: var(--space-nest); overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .on > :global(:not(img)) { position: relative; }
  .held { display: grid; grid-template-columns: var(--size-control) minmax(0, 1fr); align-items: center; gap: var(--space-gap); padding: var(--space-gap); pointer-events: none; }
  .slabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-nest); }
  .face { display: grid; grid-template-columns: minmax(0, 1fr); align-content: space-between; width: 100%; aspect-ratio: 1.2; box-sizing: border-box; padding-block: var(--space-gap); pointer-events: none; }
  .face :global(*) { pointer-events: none; }
  .top, .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
  .half { width: 50%; }
  .add { --corner: var(--outer-corner); --side: var(--width-half); display: grid; place-content: center; justify-items: center; gap: var(--space-nest); width: 100%; min-height: calc(2 * var(--height-row)); border: 0; background: var(--fill-shade); color: var(--ink); cursor: pointer; pointer-events: auto; }
</style>
