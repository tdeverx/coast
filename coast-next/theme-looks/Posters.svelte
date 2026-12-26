<!-- Posters: a tall card with its own artwork for each theme, three beside each other, and its name on a pane of the material. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Named } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import { tallOf, wideOf } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
  const now = $derived(themes.now ?? { id: 'own', name: 'Your own', theme: themes.theme });
</script>

{#snippet poster(one: Named)}
  <div class="poster" data-corner>
    <img src={tallOf(one.id)} alt="" draggable="false" />
    <span class="bits"><span class="top"><Bits theme={one.theme} what="button" size="small" />{#if one.id === now.id}<Icon name="check" />{/if}</span>
      <Themed theme={one.theme}><Surface material="glass" shape="round" size="small"><span class="plate"><Text role="small" lines={1}>{one.name}</Text></span></Surface></Themed></span>
    <button type="button" class="hit" aria-label={one.name} aria-pressed={one.id === now.id} onclick={() => themes.pick(one)}></button>
  </div>
{/snippet}

{#if tunes}
  <div class="poster large" data-corner>
    <img src={wideOf(now.id)} alt="" draggable="false" />
    <span class="bits"><Bits theme={now.theme} what="button" /><Themed theme={now.theme}><Surface material="glass" size="panel"><span class="says"><Text role="title" lines={1}>{now.name}</Text><Bits theme={now.theme} what="slider" /></span></Surface></Themed></span>
  </div>
  <Shape {themes} look="posters" />
{:else}<div class="wall">
  {#each themes.all as one (one.id)}{@render poster(one)}{/each}
  <button class="add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text role="small">New</Text></button>
</div>{/if}

<style>
  .wall { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-nest); }
  .poster, .add { --corner: var(--radius); --outer-corner: calc(var(--radius) - var(--space-nest)); --side: var(--size-dial); position: relative; aspect-ratio: 2 / 3; overflow: hidden; }
  .large { --side: var(--size-panel); aspect-ratio: 4 / 3; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .bits { position: absolute; inset: var(--space-nest); display: grid; align-content: space-between; grid-template-columns: minmax(0, 1fr); pointer-events: none; }
  .bits :global(*) { pointer-events: none; }
  .top { display: flex; align-items: center; justify-content: space-between; }
  .plate { display: grid; justify-items: center; width: 100%; }
  .says { display: grid; gap: var(--space-nest); width: 100%; padding-block: var(--space-gap); }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .add { display: grid; place-content: center; justify-items: center; gap: var(--space-nest); border: 0; background: var(--fill-quiet); color: var(--ink); cursor: pointer; pointer-events: auto; }
</style>
