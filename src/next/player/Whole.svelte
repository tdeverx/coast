<!--
  What is playing on the whole screen, and the pill that holds its controls. `stage` goes in the stage layer while `playback.there`,
  `pill` in the player layer. The chat of the party you are in lives in the same pill, also while nothing has the whole screen.
-->
<script lang="ts">
  import { Cell, Chat, FullPlayer, screen, type Held, type Who } from 'coastal';
  import { setPlaybackMuted } from '#lib/playback/client.svelte.js';
  import type { Playback } from './playback.svelte';
  import Among from './Among.svelte';
  import Sets from './Sets.svelte';
  import type { Talk } from './talk.svelte';
  let { playback, talk, you, part, covered = false, under = 0, aside = false, at = 'middle', shown = true }: {
    playback: Playback;
    /** What is said in the party, and you beside what you say. */
    talk: Talk; you?: Who;
    part: 'stage' | 'pill';
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** How high what is said above the controls is, in px. */
    under?: number;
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
  const quality = $derived(engine.videoQuality), tracks = $derived((quality?.audioTracks.length ?? 0) > 1), sharp = $derived(!!quality || engine.editions.length > 1);
  // Each has its own button and its own menu. A phone has no room for three, so there one menu leads to them.
  const choices = $derived(screen.phone ? [{ id: 'set', icon: 'sliders' as const, label: 'Subtitles, sound and quality', menu: sets }]
    : [{ id: 'subtitles', icon: 'subtitles' as const, label: 'Subtitles', menu: subtitles }, ...(tracks ? [{ id: 'sound', icon: 'headphones' as const, label: 'Sound', menu: sound }] : []), ...(sharp ? [{ id: 'quality', icon: 'hd' as const, label: 'Quality', menu: sharpness }] : [])]);
  const held = $derived.by((): Held | undefined => {
    if (!playback.whole || !now) return;
    const song = now.kind === 'song';
    return { hands, playing: now, host: playback.host, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek,
      onback: song ? playback.back : undefined, onskip: song || playback.next ? playback.skip : undefined, onvolume: loud, onmute: () => setPlaybackMuted(!engine.player.muted),
      pages: song ? [] : [...choices, ...(playback.among && !playback.host ? [{ id: 'list', icon: 'list' as const, label: 'Episodes', content: list }] : [])] };
  });
</script>

{#snippet subtitles()}<Sets {playback} of="subtitles" />{/snippet}
{#snippet sound()}<Sets {playback} of="sound" />{/snippet}
{#snippet sharpness()}<Sets {playback} of="quality" />{/snippet}
{#snippet sets()}
  <Cell icon="subtitles" label="Subtitles" menu={subtitles} />
  {#if tracks}<Cell icon="headphones" label="Sound" menu={sound} />{/if}
  {#if sharp}<Cell icon="hd" label="Quality" menu={sharpness} />{/if}
{/snippet}
{#snippet list()}<Among {playback} />{/snippet}

{#if part === 'stage'}
  {#if now}
    <FullPlayer playing={now} reel={engine.video} open={playback.whole} fresh={playback.fresh} {covered} quiet={playback.writes} {under} host={playback.host} words={playback.words} {hands}
      bind:volume={() => (screen.phone ? undefined : volume), (to) => loud(to ?? 0)} bind:muted={() => engine.player.muted, (to) => setPlaybackMuted(to)}
      onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek}
      onback={now.kind === 'song' ? playback.back : undefined} onskip={now.kind === 'song' || playback.next ? playback.skip : undefined} bind:controls={playback.controls} bind:stands={playback.stands} />
  {/if}
{:else}
  <!-- Over a film it comes with the controls. Beside the open hub only the chat is left of it. -->
  <Chat lines={talk.lines} player={held} alone={!talk.party} {you} felt={talk.felt} bind:open={playback.writes} {at} {aside} keys={playback.whole && !covered}
    shown={shown && (playback.whole ? playback.controls || (covered && (!!talk.party || !!held)) : !!talk.party)} onsend={talk.send} onreact={talk.react} ongone={talk.gone} />
{/if}
