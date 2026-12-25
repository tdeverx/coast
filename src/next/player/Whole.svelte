<!--
  What is playing on the whole screen, and the pill that holds its controls. `stage` goes in the stage layer while `playback.there`,
  `pill` in the player layer. The party's chat comes into the same pill.
-->
<script lang="ts">
  import { Chat, FullPlayer, screen, type Held } from 'coastal';
  import { setPlaybackMuted } from '#lib/playback/client.svelte.js';
  import type { Playback } from './playback.svelte';
  import Sets from './Sets.svelte';
  let { playback, part, covered = false, aside = false, at = 'middle', shown = true }: {
    playback: Playback;
    part: 'stage' | 'pill';
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** The side is open. */
    aside?: boolean;
    /** Where this person has the pill. */
    at?: 'right' | 'left' | 'middle';
    shown?: boolean;
  } = $props();
  const hands = $derived(playback.hands);
  const engine = $derived(playback.engine), now = $derived(playback.last);
  const volume = $derived(Math.round(engine.volume * 100));
  const loud = (to: number) => { engine.volume = Math.max(0, Math.min(1, to / 100)); if (engine.player.muted) setPlaybackMuted(false); };
  const held = $derived.by((): Held | undefined => {
    if (!playback.whole || !now) return;
    const song = now.kind === 'song';
    return { hands, playing: now, host: playback.host, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek,
      onback: song ? playback.back : undefined, onskip: song || playback.next ? playback.skip : undefined, onvolume: loud, onmute: () => setPlaybackMuted(!engine.player.muted),
      pages: song ? [] : [{ id: 'set', icon: 'subtitles' as const, label: 'Subtitles, sound and quality', content: sets }] };
  });
</script>

{#snippet sets()}<Sets {playback} />{/snippet}

{#if part === 'stage'}
  {#if now}
    <FullPlayer playing={now} reel={engine.video} open={playback.whole} {covered} host={playback.host} words={playback.words} {hands}
      bind:volume={() => (screen.phone ? undefined : volume), (to) => loud(to ?? 0)} bind:muted={() => engine.player.muted, (to) => setPlaybackMuted(to)}
      onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek}
      onback={now.kind === 'song' ? playback.back : undefined} onskip={now.kind === 'song' || playback.next ? playback.skip : undefined} bind:controls={playback.controls} bind:stands={playback.stands} />
  {/if}
{:else}
  <Chat lines={[]} alone player={held} {at} {aside} shown={!!held && shown && (playback.controls || covered)} onsend={() => {}} onreact={() => {}} ongone={() => {}} />
{/if}
