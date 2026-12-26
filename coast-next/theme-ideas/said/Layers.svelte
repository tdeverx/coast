<!-- 6. Layers. Subtitles taken apart into the three sheets they are made of: the picture, what stands behind the words, and the words. Press a sheet and change that one. Under them, all three together again. -->
<script lang="ts">
  import { Cell, Cells, Segmented, Slider, Stack, Text } from '../../../coastal';
  import { grounds } from '../../materials/grounds';
  import type { Themes } from '../../materials/themes.svelte';
  import type { Values } from '../../settings/list.svelte';
  import Dots from '../Dots.svelte';
  import { behinds, fonts, lookOf, put, small, spoken, wording } from '../said';
  import { colourOf, paint } from '../shared';
  import Still from '../Still.svelte';
  import { faces } from '../../../coastal';
  let { settings, themes }: { settings: Values; themes: Themes } = $props();
  const look = $derived(lookOf(settings));
  let sheet = $state<'words' | 'behind' | 'picture'>('words'), ground = $state(grounds[3]!);
  const sheets = [{ id: 'words', label: 'Words' }, { id: 'behind', label: 'Behind them' }, { id: 'picture', label: 'Picture' }] as const;
</script>

<Stack>
  <div class="apart">
    <button type="button" class="sheet picture" class:on={sheet === 'picture'} aria-label="Picture" aria-pressed={sheet === 'picture'} onclick={() => (sheet = 'picture')}><img src={ground.art} alt="" draggable="false" /></button>
    <button type="button" class="sheet behind" class:on={sheet === 'behind'} aria-label="Behind them" aria-pressed={sheet === 'behind'} onclick={() => (sheet = 'behind')}><span class="backing" data-on={look.on} style:--paint={look.on === 'clear' ? paint(themes.theme.primary) : look.on === 'glass' ? paint(themes.theme.secondary) : undefined}></span></button>
    <button type="button" class="sheet words" class:on={sheet === 'words'} aria-label="Words" aria-pressed={sheet === 'words'} onclick={() => (sheet = 'words')}><span class="line" style:font-family={faces[look.face]} style:font-size="{(look.size / 100) * small * 1.4}em" style:color={look.tint === 'light' ? undefined : colourOf(look.tint)}>{spoken[3]}</span></button>
  </div>
  <Segmented label="Sheet" options={sheets.map(({ id, label }) => ({ value: id, label }))} bind:value={() => sheet as string, (to) => (sheet = to as typeof sheet)} />
  {#if sheet === 'words'}
    <Cells label="Words">
      <Cell icon="subtitles" label="Size" value={`${look.size}%`}><Slider min={wording.least} max={wording.most} value={look.size} onchange={(size) => put(settings, { size })} /></Cell>
      {#each fonts as { value, label, proposed } (value)}<Cell label={label} line={proposed ? 'Proposed' : undefined} pressed={look.face === value} onclick={() => put(settings, { face: value })} />{/each}
    </Cells>
    <Dots lay="row" size="small" value={look.tint} onpick={(tint) => put(settings, { tint })} />
  {:else if sheet === 'behind'}
    <Cells label="Behind them">{#each behinds as { value, label } (value)}<Cell {label} pressed={look.on === value} onclick={() => put(settings, { on: value })} />{/each}</Cells>
  {:else}
    <Cells label="Picture" message="Only to try them on. It changes nothing about your subtitles.">{#each grounds as one (one.value)}<Cell art={one.art} label={one.label} pressed={ground === one} onclick={() => (ground = one)} />{/each}</Cells>
  {/if}
  <Still {look} art={ground.art} words={spoken[3]!} />
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  /* by hand: how the sheets lie in the room, and how far each floats over the one under it. */
  .apart { position: relative; height: calc(6.5 * var(--size-control)); perspective: 1200px; display: grid; place-items: center; }
  .sheet { --up: 0px; position: absolute; width: 62%; aspect-ratio: var(--shape-wide); padding: 0; border: 0; border-radius: var(--space-gap); overflow: hidden; background: none; color: inherit; cursor: pointer; pointer-events: auto; display: grid; place-items: center; transform: translateY(var(--at)) rotateX(58deg) rotateZ(-32deg) translateZ(var(--up)); box-shadow: inset 0 0 0 var(--size-line) color-mix(in srgb, var(--ink) var(--opacity-off), transparent); transition: box-shadow var(--motion); }
  .sheet.on { box-shadow: inset 0 0 0 var(--size-line) var(--ink); }
  .picture { --at: 60px; }
  .behind { --at: 0px; background: color-mix(in srgb, var(--ink) var(--opacity-hover), transparent); }
  .words { --at: -60px; background: color-mix(in srgb, var(--ink) var(--opacity-hover), transparent); }
  .picture img { width: 100%; height: 100%; object-fit: cover; }
  .line { font: var(--text-body); text-align: center; padding: var(--space-nest); }
  .backing { width: 70%; height: 36%; border-radius: var(--space-nest); }
  .backing[data-on='none'] { box-shadow: inset 0 0 0 var(--size-line) var(--fill-quiet); }
  .backing[data-on='shadow'] { background: radial-gradient(closest-side, var(--canvas), transparent); }
  .backing[data-on='dark'] { background: var(--fill-shade); }
  .backing[data-on='clear'], .backing[data-on='glass'] { background: var(--paint); box-shadow: inset 0 0 0 var(--size-line) var(--fill-quiet); }
</style>
