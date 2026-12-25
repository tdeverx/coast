<!-- The chat of the party you are in, over the film or the page. Goes in the player layer. Nothing is sent anywhere: `talk` makes friends answer. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Chat, screen, type Hands, type Held, type Who } from '../../coastal';
  import { people } from '../hub/people';
  import type { Hub } from '../hub/sidebar.svelte';
  import Among from '../player/Among.svelte';
  import type { Playback } from '../player/playback.svelte';
  import Sets from '../player/Sets.svelte';
  import type { Talk } from './talk.svelte';
  let { hub, talk, party, shown = true, above = 0, keys = false, open = $bindable(false), playback, hands, volume = $bindable(70) }: {
    hub: Hub;
    talk: Talk;
    /** Which party it is. Another one starts anew, and without one there is no chat. */
    party: string | undefined;
    /** Lets the pill step aside along with the controls of a film. */
    shown?: boolean;
    /** How high what stands under it is, in px. */
    above?: number;
    /** Enter, C and R are for the chat: over a film, with nothing else in front. */
    keys?: boolean;
    /** Someone writes. Hand it to `Whole` as `quiet`. */
    open?: boolean;
    /** With both, its pill holds the controls of what has the whole screen. Hand the same `hands` to `Whole`, which needs them. */
    playback?: Playback; hands?: Hands;
    volume?: number;
  } = $props();
  const you = $derived.by((): Who | undefined => { const me = people.find(({ id }) => id === hub.me); return me && { name: me.name, art: me.face }; });
  $effect(() => { if (!party) return; untrack(() => talk.begin()); return () => { talk.stop(); talk.lines = []; open = false; }; });
  const player = $derived.by((): Held | undefined => {
    if (!playback?.whole || !hands) return;
    const { last: playing, flip, stop, seek, back, skip } = playback, song = playing.kind === 'song';
    return { hands, playing, host: playback.host, volume: screen.phone ? undefined : volume, muted: playback.muted, onplay: flip, onstop: stop, onseek: seek, onback: back, onskip: skip,
      onvolume: (to) => { volume = to; playback.muted = false; }, onmute: () => { playback.muted = !playback.muted; },
      pages: [...(song ? [] : [{ id: 'set', icon: 'subtitles' as const, label: 'Subtitles, sound and quality', content: sets }]), ...(playback.among ? [{ id: 'list', icon: 'list' as const, label: song ? 'Up next' : 'Episodes', content: list }] : [])] };
  });
</script>

{#snippet sets()}{#if playback}<Sets {playback} />{/if}{/snippet}
{#snippet list()}{#if playback}<Among {playback} />{/if}{/snippet}

<Chat lines={talk.lines} {player} alone={!party} {you} felt={talk.felt} bind:open at={hub.settings.now['pill-side'] as 'right' | 'left' | 'middle'} aside={hub.open || !!hub.place} {above} {keys} shown={(!!party || !!player) && shown} onsend={talk.send} onreact={talk.react} ongone={talk.gone} />
