<!-- Views: a small Coast in every theme, on black. -->
<script lang="ts">
  import { Icon, Shade, Surface, Text, Themed } from '../../coastal';
  import type { Named } from '../materials/themes';
  import type { Themes } from '../materials/themes.svelte';
  import { from } from '../for-you/media';
  import { wideOf } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
  const films = from(4).slice(0, 4);
</script>

{#snippet view(one: Named)}
  {@const on = one.id === themes.now?.id}
  <div class="whole">
    <button type="button" class="view" data-corner aria-label={one.name} aria-pressed={on} onclick={() => themes.pick(one)}>
      <img class="hero" src={wideOf(one.id)} alt="" draggable="false" /><span class="fades"></span>
      <span class="bar"><Bits theme={one.theme} what="bar" size="small" words="Search" /></span>
      <span class="words"><Text role="title">Low Sun</Text><span class="does"><Bits theme={one.theme} what="button" size="small" /><span class="much"><Bits theme={one.theme} what="slider" size="small" /></span></span></span>
      <span class="films">{#each films as { id, wide } (id)}<img src={wide} alt="" draggable="false" />{/each}</span>
      <span class="hub"><Themed theme={one.theme}><Surface material="glass" size="panel"><span class="lines">{#each films as { id, tall } (id)}<span class="line"><img src={tall} alt="" /><i></i></span>{/each}</span></Surface></Themed></span>
    </button>
    <span class="under"><Text>{one.name}</Text>{#if on}<Icon name="check" size="small" />{/if}</span>
  </div>
{/snippet}

{#if tunes}<div class="tune" data-corner><img src={wideOf(themes.now?.id ?? 'own')} alt="" /><Shade /><Shade edge="left" /><div class="over"><Shape {themes} look="views" /></div></div>{/if}
<div class="views">
  {#each themes.all as one (one.id)}{@render view(one)}{/each}
  <div class="whole"><button class="view add" data-corner type="button" onclick={onadd}><Icon name="plus" /></button><span class="under"><Text quiet>New</Text></span></div>
</div>

<style>
  .views { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); gap: var(--space-section) var(--space-edge); }
  .whole { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .view { --corner: var(--radius); --outer-corner: calc(var(--radius) - var(--space-nest)); --side: var(--size-panel); position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; padding: 0; border: 0; overflow: hidden; background: var(--canvas); color: var(--ink); text-align: start; cursor: pointer; pointer-events: auto; }
  .view :global(*) { pointer-events: none; }
  img { display: block; object-fit: cover; }
  .hero { position: absolute; inset: 0; width: 100%; height: 80%; }
  .fades { position: absolute; inset: 30% 0 0; background: linear-gradient(transparent, var(--canvas) 70%); }
  .bar { position: absolute; top: var(--space-gap); left: var(--space-gap); width: calc(2 * var(--size-control)); }
  .words { position: absolute; left: var(--space-gap); bottom: 32%; display: grid; gap: var(--space-nest); width: 45%; }
  .does { display: flex; align-items: center; gap: var(--space-gap); }
  .much { flex: 1; }
  .films { position: absolute; left: var(--space-gap); bottom: var(--space-gap); height: 22%; display: flex; gap: var(--space-nest); }
  .films img { height: 100%; aspect-ratio: 16 / 9; border-radius: var(--space-nest); }
  .hub { position: absolute; inset: var(--space-nest) var(--space-nest) var(--space-nest) auto; width: 32%; display: grid; }
  .hub :global(.coastal-surface) { height: 100%; }
  .lines { display: grid; gap: var(--space-gap); width: 100%; padding-block: var(--space-gap); }
  .line { display: flex; align-items: center; gap: var(--space-nest); }
  .line img { width: var(--size-icon); height: var(--size-icon); border-radius: 50%; }
  i { flex: 1; height: var(--space-nest); border-radius: var(--radius-round); background: currentColor; opacity: var(--opacity-off); }
  .under { display: flex; align-items: center; justify-content: center; gap: var(--space-nest); }
  .add { display: grid; place-items: center; background: var(--fill-quiet); }
  .tune { --corner: var(--radius); --side: var(--size-panel); position: relative; overflow: hidden; padding: var(--space-edge); }
  .over { position: relative; }
  .tune > img { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
