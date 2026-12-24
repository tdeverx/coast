<!-- The Curtain row: a steady icon, two short lines, and its own picture fading in from the right. -->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import type { Item } from '../brain/bar.svelte';
  import { smallOf } from '../brain/library';
  let { item, lit = false, onclick, onpointermove }: { item: Item; lit?: boolean; onclick: () => void; onpointermove?: () => void } = $props();
  const art = $derived(smallOf(item.title));
</script>

<button type="button" id="bar-{item.id}" role="option" aria-selected={lit} class:lit {onclick} {onpointermove}>
  {#if art}<span class="art"><img src={art} alt="" /><Shade edge="right" /></span>{/if}
  <span class="mark"><Icon name={item.icon} /></span>
  <span class="words"><Text>{item.name}</Text>{#if item.note}<Text role="small" quiet>{item.note}</Text>{/if}</span>
  {#if item.next}<span class="more"><Icon name="right" /></span>{/if}
</button>

<style>
  button { position: relative; display: flex; align-items: center; gap: var(--space-nest); flex: none; height: var(--height-row); padding: var(--space-nest); padding-right: var(--space-gap); border: 0; --corner: calc(var(--radius) - var(--space-nest)); border-radius: var(--corner); background: var(--fill-quiet); color: var(--ink); text-align: left; overflow: hidden; cursor: pointer; transition: background var(--motion); }
  .lit { background: var(--fill-hover); }
  .art { position: absolute; inset: 0 0 0 auto; width: calc(var(--size-panel) - 2 * calc(var(--reach-blur) - var(--space-edge))); mask-image: linear-gradient(to right, transparent, var(--canvas)); }
  img { width: 100%; height: 100%; object-fit: cover; }
  .mark { position: relative; display: grid; place-items: center; flex: none; width: var(--size-control); height: var(--size-control); }
  .words { position: relative; flex: 1; min-width: 0; }
  .words > :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .more { position: relative; }
</style>
