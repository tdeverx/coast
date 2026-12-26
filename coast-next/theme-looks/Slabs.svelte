<!-- Slabs: a large pane of the material itself for each theme, all over one picture. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Named } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
</script>

{#snippet slab(one: Named)}
  <Themed theme={one.theme}><Surface material="glass" size="panel" holds label={one.name} pressed={one.id === themes.now?.id} onclick={() => themes.pick(one)}>
    <span class="face"><span class="top"><Bits theme={one.theme} what="button" /><span class="half"><Bits theme={one.theme} what="slider" /></span></span><span class="foot"><Text role="title" lines={1}>{one.name}</Text>{#if one.id === themes.now?.id}<Icon name="check" />{/if}</span></span>
  </Surface></Themed>
{/snippet}

{#if tunes}<div class="set"><Surface material="glass" size="panel"><Shape {themes} look="slabs" /></Surface></div>{/if}
<div class="slabs">
  {#each themes.all as one (one.id)}{@render slab(one)}{/each}
  <button class="add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text>New</Text></button>
</div>

<style>
  .set { container-type: inline-size; }
  .slabs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min((100% - var(--space-gap)) / 2, calc(2 * var(--size-dial))), 1fr)); gap: var(--space-gap); }
  .face { display: grid; align-content: space-between; width: 100%; aspect-ratio: 1; box-sizing: border-box; padding-block: var(--space-gap); pointer-events: none; }
  .face :global(*) { pointer-events: none; }
  .top, .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
  .half { width: 45%; }
  .add { --corner: var(--radius); --side: var(--width-half); display: grid; place-content: center; justify-items: center; gap: var(--space-nest); aspect-ratio: 1; width: 100%; border: 0; background: var(--fill-quiet); color: var(--ink); cursor: pointer; pointer-events: auto; }
</style>
