<!--
  What is playing on the whole screen, and the pill that holds its controls, which are those of a book while someone reads. `stage` goes in the stage layer while `playback.there`,
  `pill` in the player layer. The chat of the party you are in lives in the same pill, also while nothing has the whole screen.
-->
<script lang="ts">
  import { Cell, Chat, FullPlayer, screen, type Held, type Who } from 'coastal';
  import { page as site } from '$app/state';
  import { canOf } from '../card/menu/can';
  import { setPlaybackMuted } from '#lib/playback/client.svelte.js';
  import type { Playback } from './playback.svelte';
  import Contents from '../reading/Contents.svelte';
  import Find from '../reading/Find.svelte';
  import Look from '../reading/Look.svelte';
  import type { Reading } from '../reading/reading.svelte';
  import type { Listening } from '../listening/listening.svelte';
  import Parts from '../listening/Parts.svelte';
  import Among from './Among.svelte';
  import AskSubtitles from '../card/asks/AskSubtitles.svelte';
  import Nap from './Nap.svelte';
  import Queue from './Queue.svelte';
  import Sets from './Sets.svelte';
  import { choicesFor } from './sets';
  import { stillOf } from './still';
  import { telling } from '../reports/telling';
  import type { Sleep } from './sleep.svelte';
  import type { along as bar } from '../foot.svelte';
  import Ends from '../title/Ends.svelte';
  import type { Talk } from './talk.svelte';
  let { playback, reading, listening, sleep, talk, you, part, along, covered = false, under = 0, above = 0, aside = false, at = 'middle', shown = true }: {
    playback: Playback;
    /** What someone reads. It has the pill while it is there. */
    reading?: Reading;
    /** The audiobook someone listens to. It has the pill while it has the whole screen. */
    listening?: Listening;
    /** The sleep timer of whatever plays. */
    sleep?: Sleep;
    /** What is said in the party, and you beside what you say. */
    talk: Talk; you?: Who;
    part: 'stage' | 'pill';
    /** What the page goes along, while nothing has the whole screen. */
    along?: typeof bar.is;
    /** Something else has the screen for a moment, like the hub. */
    covered?: boolean;
    /** How high what is said above the controls is, in px. */
    under?: number;
    /** How far the pill steps up on a page, for what is said under it, in px. */
    above?: number;
    /** The side is open. */
    aside?: boolean;
    /** Where this person has the pill. */
    at?: 'right' | 'left' | 'middle';
    shown?: boolean;
  } = $props();
  const hands = $derived(playback.hands), table = $derived(playback.turntable);
  const engine = $derived(playback.engine), now = $derived(playback.last);
  const volume = $derived(Math.round(engine.volume * 100));
  const loud = (to: number) => { engine.volume = Math.max(0, Math.min(1, to / 100)); if (engine.player.muted) setPlaybackMuted(false); };
  const quality = $derived(engine.videoQuality), tracks = $derived((quality?.audioTracks.length ?? 0) > 1 || (!!quality && (['audioChannels', 'audioCodec'] as const).some((kind) => choicesFor(quality, kind).length > 1))), sharp = $derived(!!quality || engine.editions.length > 1);
  /** Lit for as long as it is set. */
  const naps = $derived(sleep?.can ? [{ id: 'sleep', icon: 'moon' as const, label: 'Sleep timer', pressed: !!sleep.rest, menu: nap }] : []);
  // Each has its own button and its own menu. A phone has no room for three, so there one menu leads to them.
  const choices = $derived(screen.phone ? [{ id: 'set', icon: 'sliders' as const, label: sleep?.can ? 'Subtitles, sound, quality and sleep timer' : 'Subtitles, sound and quality', menu: sets }]
    : [{ id: 'subtitles', icon: 'subtitles' as const, label: 'Subtitles', menu: subtitles }, ...(tracks ? [{ id: 'sound', icon: 'headphones' as const, label: 'Sound', menu: sound }] : []), ...(sharp ? [{ id: 'quality', icon: 'hd' as const, label: 'Quality', menu: sharpness }] : [])]);
  /** Something is wrong with what plays: it waits, and the very moment goes along. In a party it plays on, as a pause is one for everybody there. */
  const flags = () => {
    const { session, paused } = engine.player, at = playback.last?.at;
    if (!session || at === undefined) return;
    const still = stillOf(engine.video);
    if (!paused && !engine.partyRoom) playback.flip();
    telling.open(session.mediaId, { moment: Math.floor(at), still });
  };
  const flag = $derived(canOf(site.data).report && !engine.sharedMode ? [{ id: 'flag', icon: 'flag' as const, label: 'Report a problem', onclick: flags }] : []);
  const read = $derived.by((): Held | undefined => {
    if (!reading?.there || !reading.playing) return;
    const parts = reading.chapters.length > 0, { host } = reading;
    return { hands: reading.hands, playing: reading.playing, host, onplay: () => {}, onstop: reading.stop, onseek: reading.toPage, onback: parts ? () => reading.skip(-1) : undefined, onskip: parts ? () => reading.skip(1) : undefined,
      // Whoever reads along does not go anywhere, but how their own page is set is theirs.
      pages: reading.playing.loading ? [] : [...(host ? [] : [{ id: 'contents', icon: 'list' as const, label: parts ? 'Contents' : 'Pages', content: contents }]), ...(reading.text ? [...(host ? [] : [{ id: 'find', icon: 'search' as const, label: 'Search', content: finds }]), { id: 'look', icon: 'uppercase' as const, label: 'Text', content: looks }] : [])] };
  });
  const film = $derived.by((): Held | undefined => {
    if (!playback.whole || !now) return;
    const song = now.kind === 'song';
    return { hands, playing: now, host: playback.host, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek,
      onback: song ? playback.back : undefined, // While the next one has the screen, that has the button to go on.
      onskip: song || (playback.next?.available && !playback.upNext) ? playback.skip : undefined, onvolume: loud, onmute: () => setPlaybackMuted(!engine.player.muted),
      pages: song ? (engine.sharedMode ? [] : [...(table.has ? [{ id: 'lyrics', icon: 'subtitles' as const, label: 'Lyrics', pressed: table.wanted, onclick: table.flip }] : []), { id: 'queue', icon: 'list' as const, label: 'Queue', content: queue }, ...naps]) : [...flag, ...choices, ...(screen.phone ? [] : naps), ...(playback.among && !playback.host ? [{ id: 'list', icon: 'list' as const, label: 'Episodes', content: list }] : [])] };
  });
  const book = $derived.by((): Held | undefined => {
    if (!listening?.whole || !listening.playing) return;
    return { hands: listening.hands, playing: listening.playing, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: listening.flip, onstop: listening.stop, onseek: listening.seek, onback: listening.back, onskip: listening.skip, onvolume: loud, onmute: listening.mute,
      pages: [...((listening.book?.chapters.length ?? 0) > 1 ? [{ id: 'chapters', icon: 'list' as const, label: 'Chapters', content: parts }] : []), ...naps] };
  });
  /** The bar of a page, with a button that says when someone is done who starts now. */
  const ends = $derived(along?.ends ?? []), page = $derived<Held | undefined>(along && ends.length ? { ...along, pages: [...(along.pages ?? []), { id: 'ends', icon: 'clock', label: 'When you finish', menu: finish }] } : along);
  const held = $derived(read ?? film ?? book ?? page);
