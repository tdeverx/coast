<!-- The subtitles of what plays, for the side: which ones, how they look and when they come. What plays goes on beside it, so all of it is seen on the words themselves. -->
<script lang="ts">
  import { Button, Cell, Cells, Stack, Swap } from 'coastal';
  import { timing } from '#lib/playback/subtitle-fit.js';
  import Looks from './Looks.svelte';
  import type { Playback } from './playback.svelte';
  import { delaySays } from './sets';
  let { playback }: { playback: Playback } = $props();
  const engine = $derived(playback.engine), on = $derived(engine.subtitle !== -1);
  const say = (index: number) => { engine.subtitle = index; engine.applySubtitles(); };
</script>

<Stack>
  <Cells label="Subtitles">
    <Cell label="Off" pressed={!on} onclick={() => say(-1)} />
    {#each engine.tracks as { index, label } (index)}<Cell {label} pressed={engine.subtitle === index} onclick={() => say(index)} />{/each}
    {#if engine.subtitleSearch}<Cell icon="search" label="Find more" opens onclick={() => (playback.tells = 'find')} />{/if}
  </Cells>
  <Swap fit="high" id={on ? 'look' : undefined} what={on || undefined}>{#snippet children()}
    <Looks bind:look={playback.look}>
      <Cell icon="clock" label="Timing" value={delaySays(engine.subtitleDelay)} onreset={engine.subtitleDelay ? () => engine.delaySubtitles(0) : undefined}>
        <Button bare size="small" icon="minus" label="Earlier" disabled={engine.subtitleDelay <= -timing.most} onclick={() => engine.delaySubtitles(engine.subtitleDelay - timing.step)} />
        <Button bare size="small" icon="plus" label="Later" disabled={engine.subtitleDelay >= timing.most} onclick={() => engine.delaySubtitles(engine.subtitleDelay + timing.step)} />
      </Cell>
    </Looks>
  {/snippet}</Swap>
</Stack>
