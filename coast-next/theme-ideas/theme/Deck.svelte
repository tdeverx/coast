<!-- 6. Deck. The themes are cards in a deck, each under the next with only its top in sight. Press one and it comes out on top, whole: its picture, its pieces, and under them what they are made of. -->
<script lang="ts">
  import { Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Chip from '../Chip.svelte';
  import Fine from '../Fine.svelte';
  import { pictureFor } from '../shared';
  import Tiny from '../Tiny.svelte';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary');
  const at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id)));
</script>

<Stack>
  <div class="deck">
    <div class="card out" data-corner>
      <div class="face"><img src={pictureFor(at).wide} alt="" draggable="false" /><span class="name"><Text role="long">{themes.now?.name ?? 'Your own'}</Text></span><div class="pieces"><Tiny theme={themes.theme} big picked={slot} onpick={(to) => (slot = to)} /></div></div>
      <div class="back"><Fine {themes} part={slot} material="none" /></div>
    </div>
    {#each themes.all as one, i (one.id)}
      {#if i !== at}<button type="button" class="card" data-corner onclick={() => themes.pick(one)}><img src={pictureFor(i).wide} alt="" draggable="false" /><span class="head"><Text role="title" lines={1}>{one.name}</Text><span class="chip"><Chip theme={one.theme} /></span></span></button>{/if}
    {/each}
  </div>
  <Tools {themes} />
</Stack>

<style>
  .deck { display: grid; }
  .card { --corner: var(--radius); --side: var(--size-panel); position: relative; overflow: hidden; padding: 0; border: 0; color: inherit; text-align: start; background: var(--canvas); box-shadow: 0 0 0 var(--size-line) var(--canvas); }
  button.card { height: var(--size-dial); margin-block-start: calc(var(--height-row) - var(--size-dial)); cursor: pointer; pointer-events: auto; }
  .out { margin-block-end: calc(var(--size-dial) - var(--height-row) + var(--space-gap)); }
  .card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  button.card::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to right, var(--fill-shade), transparent); }
  .head { position: absolute; z-index: 1; inset-inline: var(--space-gap); inset-block-start: 0; height: var(--height-row); display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
  .chip { width: var(--size-control); flex: none; }
  .face { position: relative; display: grid; gap: var(--space-section); padding: var(--space-gap); }
  .name, .pieces { position: relative; }
  .back { padding: var(--space-gap); background: var(--fill-quiet); }
</style>
