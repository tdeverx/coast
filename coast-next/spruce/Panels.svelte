<!-- The top of a collection made of what is in it: every title as a tall slice of its picture, edge to edge. One of them is open, with its name and what you can do with it, and pointing at another opens that one. On a phone they lie on top of each other. A concept: the page's own piece, not in the kit yet. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Shade, Text, Title as Name, screen } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import type { Title } from '../search/brain/library';
  import { panelOf } from './data';
  let { name, titles, open = $bindable(), note, actions }: { /** Of the collection. */ name: string; titles: Title[]; open: string; note: (one: Title) => string; actions: Snippet<[Title]> } = $props();
  const { follow, focus } = useMotion();
</script>

<header class:narrow={screen.narrow}>
  {#each titles as one, i (one.id)}{@const is = one.id === open}
    <div class="panel" {@attach follow('--open', () => (is ? 1 : 0), 'push', '')} onpointermove={(event) => { if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) open = one.id; }} role="group" aria-label={one.name}>
      <img src={panelOf(one)} alt="" draggable="false" />
      <span class="dim"></span>
      <button type="button" aria-label={one.name} aria-expanded={is} onclick={() => (open = one.id)} onfocus={() => (open = one.id)}></button>
      <div class="place" {@attach focus(() => !is, 'push')}><Text role="hero" counts>{i + 1}</Text></div>
      <div class="says" inert={!is} {@attach focus(() => is, 'push')}><Shade edge="bottom" solid /><div class="words"><Text as="p" quiet>{name}, {i + 1} of {titles.length}</Text><Name name={one.name} logo={one.logo ?? undefined} as="h2" /><div class="can">{@render actions(one)}</div><Text quiet>{note(one)}</Text></div></div>
    </div>
  {/each}
</header>

<style>
  header { display: flex; height: var(--size-hero); overflow: hidden; }
  .panel { --open: 0; position: relative; flex: calc(1 + var(--open) * 3.4) 0 0; min-width: 0; overflow: hidden; } /* by hand: the open one takes about half of the page */
  .panel + .panel { border-inline-start: var(--size-line) solid var(--canvas); }
  img, .dim, button { position: absolute; inset: 0; width: 100%; height: 100%; }
  img { object-fit: cover; object-position: 50% 25%; } /* by hand: faces stand above the middle */
  .dim { background: var(--canvas); opacity: calc((1 - var(--open)) * 0.4); } /* by hand: as the rest of a row in Look */
  button { padding: 0; border: 0; background: none; cursor: pointer; }
  .place { position: absolute; inset: auto 0 var(--space-edge); text-align: center; pointer-events: none; opacity: 0; visibility: hidden; }
  .says { position: absolute; inset: 0; display: grid; align-items: end; pointer-events: none; opacity: 0; visibility: hidden; }
  .words { position: relative; display: grid; gap: var(--space-gap); padding: var(--space-edge); width: max-content; max-width: 100%; }
  .can { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); pointer-events: auto; }
  .narrow { flex-direction: column; height: calc(100svh - var(--space-section)); }
  .narrow .panel { flex-grow: calc(1 + var(--open) * 2.4); } /* by hand: tall enough for a name and its buttons */
  .narrow .panel + .panel { border-inline-start: 0; border-block-start: var(--size-line) solid var(--canvas); }
  .narrow .place { inset: 0 auto 0 var(--space-edge); display: grid; align-items: center; }
</style>
