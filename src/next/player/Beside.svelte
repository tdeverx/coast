<!-- Hands the subtitles of what plays to the side of whoever shows it, for as long as someone sets them: the hub of Coast, or the side of a shared link. Draws nothing itself. Where the side covers what plays, that is above its options, still and with what is being said. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Words, screen } from 'coastal';
  import { Preview, type Beside } from 'coastal/studio';
  import FindSubtitles from '../card/asks/FindSubtitles.svelte';
  import type { Playback } from './playback.svelte';
  import Subtitles from './Subtitles.svelte';
  let { playback, onbeside }: { playback: Playback; /** Hears what goes in the side, and `undefined` once someone is done. */ onbeside: (beside: Beside | undefined) => void } = $props();
  const further = $derived(playback.tells === 'find' ? { id: 'find', title: 'Find subtitles', content: finds, back: () => { playback.tells = 'which'; } } : undefined);
  $effect(() => {
    const beside = playback.tells ? { id: 'subtitles', title: 'Subtitles', content, preview: screen.narrow && !further ? seen : undefined, further, gone: () => { playback.tells = undefined; } } : undefined;
    untrack(() => onbeside(beside));
  });
  $effect(() => () => untrack(() => onbeside(undefined)));
</script>

{#snippet content()}<Subtitles {playback} />{/snippet}
{#snippet finds()}<FindSubtitles subtitles={playback.subs} />{/snippet}
{#snippet seen()}<Preview art={playback.last?.art || undefined} low>{#if playback.shows}<Words {...playback.look}>{playback.shows}</Words>{/if}</Preview>{/snippet}
