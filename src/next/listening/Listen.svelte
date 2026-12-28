<!-- The audiobook someone listens to, on the whole screen, as the record it is on. Goes in the stage while `listening.there`. The pill has everything that can be done with it. -->
<script lang="ts">
  import { FullPlayer, screen } from 'coastal';
  import { player, setPlaybackMuted } from '#lib/playback/client.svelte.js';
  import type { Playback } from '../player/playback.svelte';
  import type { Listening } from './listening.svelte';
  let { listening, playback, covered = false, under = 0 }: { listening: Listening; /** It has the volume, which is one for everything. */ playback: Playback; /** Something else has the screen for a moment, like the hub. */ covered?: boolean; /** How high what is said above the controls is, in px. */ under?: number } = $props();
  const now = $derived(listening.last);
  const loud = (to = 0) => { playback.engine.volume = Math.max(0, Math.min(1, to / 100)); if (player.muted) setPlaybackMuted(false); };
</script>

{#if now}
  <FullPlayer playing={now} open={listening.whole} fresh={listening.fresh} {covered} {under} record={listening.record} hands={listening.hands}
    bind:volume={() => (screen.phone ? undefined : Math.round(playback.engine.volume * 100)), loud} bind:muted={() => player.muted, (to) => setPlaybackMuted(to)}
    onclose={listening.leave} ongone={listening.gone} onplay={listening.flip} onstop={listening.stop} onseek={listening.seek} onback={listening.back} onskip={listening.skip} bind:controls={listening.controls} bind:stands={listening.stands} />
{/if}
