<!-- Beads: one large still life of the theme in use, and every theme a round bead along the foot. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
</script>

<div class="beads-look">
  {#if tunes}<Shape {themes} look="beads" />
  {:else}<div class="still">
    <div class="slab"><Surface material="glass" size="panel"><span class="says"><span class="huge">{themes.now?.name ?? 'Your own'}</span></span></Surface></div>
    <div class="round"><Surface material="clear" shape="circle"><Icon name="play" size="large" /></Surface></div>
    <div class="slide"><Bits theme={themes.theme} what="slider" /></div>
  </div>{/if}
  <div class="row" role="radiogroup" aria-label="Themes">
    {#each themes.all as one (one.id)}
      {@const on = one.id === themes.now?.id}
      <button type="button" class="bead" class:on role="radio" aria-checked={on} aria-label={one.name} onclick={() => themes.pick(one)}>
        <span class="ball"><Themed theme={one.theme}><Surface material="glass" shape="circle"><span class="core"><Themed theme={{ ...one.theme, primary: one.theme.controls }}><Surface material="clear" shape="circle" size="small">{#if on}<Icon name="check" size="small" />{/if}</Surface></Themed></span></Surface></Themed></span>
        <Text role="small" quiet={!on}>{one.name}</Text>
      </button>
    {/each}
    <button type="button" class="bead" onclick={onadd}><span class="ball plus"><Icon name="plus" /></span><Text role="small" quiet>New</Text></button>
  </div>
</div>

<style>
  .beads-look { display: grid; grid-template-columns: minmax(0, 1fr); align-content: space-between; gap: var(--space-section); min-height: calc(100svh - 2 * var(--reach-blur) - var(--space-section)); }
  .still { position: relative; justify-self: center; width: min(100%, calc(2 * var(--size-panel))); height: var(--size-panel); pointer-events: none; }
  .still :global(*) { pointer-events: none; }
  .slab { position: absolute; inset: 15% 0 15% 18%; }
  .slab :global(.coastal-surface) { height: 100%; }
  .says { display: grid; justify-items: end; align-items: end; width: 100%; height: 100%; padding-block: var(--space-gap); }
  .slab :global(.inside) { height: 100%; }
  .huge { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  .round { position: absolute; left: 0; top: 20%; }
  .round :global(.coastal-surface) { --height: min(calc(1.6 * var(--size-dial)), 45vw); }
  .slide { position: absolute; right: var(--space-section); top: 32%; width: 40%; }
  .slide :global(.thumb) { width: calc(2.5 * var(--size-control)); }
  .slide :global(.coastal-surface) { --height: calc(1.5 * var(--size-control)); }
  .row { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-gap) var(--space-edge); }
  .bead { display: grid; justify-items: center; gap: var(--space-nest); padding: 0; border: 0; background: none; color: var(--ink); cursor: pointer; pointer-events: auto; }
  .bead :global(*) { pointer-events: none; }
  .ball { display: grid; place-items: center; width: calc(1.75 * var(--size-control)); height: calc(1.75 * var(--size-control)); }
  .ball > :global(.coastal-surface) { --height: calc(1.75 * var(--size-control)); }
  .ball :global(.inside) { padding: 0; justify-content: center; }
  .core { display: grid; place-items: center; }
  .plus { border-radius: 50%; background: var(--fill-quiet); }
</style>
