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
  import type { After } from './after';
  import Finish from './Finish.svelte';
  import Ahead from '../mix/Ahead.svelte';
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
  let { playback, reading, listening, sleep, talk, you, part, along, covered = false, beside = false, under = 0, above = 0, aside = false, at = 'middle', shown = true }: {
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
    /** The side is open for what plays, which goes on beside it with its controls. */
    beside?: boolean;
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
  /** What there is to say about the subtitles stands in the side. */
  const tell = () => { playback.tells = playback.tells ? undefined : 'which'; };
  /** What comes one after the other has the pill to itself while it is open. */
  const line = $derived(playback.queue.there ? [{ id: 'queue', icon: 'list' as const, label: 'Queue', row: queue }] : []);
  /** Lit for as long as it is set. */
  const naps = $derived(sleep?.can ? [{ id: 'sleep', icon: 'moon' as const, label: 'Sleep timer', pressed: !!sleep.rest, menu: nap }] : []);
  // Each has its own button and its own menu. A phone has no room for three, so there one menu leads to them.
  const choices = $derived(screen.phone ? [{ id: 'set', icon: 'sliders' as const, label: sleep?.can ? 'Subtitles, sound, quality and sleep timer' : 'Subtitles, sound and quality', menu: sets }]
    : [{ id: 'subtitles', icon: 'subtitles' as const, label: 'Subtitles', pressed: !!playback.tells, onclick: tell }, ...(tracks ? [{ id: 'sound', icon: 'headphones' as const, label: 'Sound', menu: sound }] : []), ...(sharp ? [{ id: 'quality', icon: 'hd' as const, label: 'Quality', menu: sharpness }] : [])]);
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
  /** The film in a window of its own, for while someone does something else. Everywhere it is the last button of what plays, right before its volume, the whole display or the end. */
  const window = $derived(playback.window ? [{ id: 'aloft', icon: 'aloft' as const, label: 'Picture in picture', pressed: playback.aloft.is, onclick: playback.window }] : []);
  const film = $derived.by((): Held | undefined => {
    if (!playback.whole || !now) return;
    const song = now.kind === 'song';
    // Their own mix is on like television: it can be held, and what comes next is there to see.
    if (playback.live) return { hands, playing: now, beside, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek, onvolume: loud, onmute: () => setPlaybackMuted(!engine.player.muted),
      pages: [{ id: 'mix', icon: 'antenna', label: 'Up next', content: ahead }, ...flag, ...choices, ...(screen.phone ? [] : [...naps, ...window])] };
    // While what comes next has the screen the way past the credits would lie over its button.
    return { hands, playing: playback.upNext ? { ...now, segments: undefined } : now, beside, host: playback.host, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek,
      onback: song ? playback.back : undefined, // While the next one has the screen, that has the button to go on.
      onskip: song || (playback.next?.available && !playback.upNext) ? playback.skip : undefined, onvolume: loud, onmute: () => setPlaybackMuted(!engine.player.muted),
      pages: song ? [...(table.has && !engine.sharedMode ? [{ id: 'lyrics', icon: 'subtitles' as const, label: 'Lyrics', pressed: table.wanted, onclick: table.flip }] : []), ...line, ...naps] : [...flag, ...choices, ...(screen.phone ? [] : naps), ...line, ...(screen.phone ? [] : window)] };
  });
  const book = $derived.by((): Held | undefined => {
    if (!listening?.whole || !listening.playing) return;
    return { hands: listening.hands, playing: listening.playing, volume: screen.phone ? undefined : volume, muted: engine.player.muted, onplay: listening.flip, onstop: listening.stop, onseek: listening.seek, onback: listening.back, onskip: listening.skip, onvolume: loud, onmute: listening.mute,
      pages: [...((listening.book?.chapters.length ?? 0) > 1 ? [{ id: 'chapters', icon: 'list' as const, label: 'Chapters', content: parts }] : []), ...naps] };
  });
  /** What plays small is on this page, or is one of what the page goes along. */
  const mine = $derived(!!along && !!playback.small && !!along.holds?.(playback.small.id));
  /** The bar of a page, with a button that says when someone is done who starts now, and the one for a window of its own while what the page is about plays. */
  const ends = $derived(along?.ends ?? []), page = $derived<Held | undefined>(along && (ends.length || mine) ? { ...along, pages: [...(along.pages ?? []), ...(ends.length ? [{ id: 'ends', icon: 'clock' as const, label: 'When you finish', menu: done }] : []), ...(mine ? window : [])] } : along);
  /** What was found to watch after it. Its buttons stay with it while it leaves. */
  let after = $state.raw<After>();
  $effect.pre(() => { if (playback.upNext) after = playback.finish; });
  const held = $derived(read ?? film ?? book ?? page);
</script>

{#snippet sound()}<Sets {playback} of="sound" />{/snippet}
{#snippet sharpness()}<Sets {playback} of="quality" />{/snippet}
{#snippet sets()}
  <Cell icon="subtitles" label="Subtitles" opens onclick={tell} />
  {#if tracks}<Cell icon="headphones" label="Sound" menu={sound} />{/if}
  {#if sharp}<Cell icon="hd" label="Quality" menu={sharpness} />{/if}
  {#if playback.window}<Cell icon="aloft" label="Picture in picture" onclick={playback.window} />{/if}
  {#if sleep?.can}<Cell icon="moon" label="Sleep timer" menu={nap} />{/if}
{/snippet}
{#snippet nap()}{#if sleep}<Nap {sleep} />{/if}{/snippet}
{#snippet done()}<Ends {ends} />{/snippet}
{#snippet finish()}{#if after}<Finish {playback} {after} />{/if}{/snippet}
{#snippet contents()}{#if reading}<Contents {reading} />{/if}{/snippet}
{#snippet finds()}{#if reading}<Find {reading} />{/if}{/snippet}
{#snippet looks()}{#if reading}<Look {reading} />{/if}{/snippet}
{#snippet parts()}{#if listening}<Parts {listening} />{/if}{/snippet}
{#snippet ahead()}<Ahead />{/snippet}
{#snippet queue()}<Queue {playback} />{/snippet}

{#if part === 'stage'}
  {#if now}
    <FullPlayer playing={now} reel={engine.video} open={playback.whole} fresh={playback.fresh} {covered} {beside} quiet={playback.writes} {under} host={playback.host} words={covered && playback.tells ? undefined : playback.shows} lines={table.lines} record={table.record} look={playback.look} {hands}
      next={playback.upNext} onnext={after ? (after.play ? playback.onward : undefined) : playback.skip} ways={after ? finish : undefined} onstay={playback.stay} onaloft={playback.window}
      bind:volume={() => (screen.phone ? undefined : volume), (to) => loud(to ?? 0)} bind:muted={() => engine.player.muted, (to) => setPlaybackMuted(to)}
      onclose={playback.leave} ongone={() => (playback.there = false)} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek}
      onback={now.kind === 'song' ? playback.back : undefined} onskip={now.kind === 'song' || playback.next ? playback.skip : undefined} bind:controls={playback.controls} bind:stands={playback.stands} />
  {/if}
{:else}
  <!-- Over a film it comes with the controls. Beside the open hub only the chat is left of it, and not even that while the next one has the screen: its button stands there. -->
  <Chat lines={talk.lines} player={held} alone={!talk.party} {you} felt={talk.felt} bind:open={playback.writes} {at} {aside} {above} keys={(playback.whole || !!listening?.whole || !!reading?.open) && !covered}
    shown={shown && (reading?.there ? reading.open || (covered && !!talk.party) : playback.whole || listening?.whole ? (playback.whole ? playback.controls : !!listening?.controls) || (covered && !playback.upNext && (!!talk.party || !!held)) : !!talk.party || !!along)} onsend={talk.send} onreact={talk.react} onremove={talk.remove} ongone={talk.gone} />
{/if}
