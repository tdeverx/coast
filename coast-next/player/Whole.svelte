<!-- What is playing on the whole screen. Goes in the stage layer, while `playback.there`. What can be done with it stands in the pill of `PartyChat`, which takes the same `hands`. -->
<script lang="ts">
  import { FullPlayer, screen, type Hands, type Wording } from '../../coastal';
  import type { Playback } from './playback.svelte';
  let { playback, covered = false, quiet = false, under = 0, look, volume = $bindable(70), hands, controls = $bindable(false), stands = $bindable(0) }: {
    playback: Playback;
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** Someone is busy with something over it, like writing to friends. */
    quiet?: boolean;
    /** How high what is said over it stands, in px. */
    under?: number;
    /** What the subtitles look like. */
    look?: Partial<Wording>;
    volume?: number;
    /** Whether its controls are there, and how high they stand. */
    controls?: boolean; stands?: number;
    /** The controls stand in the pill of the chat. Hand the same ones to `PartyChat`. */
    hands: Hands;
  } = $props();
</script>

<FullPlayer playing={playback.last} open={playback.whole} {covered} {quiet} host={playback.host} words={playback.words} {look} {under} {hands} bind:volume={() => (screen.phone ? undefined : volume), (to) => (volume = to ?? 0)} bind:muted={playback.muted}
  onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onback={playback.back} onskip={playback.skip} bind:controls bind:stands />
