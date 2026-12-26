<!-- Strips: every theme a strip of its own picture, with its name as large as a film's. The one in use is the tallest, and opens where it is. -->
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
      <div class="head"><span class="name">{one.name}</span>{#if on}<Icon name="check" />{/if}<span class="grow"></span><Bits theme={one.theme} what="button" size="small" /><span class="much"><Bits theme={one.theme} what="slider" size="small" /></span></div>
      {#if on}<div class="bar"><Bits theme={one.theme} what="bar" words="Low Sun" /></div>{/if}
      {#if on && tunes}<div class="open"><Shape {themes} look="strips" /></div>{/if}
    </div>
  {/each}
  <button class="strip add" data-corner type="button" onclick={onadd}><Icon name="plus" /><Text>New</Text></button>
</div>

<style>
  .strips { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .strip { --corner: var(--radius); --side: var(--size-panel); position: relative; overflow: hidden; padding: var(--space-nest) var(--space-gap); }
  .on { padding-block: var(--space-edge) var(--space-gap); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .head { position: relative; display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); pointer-events: none; }
  .head :global(*), .bar :global(*) { pointer-events: none; }
  .name { font: var(--text-title); font-size: 26px; letter-spacing: var(--tracking-tight); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .on .name { font-size: 34px; line-height: 1.1; }
  .grow { flex: 1; }
  .much { flex: none; width: var(--width-least); }
  .on .much { display: none; }
  .bar { position: relative; padding-top: var(--space-edge); pointer-events: none; }
  .open { position: relative; padding-top: var(--space-edge); }
  .add { display: flex; align-items: center; justify-content: center; gap: var(--space-nest); min-height: var(--height-row); border: 0; background: var(--fill-quiet); color: var(--ink); cursor: pointer; pointer-events: auto; }
</style>
