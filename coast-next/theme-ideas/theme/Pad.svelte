<!-- 5. Pad. A pad of pages, one theme to a page: its name large over a picture, with its own small pieces on it. Pull the page off to get to the next one. Under the pad, each material is a bar made of itself. -->
<script lang="ts">
  import { Button, Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Bars from '../Bars.svelte';
  import { hand } from '../hand';
  import { pictureFor } from '../shared';
  import Tiny from '../Tiny.svelte';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary'), pulled = $state(0), going = $state(false);
  const at = $derived(Math.max(0, themes.all.findIndex(({ id }) => id === themes.now?.id))), many = $derived(themes.all.length);
  const turn = (by: number) => themes.pick(themes.all[(at + by + many) % many]!);
  // by hand: a page pulled a third of its width comes off.
  const pull = hand(({ dx, first, last, rect }) => {
    if (first) { pulled = 0; going = false; }
    pulled += dx / rect.width;
    if (last) { const by = pulled < -0.33 ? 1 : pulled > 0.33 ? -1 : 0; going = true; pulled = 0; if (by) turn(by); }
  });
</script>

<Stack>
  <div class="pad">
    <div class="under two" data-corner></div><div class="under one" data-corner></div>
    <div class="page" data-corner class:going style:--pulled={pulled} {@attach pull}>
      <img src={pictureFor(at).tall} alt="" draggable="false" />
      <div class="top"><span class="name">{themes.now?.name ?? 'Your own'}</span><Text role="small" counts>{at + 1} of {many}</Text></div>
      <div class="pieces"><Tiny theme={themes.theme} big picked={slot} onpick={(to) => (slot = to)} /></div>
    </div>
  </div>
  <div class="turn"><Button icon="left" bare label="The page before" onclick={() => turn(-1)} /><Text role="small" quiet>Pull the page off</Text><Button icon="right" bare label="The next page" onclick={() => turn(1)} /></div>
  <Bars {themes} bind:part={slot} />
  <Tools {themes} />
</Stack>

<style>
  .pad { position: relative; padding-block-end: var(--space-gap); }
  .page, .under { --corner: var(--radius); --side: var(--size-panel); }
  .page { position: relative; aspect-ratio: var(--shape-square); overflow: hidden; display: grid; align-content: space-between; padding: var(--space-gap); box-sizing: border-box; touch-action: pan-y; cursor: grab; pointer-events: auto; translate: calc(var(--pulled) * 100%) 0; rotate: calc(var(--pulled) * 12deg); transform-origin: 50% 0; background: var(--canvas); }
  .page.going { transition: translate var(--motion), rotate var(--motion); }
  .page > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .top { position: relative; display: flex; justify-content: space-between; align-items: start; gap: var(--space-gap); }
  .name { font: var(--text-hero); letter-spacing: var(--tracking-tight); overflow-wrap: anywhere; }
  .pieces { position: relative; }
  .under { position: absolute; inset-inline: var(--space-nest); inset-block: var(--space-nest) calc(var(--space-gap) - var(--space-nest)); background: color-mix(in srgb, var(--ink) var(--opacity-off), var(--canvas)); }
  .under.two { inset-inline: var(--space-gap); inset-block-end: 0; background: color-mix(in srgb, var(--ink) var(--opacity-quiet), var(--canvas)); }
  .turn { display: flex; align-items: center; justify-content: space-between; }
</style>