</script>

{#snippet subtitles()}<Sets {playback} of="subtitles" />{/snippet}
{#snippet sound()}<Sets {playback} of="sound" />{/snippet}
{#snippet sharpness()}<Sets {playback} of="quality" />{/snippet}
{#snippet sets()}
  <Cell icon="subtitles" label="Subtitles" menu={subtitles} />
  {#if tracks}<Cell icon="headphones" label="Sound" menu={sound} />{/if}
  {#if sharp}<Cell icon="hd" label="Quality" menu={sharpness} />{/if}
  {#if sleep?.can}<Cell icon="moon" label="Sleep timer" menu={nap} />{/if}
{/snippet}
{#snippet nap()}{#if sleep}<Nap {sleep} />{/if}{/snippet}
{#snippet finish()}<Ends {ends} />{/snippet}
{#snippet contents()}{#if reading}<Contents {reading} />{/if}{/snippet}
{#snippet finds()}{#if reading}<Find {reading} />{/if}{/snippet}
{#snippet looks()}{#if reading}<Look {reading} />{/if}{/snippet}
{#snippet parts()}{#if listening}<Parts {listening} />{/if}{/snippet}
{#snippet list()}<Among {playback} />{/snippet}
{#snippet queue()}<Queue {playback} />{/snippet}

{#if part === 'stage'}
  {#if now}
    <FullPlayer playing={now} reel={engine.video} open={playback.whole} fresh={playback.fresh} {covered} quiet={playback.writes} {under} host={playback.host} words={playback.words} lines={table.lines} record={table.record} look={playback.look} {hands}
      next={playback.upNext} onnext={playback.skip} onstay={playback.stay}
      bind:volume={() => (screen.phone ? undefined : volume), (to) => loud(to ?? 0)} bind:muted={() => engine.player.muted, (to) => setPlaybackMuted(to)}
      onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek}
      onback={now.kind === 'song' ? playback.back : undefined} onskip={now.kind === 'song' || playback.next ? playback.skip : undefined} bind:controls={playback.controls} bind:stands={playback.stands} />
    {#if playback.finding}<AskSubtitles subtitles={playback.subs} name={now.title} tongue={playback.finding.tongue} onclose={() => (playback.finding = undefined)} />{/if}
  {/if}
{:else}
  <!-- Over a film it comes with the controls. Beside the open hub only the chat is left of it. -->
  <Chat lines={talk.lines} player={held} alone={!talk.party} {you} felt={talk.felt} bind:open={playback.writes} {at} {aside} {above} keys={(playback.whole || !!listening?.whole || !!reading?.open) && !covered}
    shown={shown && (reading?.there ? reading.open || (covered && !!talk.party) : playback.whole || listening?.whole ? (playback.whole ? playback.controls : !!listening?.controls) || (covered && (!!talk.party || !!held)) : !!talk.party || !!along)} onsend={talk.send} onreact={talk.react} onremove={talk.remove} ongone={talk.gone} />
{/if}
