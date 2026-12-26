<!-- 10. The lines themselves. Nothing but subtitles on a picture, and they say what can be done with them. Each line is as large, in the font and colour, and on the backing that is set. Press the underlined words. -->
<script lang="ts">
  import { Stack, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { within } from '../hand';
  import { behinds, fonts, lookOf, put, small, wording } from '../said';
  import { pictures } from '../shared';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  let colours = $state(false);
  const size = (by: number) => put(settings, { size: within(look.size + by, wording.least, wording.most) });
  const next = <T,>(all: readonly { value: T }[], now: T) => all[(all.findIndex(({ value }) => value === now) + 1) % all.length]!.value;
  const font = $derived(fonts.find(({ value }) => value === look.face)!), behind = $derived(behinds.find(({ value }) => value === look.on)!);
  const on: Record<string, string> = { none: 'nothing at all', shadow: 'a shadow', dark: 'the dark', clear: 'the primary material', glass: 'the secondary material' };
</script>

<Stack>
  <div class="screen" data-corner>
    <img src={pictures[3]!.tall} alt="" draggable="false" />
    <div class="lines">
      <Words {...look} size={look.size * small}>I am at {look.size}%. Make me <button type="button" class="word" disabled={look.size >= wording.most} onclick={() => size(10)}>larger</button> or <button type="button" class="word" disabled={look.size <= wording.least} onclick={() => size(-10)}>smaller</button>.</Words>
      <Words {...look} size={look.size * small}>I am set in <button type="button" class="word" onclick={() => put(settings, { face: next(fonts, look.face) })}>{font.label}</button>{font.proposed ? ', which is only proposed' : ''}.</Words>
      <Words {...look} size={look.size * small}>My colour is <button type="button" class="word" aria-expanded={colours} onclick={() => (colours = !colours)}>{look.tint}</button>.</Words>
      {#if colours}<div class="dots"><Dots lay="wrap" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} /></div>{/if}
      <Words {...look} size={look.size * small}>And I stand on <button type="button" class="word" onclick={() => put(settings, { on: next(behinds, look.on) })}>{on[behind.value]}</button>.</Words>
    </div>
  </div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .screen { position: relative; --corner: var(--radius); --side: var(--size-panel); overflow: hidden; min-height: var(--size-panel); display: grid; align-items: end; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .lines { position: relative; display: grid; gap: var(--space-gap); padding: var(--space-gap) var(--space-nest); }
  .dots { display: flex; justify-content: center; }
  .dots :global(.dots) { justify-content: center; }
  .word { display: inline; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; cursor: pointer; pointer-events: auto; border-block-end: var(--size-line) dotted currentColor; }
  .word:disabled { opacity: var(--opacity-off); cursor: default; }
  .word:focus-visible { outline: var(--size-line) solid var(--accent); outline-offset: var(--size-line); }
</style>
