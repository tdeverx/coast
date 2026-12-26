<!-- 1. On the picture. Everything is set where it shows: the size on a rail down the side of the picture, and under it each choice is the line itself, in that font, that colour, on that backing. -->
<script lang="ts">
  import { Stack, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { hand, within } from '../hand';
  import { behinds, fonts, lookOf, put, small, spoken, wording } from '../said';
  import { pictures } from '../shared';
  import Still from '../Still.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings)), share = $derived((look.size - wording.least) / (wording.most - wording.least));
  const rail = hand(({ y }) => put(settings, { size: wording.least + (1 - within(y, 0, 1)) * (wording.most - wording.least) }));
  const key = (event: KeyboardEvent) => { const by = { ArrowUp: 5, ArrowDown: -5 }[event.key]; if (by) { event.preventDefault(); put(settings, { size: within(look.size + by, wording.least, wording.most) }); } };
</script>

<Stack>
  <Still {look} art={pictures[1]!.wide} words={spoken[0]!}>
    <div class="rail" role="slider" tabindex="0" aria-label="Size" aria-orientation="vertical" aria-valuemin={wording.least} aria-valuemax={wording.most} aria-valuenow={look.size} onkeydown={key} {@attach rail}>
      <span class="large">A</span><span class="line"><span class="thumb" style:--share={share}></span></span><span class="little">A</span>
    </div>
    <span class="much"><Text role="small" counts>{look.size}%</Text></span>
  </Still>
  <div class="faces">
    {#each fonts as { value, label, proposed } (value)}
      <button type="button" aria-pressed={look.face === value} onclick={() => put(settings, { face: value })}><Words face={value} size={50} tint={look.tint}>{label}</Words>{#if proposed}<Text role="small" quiet>Proposed</Text>{/if}</button>
    {/each}
  </div>
  <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  <div class="behinds">
    {#each behinds as { value, label } (value)}
      <button type="button" aria-pressed={look.on === value} onclick={() => put(settings, { on: value })}><Still look={{ ...look, on: value, size: 100 }} scale={small} art={pictures[1]!.wide} words="Aa" shape="square" at="middle" /><Text role="small" quiet={look.on !== value} lines={1}>{label.replace(' material', '')}</Text></button>
    {/each}
  </div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .rail { position: absolute; inset-block: var(--space-nest); inset-inline-end: var(--space-nest); width: var(--size-control); display: grid; grid-template-rows: auto 1fr auto; justify-items: center; gap: var(--space-tight); touch-action: none; cursor: ns-resize; pointer-events: auto; font: var(--text-body); -webkit-user-select: none; user-select: none; }
  .rail:focus-visible { outline: var(--size-line) solid var(--accent); border-radius: var(--radius); }
  .large { font: var(--text-title); }
  .little { font: var(--text-small); }
  .line { position: relative; width: var(--size-line); background: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); border-radius: var(--radius-round); }
  .thumb { position: absolute; left: 50%; bottom: calc(var(--share) * 100%); width: var(--size-icon); height: var(--size-icon); margin: calc(var(--size-icon) / -2); border-radius: var(--radius-round); background: var(--ink); }
  .much { position: absolute; inset-block-start: var(--space-nest); inset-inline-start: var(--space-gap); }
  .faces { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); align-items: start; }
  .behinds { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--space-nest); }
  button { display: grid; justify-items: center; gap: var(--space-tight); padding: var(--space-nest) 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; min-width: 0; opacity: 1; }
  .faces button { border-block-end: var(--size-line) solid transparent; }
  .faces button[aria-pressed='true'] { border-block-end-color: var(--ink); }
  .behinds button { padding: 0; }
  .behinds button[aria-pressed='true'] :global(.still) { outline: var(--size-line) solid var(--ink); outline-offset: calc(-1 * var(--size-line)); }
</style>
