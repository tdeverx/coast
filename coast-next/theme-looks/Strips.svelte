<!-- Strips: every theme a strip as wide as the page, with its name as large as a film's. The one in use is the tallest. -->
<script lang="ts">
  import { Icon, Shade, Text } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import { wideOf } from './arts';
  import Bits from './Bits.svelte';
  import Shape from './Shape.svelte';
  let { themes, tunes, onadd }: { themes: Themes; tunes: boolean; onadd: () => void } = $props();
  // What is being changed has to be in sight, however far down it is.
  const seen = (on: boolean) => (node: HTMLElement) => { if (on) requestAnimationFrame(() => node.scrollIntoView({ block: 'center' })); };
</script>

<div class="strips">
  {#each themes.all as one (one.id)}
    {@const on = one.id === themes.now?.id}
    <div class="strip" class:on data-corner {@attach seen(on && tunes)}>
      <img src={wideOf(one.id)} alt="" draggable="false" /><Shade edge="left" />{#if on && tunes}<Shade edge="bottom" solid />{/if}
      <button type="button" class="hit" aria-label={one.name} aria-pressed={on} onclick={() => themes.pick(one)}></button>
      <div class="head"><span class="name">{one.name}</span>{#if on}<Icon name="check" size="large" />{/if}
        <span class="bits"><Bits theme={one.theme} what="button" /><span class="much"><Bits theme={one.theme} what="slider" /></span><span class="long"><Bits theme={one.theme} what="bar" words="Low Sun" /></span></span></div>
      {#if on && tunes}<div class="open"><Shape {themes} look="strips" /></div>{/if}
    </div>
  {/each}
  <button class="strip add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text>New</Text></button>
</div>

<style>
  .strips { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .strip { --corner: var(--radius); --side: var(--size-panel); position: relative; overflow: hidden; padding: var(--space-gap) var(--space-edge); transition: padding var(--motion); }
  .on { padding-block: calc(var(--space-section) + var(--space-nest)); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .head { position: relative; display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); pointer-events: none; }
  .head :global(*) { pointer-events: none; }
  .name { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); }
  .on .name { font: var(--text-hero); }
  .bits { display: flex; align-items: center; gap: var(--space-gap); margin-inline-start: auto; }
  .much { width: calc(3 * var(--size-control)); }
  .long { width: var(--width-half); }
  .open { position: relative; padding-top: var(--space-section); }
  .add { display: flex; align-items: center; justify-content: center; gap: var(--space-nest); min-height: var(--height-row); border: 0; background: var(--fill-quiet); color: var(--ink); cursor: pointer; pointer-events: auto; }
  @media (max-width: 900px) { .long { display: none; } .much { width: calc(1.5 * var(--size-control)); } }
</style>
