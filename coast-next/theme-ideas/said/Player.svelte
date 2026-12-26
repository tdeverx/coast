<!-- 8. In the player. Set where they are read: a film that is playing, its bar at the foot, and the menu of its subtitle button open over it, made of the kit's own lines. The film goes on meanwhile, line after line. -->
<script lang="ts">
  import { Button, Cell, Cells, Icon, Picker, Stack, Surface, swatchOf, Text, Words } from '../../../coastal';
  import type { Values } from '../../settings/list.svelte';
  import { within } from '../hand';
  import { behinds, fonts, lookOf, put, small, spoken, wording } from '../said';
  import { pictures, said, tintNames } from '../shared';
  let { settings }: { settings: Values } = $props();
  const look = $derived(lookOf(settings));
  let at = $state(0);
  // by hand: a line stays for three and a half seconds.
  $effect(() => { const turn = setInterval(() => (at = (at + 1) % spoken.length), 3500); return () => clearInterval(turn); });
  const size = (by: number) => put(settings, { size: within(look.size + by, wording.least, wording.most) });
  const colours = tintNames.map((value) => ({ value, label: said(value), art: swatchOf(value) }));
</script>

<Stack>
  <div class="screen" data-corner>
    <img src={pictures[11]!.tall} alt="" draggable="false" />
    <div class="menu">
      <Cells label="Subtitles">
        <Cell icon="subtitles" label="Size" value={`${look.size}%`}><Button icon="minus" bare size="small" material="none" label="Smaller" disabled={look.size <= wording.least} onclick={() => size(-10)} /><Button icon="plus" bare size="small" material="none" label="Larger" disabled={look.size >= wording.most} onclick={() => size(10)} /></Cell>
        <Picker icon="file" label="Font" options={fonts.map(({ value, label, proposed }) => ({ value, label: proposed ? `${label} (proposed)` : label }))} bind:value={() => look.face as string, (face) => put(settings, { face: face as typeof look.face })} />
        <Picker label="Colour" options={colours} bind:value={() => look.tint as string, (tint) => put(settings, { tint: tint as typeof look.tint })} />
        <Picker icon="layers" label="Behind" options={behinds.map(({ value, label }) => ({ value, label: label.replace(' material', '') }))} bind:value={() => look.on as string, (on) => put(settings, { on: on as typeof look.on })} />
      </Cells>
    </div>
    <div class="said"><Words {...look} size={look.size * small}>{spoken[at]}</Words></div>
    <div class="bar"><Surface material="glass" shape="pill" size="row"><span class="controls"><Icon name="pause" /><span class="track"><span class="played"></span></span><Text role="small" counts>41:07</Text><Icon name="subtitles" on /></span></Surface></div>
  </div>
  <Text role="small" quiet>Subtitles that are part of the picture stay as they are.</Text>
</Stack>

<style>
  .screen { position: relative; display: grid; gap: var(--space-gap); padding: var(--space-nest); --corner: var(--radius); --side: var(--size-panel); overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .menu, .said, .bar { position: relative; min-width: 0; }
  .said { min-height: calc(2 * var(--size-control)); display: grid; align-items: end; }
  .controls { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: var(--space-gap); width: 100%; }
  .track { height: var(--size-line); background: var(--fill-quiet); border-radius: var(--radius-round); }
  .played { display: block; width: 38%; height: 100%; background: var(--ink); border-radius: var(--radius-round); }
</style>
