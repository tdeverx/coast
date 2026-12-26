<!-- 10. Fan. The themes are a fan of paint cards, held at the foot. Each card has three bands, one for each material, in its colour. Press a card and the fan turns until it stands upright. Under it, the three materials as bars made of themselves. -->
<script lang="ts">
  import { Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Bars from '../Bars.svelte';
  import { paint, pictureFor, slots } from '../shared';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary');
  const at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id)));
</script>

<Stack>
  <div class="fan">
    {#each themes.all as one, i (one.id)}
      <button type="button" class="card" class:on={i === at} data-corner aria-pressed={i === at} style:--off={i - at} style:--far={Math.abs(i - at)} onclick={() => themes.pick(one)}>
        {#each slots as { id } (id)}<span class="band" style:--paint={paint(one.theme[id], 24)}></span>{/each}
        <span class="name"><Text role={i === at ? 'title' : 'small'}>{one.name}</Text></span>
      </button>
    {/each}
  </div>
  <Bars {themes} bind:part={slot} art={pictureFor(at).wide} />
  <Tools {themes} />
</Stack>

<style>
  /* by hand: a card is two controls wide, and each stands twelve degrees from the next. */
  .fan { position: relative; height: calc(5.5 * var(--size-control)); overflow: hidden; }
  .card { --corner: var(--space-gap); --side: var(--width-least); position: absolute; left: 50%; bottom: calc(-1 * var(--size-control)); width: var(--width-least); height: calc(5 * var(--size-control)); margin-inline-start: calc(var(--width-least) / -2); padding: 0; border: 0; overflow: hidden; display: grid; grid-template-rows: 2fr 1.4fr 1fr; background: var(--canvas); color: inherit; cursor: pointer; pointer-events: auto; transform-origin: 50% 100%; rotate: calc(var(--off) * 12deg); z-index: calc(20 - var(--far)); box-shadow: 0 0 0 var(--size-line) var(--canvas); transition: rotate var(--motion); }
  .card.on { height: calc(6 * var(--size-control)); }
  .band { background: var(--paint); box-shadow: inset 0 calc(-1 * var(--size-line)) 0 var(--canvas); }
  .name { position: absolute; inset-block-start: var(--space-gap); inset-inline-start: var(--space-nest); writing-mode: vertical-rl; }
</style>
