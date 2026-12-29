<!-- Concept piece, not in the kit: 4. A poster that opens to the side like a cover, with the words behind it. One in a row is open. -->
<script lang="ts">
  import { Avatar, Blurred, Text } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import * as pool from '../../row-styles/pool';
  import { still, wait, type Review } from '../said';
  import Stars from './Stars.svelte';
  let { one, open, bare = false, onclick }: { one: Review; open: boolean; /** On its own page: whoever said it is the cover. */ bare?: boolean; onclick: () => void } = $props();
  const { share, focus } = useMotion();
</script>

<button type="button" data-corner class:bare aria-expanded={open} {onclick} {@attach share('--open', () => open, 'push')}>
  {#if bare}<span class="cover"><Avatar {...one.from} size="fill" /></span>
  {:else}<span class="ground"><Blurred art={still(one.title)} /></span><img src={pool.tallOf(one.title)} alt={one.title.name} draggable="false" />{/if}
  <span class="mark" {@attach focus(() => !open, 'push')}>{#if !bare}<Avatar {...one.from} />{/if}<Stars {one} /></span>
  <span class="says" {@attach focus(() => open, 'push')}>
    <span class="who">{#if !bare}<Avatar {...one.from} />{/if}<Text lines={1}>{one.from.name}</Text></span>
    <Text role="title" lines={3}>{one.words ?? wait}</Text>
    <Stars {one} />
  </span>
</button>

<style>
  button { --open: 0; --corner: var(--radius); --side: var(--size-card); --thin: calc(var(--size-card) * var(--shape-poster)); position: relative; flex: none; width: calc(var(--thin) + var(--open) * var(--size-panel)); height: var(--size-card); padding: 0; overflow: hidden; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  .ground { position: absolute; inset: 0; }
  .ground::after { content: ''; position: absolute; inset: 0; background: var(--fill-shade); }
  img { position: relative; display: block; width: var(--thin); height: 100%; object-fit: cover; }
  .mark { visibility: hidden; opacity: 0; --outer-height: var(--size-control-small); position: absolute; left: 0; bottom: 0; width: var(--thin); padding: var(--space-section) var(--space-gap) var(--space-gap); display: grid; gap: var(--space-nest); background: linear-gradient(transparent, var(--fill-shade)); }
  .says { --outer-height: var(--size-control-small); position: absolute; left: var(--thin); top: 0; width: var(--size-panel); height: 100%; padding: var(--space-edge); display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-gap); visibility: hidden; opacity: 0; }
  .who { display: flex; align-items: center; gap: var(--space-nest); }
  .bare { --side: calc(0.75 * var(--size-card)); --thin: calc(0.75 * var(--size-card)); height: calc(0.75 * var(--size-card)); background: var(--fill-quiet); }
  .cover { position: absolute; left: calc((var(--thin) - var(--width-least)) / 2); top: var(--space-edge); width: var(--width-least); height: var(--width-least); }
  .bare .mark { justify-items: center; background: none; }
  .bare .says { padding: var(--space-gap) var(--space-gap) var(--space-gap) 0; }
</style>
