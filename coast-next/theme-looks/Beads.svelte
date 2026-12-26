<!-- Beads: one still life of the theme in use on its own picture, and every theme a round bead under it. -->
<script lang="ts">
  import { Icon, Surface, Text, Themed } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import { wideOf } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
</script>

<div class="still" data-corner>
  <img src={wideOf(themes.now?.id ?? 'own')} alt="" draggable="false" />
  <div class="slab"><Surface material="glass" size="panel"><span class="says"><Text role="title" lines={1}>{themes.now?.name ?? 'Your own'}</Text></span></Surface></div>
  <div class="round"><Surface material="clear" shape="circle"><Icon name="play" size="large" /></Surface></div>
  <div class="slide"><Bits theme={themes.theme} what="slider" /></div>
</div>
{#if tunes}<Shape {themes} look="beads" />
{:else}<div class="row" role="radiogroup" aria-label="Themes">
  {#each themes.all as one (one.id)}
    {@const on = one.id === themes.now?.id}
    <button type="button" class="bead" role="radio" aria-checked={on} aria-label={one.name} onclick={() => themes.pick(one)}>
      <span class="ball"><Themed theme={one.theme}><Surface material="glass" shape="circle"><span class="core"><Themed theme={{ ...one.theme, primary: one.theme.controls }}><Surface material="clear" shape="circle" size="small">{#if on}<Icon name="check" size="small" />{/if}</Surface></Themed></span></Surface></Themed></span>
      <Text role="small" quiet={!on} lines={1}>{one.name}</Text>
    </button>
  {/each}
  <button type="button" class="bead" onclick={onadd}><span class="ball plus"><Icon name="plus" /></span><Text role="small" quiet>New</Text></button>
</div>{/if}

<style>
  .still { --corner: var(--radius); --side: var(--size-panel); position: relative; aspect-ratio: 4 / 3; overflow: hidden; pointer-events: none; }
  .still :global(*) { pointer-events: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .slab { position: absolute; inset: 22% 7% 18% 28%; }
  .slab :global(.coastal-surface), .slab :global(.inside) { height: 100%; }
  .says { display: grid; justify-items: end; align-items: end; width: 100%; height: 100%; box-sizing: border-box; padding-block: var(--space-gap); }
  .round { position: absolute; left: 7%; top: 12%; }
  .round :global(.coastal-surface) { --height: var(--size-dial); }
  .slide { position: absolute; right: 14%; top: 36%; width: 34%; }
  .row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-gap) var(--space-nest); }
  .bead { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: var(--space-nest); padding: 0; border: 0; background: none; color: var(--ink); cursor: pointer; pointer-events: auto; }
  .bead :global(*) { pointer-events: none; }
  .ball { display: grid; place-items: center; width: calc(1.5 * var(--size-control)); height: calc(1.5 * var(--size-control)); }
  .ball > :global(.coastal-surface) { --height: calc(1.5 * var(--size-control)); }
  .ball :global(.inside) { padding: 0; justify-content: center; }
  .core { display: grid; place-items: center; }
  .plus { border-radius: 50%; background: var(--fill-quiet); }
</style>
