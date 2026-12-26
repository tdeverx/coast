<!-- Posters: a tall card with its own artwork for each theme, the one in use large beside the rest, and its picture soft behind it all. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Named } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import { tallOf } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
  const now = $derived(themes.now ?? { id: 'own', name: 'Your own', theme: themes.theme });
</script>

{#snippet poster(one: Named, large: boolean)}
  <div class="poster" class:large data-corner>
    <img src={tallOf(one.id)} alt="" draggable="false" />
    <span class="bits"><span class="top"><Bits theme={one.theme} what="button" size={large ? 'control' : 'small'} />{#if !large && one.id === themes.now?.id}<Icon name="check" />{/if}</span>
      <Themed theme={one.theme}><Surface material="glass" size="panel"><span class="plate"><Text role={large ? 'title' : 'body'} lines={1}>{one.name}</Text><Bits theme={one.theme} what="slider" size={large ? 'control' : 'small'} /></span></Surface></Themed></span>
    {#if !large}<button type="button" class="hit" aria-label={one.name} aria-pressed={one.id === themes.now?.id} onclick={() => themes.pick(one)}></button>{/if}
  </div>
{/snippet}

<div class="show">
  <div class="lead">{@render poster(now, true)}</div>
  {#if tunes}<div class="side"><Surface material="glass" size="panel"><span class="pad"><Shape {themes} look="posters" /></span></Surface></div>
  {:else}<div class="side wall">
    {#each themes.all as one (one.id)}{@render poster(one, false)}{/each}
    <button class="add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text>New</Text></button>
  </div>{/if}
</div>

<style>
  .show { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--space-section); align-items: start; }
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min((100% - var(--space-gap)) / 2, var(--width-half)), 1fr)); gap: var(--space-gap); }
  .poster, .add { --corner: var(--radius); --outer-corner: calc(var(--radius) - var(--space-nest)); --side: var(--width-half); position: relative; aspect-ratio: 2 / 3; overflow: hidden; }
  .poster.large { --outer-corner: calc(var(--radius) - var(--space-nest)); max-height: calc(100svh - 2 * var(--reach-blur)); margin-inline: auto; width: 100%; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .bits { position: absolute; inset: var(--space-nest); display: grid; align-content: space-between; grid-template-columns: minmax(0, 1fr); pointer-events: none; }
  .bits :global(*) { pointer-events: none; }
  .top { display: flex; align-items: center; justify-content: space-between; padding-inline-end: var(--space-nest); }
  .plate { display: grid; gap: var(--space-nest); width: 100%; padding-block: var(--space-gap); }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .pad { display: block; width: 100%; padding-block: var(--space-gap); }
  .add { display: grid; place-content: center; justify-items: center; gap: var(--space-nest); border: 0; background: var(--fill-quiet); color: var(--ink); cursor: pointer; pointer-events: auto; }
  @media (max-width: 900px) { .show { grid-template-columns: minmax(0, 1fr); gap: var(--space-edge); } .lead { width: 65%; margin-inline: auto; } }
</style>
