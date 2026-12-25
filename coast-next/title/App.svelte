<!-- The page of a title in its place in Coast, with everything round it, and a choice of cases at the foot. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Caption, Dock, Edge, Frame, Hands, Player, Segmented, Swap, screen, type NoteContent } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import Place from '../search/Place.svelte';
  import Links from '../search/Links.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import Whole from '../player/Whole.svelte';
  import PartyChat from '../chat/PartyChat.svelte';
  import { Talk } from '../chat/talk.svelte';
  import { cases, placeOf } from './library';
  import { begin } from './play';

  const asked = new URLSearchParams(location.search), first = cases[Number(asked.get('case') ?? 0)] ?? cases[0]!;
  /** Without what is only there to try things. */
  const clean = asked.has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback();
  provideBar(search);
  /** Between a film on the whole screen and the pill that holds its controls. Nobody is here to talk to. */
  const hands = new Hands(), talk = new Talk(() => []);
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  const go = (id: string) => { const place = placeOf(id); if (place) search.go(place); };
  untrack(() => go(first.title.id));
  const seen = new Map<string, number>();
  const place = (id: string, seconds: number) => void seen.set(id, seconds);
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0), high = $state(0), said = $state<NoteContent>();
</script>

<svelte:window onkeydown={search.shortcut} />

{#snippet content()}
  <Swap id={[search.at.world, search.at.page, search.at.title].join(' ')} what={search.at}>
    {#snippet children(at, here)}<Place {at} later={search.later} covered={search.open || playback.there || !here} owner={hub.me === 'morgan'} from={(id) => seen.get(id)} onlater={keep} onplace={place} onplay={(...what) => begin(playback, ...what)} onopen={go} />{/snippet}
  </Swap>
{/snippet}
{#snippet stage()}<Whole {playback} covered={hub.open} under={said ? high : 0} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} over={search.paged} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet start()}<Links />{/snippet}{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!said && !controls} stands={high} /><Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet player()}<PartyChat {hub} {talk} party={undefined} {playback} {hands} bind:volume={search.set.volume} shown={controls} />{/snippet}
{#snippet toast()}
  <Caption notes={playback.offer} above={stands} aside={hub.open} onleave={playback.stay} bind:saying={said} bind:stands={high} />
  {#if !clean && !playback.there && !hub.open && !alone}<Dock at="bottom"><Segmented label="Which title" options={cases.map(({ name, title }) => ({ value: title.id, label: name }))} bind:value={() => search.at.title ?? '', go} /></Dock>{/if}
{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {player} {toast} />
