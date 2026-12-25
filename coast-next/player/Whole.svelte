<!-- What is playing on the whole screen, with what a film can be set to and what comes after it. Goes in the stage layer, while `playback.there`. -->
<script lang="ts">
  import { Button, FullPlayer, screen, type Hands } from '../../coastal';
  import Among from './Among.svelte';
  import type { Playback } from './playback.svelte';
  import Sets from './Sets.svelte';
  let { playback, covered = false, quiet = false, under = 0, volume = $bindable(70), hands, controls = $bindable(false), stands = $bindable(0) }: {
    playback: Playback;
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** Someone is busy with something over it, like writing to friends. */
    quiet?: boolean;
    /** How high what is said over it stands, in px. */
    under?: number;
    volume?: number;
    /** Whether its controls are there, and how high they stand. */
    controls?: boolean; stands?: number;
    /** The controls stand in the pill of the chat, as on For You. Without it they stand along the foot. Hand the same ones to `PartyChat`. */
    hands?: Hands;
  } = $props();
  const now = $derived(playback.last), song = $derived(now.kind === 'song');
</script>

{#snippet subtitles()}<Sets {playback} only="subtitles" />{/snippet}
{#snippet set()}<Sets {playback} only="rest" />{/snippet}
{#snippet tools()}
  <Button bare material="none" icon="subtitles" label="Subtitles" menu={subtitles} />
  <Button bare material="none" icon="settings05" label="Quality and sound" menu={set} />
{/snippet}
{#snippet list()}<Among {playback} />{/snippet}

<FullPlayer playing={now} open={playback.whole} {covered} {quiet} host={playback.host} words={playback.words} {under} {hands} bind:volume={() => (screen.phone ? undefined : volume), (to) => (volume = to ?? 0)} bind:muted={playback.muted}
  onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onback={playback.back} onskip={playback.skip}
  tools={song ? undefined : tools} more={playback.among ? { label: song ? 'Up next' : 'Episodes', content: list } : undefined} bind:controls bind:stands />
