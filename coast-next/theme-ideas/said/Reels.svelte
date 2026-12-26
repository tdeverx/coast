<!-- 9. Reels. Four reels side by side under the picture: size, font, colour and what stands behind. Roll a reel, and what stops in the window across the middle is chosen. -->
<script lang="ts">
  import { Stack, Surface, Text } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import { behinds, fonts, lookOf, put, spoken, wording } from '../said';
  import { colourOf, pictures, said, tintNames } from '../shared';
  import Still from '../Still.svelte';
  import Tape from '../Tape.svelte';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  // by hand: the size goes in steps of ten on its reel, and a line on a reel is one control high.
  const by = 10, sizes = (wording.most - wording.least) / by + 1, gap = 44;
</script>

<Stack>
  <Still {look} art={pictures[7]!.wide} words={spoken[1]!} />
  <div class="reels">
    <div class="window"><Surface material="glass" size="control" shape="pill" /></div>
    <div class="reel"><Tape down label="Size" many={sizes} {gap} value={Math.round((look.size - wording.least) / by)} says={(at) => `${wording.least + at * by}%`} onchange={(at) => put(settings, { size: wording.least + at * by })}>{#snippet item(at: number, on: boolean)}<Text counts quiet={!on}>{wording.least + at * by}%</Text>{/snippet}</Tape></div>
    <div class="reel"><Tape down label="Font" many={fonts.length} {gap} value={fonts.findIndex(({ value }) => value === look.face)} says={(at) => fonts[at]!.label} onchange={(at) => put(settings, { face: fonts[at]!.value })}>{#snippet item(at: number, on: boolean)}<span class="face"><Text quiet={!on}>{fonts[at]!.label}</Text>{#if fonts[at]!.proposed}<Text role="small" quiet>Proposed</Text>{/if}</span>{/snippet}</Tape></div>
    <div class="reel"><Tape down label="Colour" many={tintNames.length} {gap} value={tintNames.indexOf(look.tint)} says={(at) => said(tintNames[at]!)} onchange={(at) => put(settings, { tint: tintNames[at]! })}>{#snippet item(at: number)}<span class="colour" style:--colour={colourOf(tintNames[at]!)}></span>{/snippet}</Tape></div>
    <div class="reel"><Tape down label="Behind them" many={behinds.length} {gap} value={behinds.findIndex(({ value }) => value === look.on)} says={(at) => behinds[at]!.label} onchange={(at) => put(settings, { on: behinds[at]!.value })}>{#snippet item(at: number, on: boolean)}<Text quiet={!on}>{behinds[at]!.label.replace(' material', '')}</Text>{/snippet}</Tape></div>
  </div>
  <div class="names"><Text role="small" quiet>Size</Text><Text role="small" quiet>Font</Text><Text role="small" quiet>Colour</Text><Text role="small" quiet>Behind</Text></div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .reels, .names { display: grid; grid-template-columns: 1fr 1.3fr 0.7fr 1.3fr; }
  .reels { position: relative; height: calc(5 * var(--size-control)); -webkit-mask-image: linear-gradient(transparent, #000 35%, #000 65%, transparent); mask-image: linear-gradient(transparent, #000 35%, #000 65%, transparent); }
  .window { position: absolute; inset-inline: 0; top: 50%; translate: 0 -50%; display: grid; }
  .reel { position: relative; min-width: 0; }
  .names { justify-items: center; }
  .face { display: grid; justify-items: center; }
  .colour { width: var(--size-icon-large); height: var(--size-icon-large); border-radius: var(--radius-round); background: var(--colour); box-shadow: inset 0 0 0 var(--size-line) var(--fill-quiet); }
</style>
