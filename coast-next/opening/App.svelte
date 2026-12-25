<!-- Ways to open a title from For You, and to go on to its episodes, in Coast's own shell. A button in the bar picks the way. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Caption, Dock, Edge, Frame, Hands, Opens, Player, Stack, Swap, screen, type NoteContent } from '../../coastal';
  import PartyChat from '../chat/PartyChat.svelte';
  import { Talk } from '../chat/talk.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { savedAtFirst } from '../progress/titles';
  import { Playback } from '../player/playback.svelte';
  import Whole from '../player/Whole.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import { alike, pageOf } from '../title/library';
  import { begin, type Pick } from '../title/play';
  import TitlePage from '../title/TitlePage.svelte';
  import type { Title } from '../search/brain/library';
  import Along from './Along.svelte';
  import Beside from './Beside.svelte';
  import Browse from './Browse.svelte';
  import Choice from './Choice.svelte';
  import { Going, nameOf, titleOf, type Layer, type Step } from './going.svelte';
  import Inside from './Inside.svelte';
  import { leadOf } from './leads';
  import { ways } from './ways';

  const asked = new URLSearchParams(location.search), clean = asked.has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), going = new Going(), hands = new Hands(), talk = new Talk(() => []);
  search.later = savedAtFirst;
  provideBar(search);
  going.way = ways[Number(asked.get('way') ?? 1) - 1] ?? ways[0]!;
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  // Only one of the two stands on the right.
  $effect(() => { if (hub.open) untrack(() => { if (going.in('side')) going.close(); }); });
  $effect(() => { if (going.in('side')) hub.open = false; });
  $effect(() => hub.stop);
  // The way back in the bar is the way back out of what is open, and what the search finds opens the same way.
  const own = $derived(!!going.top && !['under', 'top', 'side', 'peek', 'sheet', 'window'].includes(going.top.as));
  $effect(() => { search.trail = own ? [{ at: { world: 'watch', page: 'For You' }, top: 0 }, ...going.trail.slice(0, -1).map((step) => ({ at: { world: 'watch', page: nameOf(step) }, top: 0 }))] : []; });
  search.return = going.back;
  search.go = ({ title, page }) => { if (title && pageOf(title)) going.go(title, { name: 'Found' }); else if (page === 'For You') going.close(); else search.say('Not in this concept'); };
  hub.shows = (id) => { hub.open = false; going.go(id, { name: 'With friends' }); };
  const play = (title: Title, pick?: Pick, start?: boolean) => begin(playback, title, pick, start);
  // As a page of its own the home page is made again on the way back, and goes to where it was.
  const paged = $derived(going.in('page')?.steps.at(-1));
  let down = 0;
  const topOf = new Map<number, number>();
  let last: Step | undefined;
  $effect.pre(() => {
    const now = paged;
    untrack(() => {
      if (now === last) return;
      const deeper = now && (!last || now.key > last.key);
      if (deeper) { if (last) topOf.set(last.key, window.scrollY); else down = window.scrollY; }
      const to = deeper ? 0 : now ? (topOf.get(now.key) ?? 0) : down;
      last = now;
      void tick().then(() => window.scrollTo({ top: to }));
    });
  });
  const covered = $derived(search.open || playback.there || going.up.some(going.over));
  const layers = $derived(going.layers.filter(going.over));
  const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || hub.open || search.open || playback.whole || !going.top) return; event.preventDefault(); going.back(); };
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0), high = $state(0), said = $state<NoteContent>();
</script>

<svelte:window onclickcapture={going.press} onkeydown={(event) => { escape(event); search.shortcut(event); }} />

{#snippet content()}
  <Swap id={paged ? `page ${paged.key}` : 'home'} what={{ step: paged }}>{#snippet children({ step }, here)}
    {#if step}{@const title = titleOf(step.id)}
      <TitlePage {title} page={pageOf(step.id)!.page} alike={alike(title)} saved={(id) => search.later.includes(id)} covered={covered || !here} onplace={() => {}} onsave={keep} onplay={play} onopen={(id) => going.go(id)} />
    {:else}<Browse {going} covered={covered || !here} onplay={play} />{/if}
  {/snippet}</Swap>
{/snippet}

{#snippet opens(layer: Layer & { as: import('../../coastal').OpensAs })}
  {@const step = layer.steps.at(-1)!}
  {@const mine = layer.way.id}
  {#snippet list(step: Step)}<Along {step} {going} down />{/snippet}
  {#snippet foot(step: Step)}<Along {step} {going} />{/snippet}
  <Opens as={layer.as} open={layer.open} label={nameOf(step)} id={String(step.key)} what={step} covered={going.layers.indexOf(layer) < going.layers.findLastIndex((one) => one.open && going.over(one))}
    from={() => (step.id === layer.steps[0]!.id ? layer.steps[0]!.from : undefined)} art={leadOf(layer.steps[0]!).art}
    list={mine === 'split' ? list : undefined} foot={mine === 'strip' ? foot : undefined}
    onclose={() => going.shut(layer)} onback={layer.steps.length > 1 ? going.back : undefined} onstep={mine === 'window' ? going.step : undefined} ongone={() => going.gone(layer)}>
    {#snippet children(step, here)}<Inside {step} {going} here={here && !playback.there && !search.open} small={layer.as === 'peek'} full={mine === 'cinema'} onplay={play} />{/snippet}
  </Opens>
{/snippet}
{#snippet stage()}
  {#each layers as layer (layer.key)}{@render opens(layer)}{/each}
  {#if playback.there}<Whole {playback} covered={hub.open} under={said ? high : 0} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/if}
{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<Stack across>{@const out = screen.phone && own && !search.open}<Swap fit id={out ? 'back' : undefined} what={out || undefined}>{#snippet children()}<Button bare icon="left" label="Back" onclick={going.back} />{/snippet}</Swap><SearchBar {room} small={screen.phone} />{@const free = !search.open && !clean}<Swap fit id={free ? 'choice' : undefined} what={free || undefined}>{#snippet children()}<Choice {going} />{/snippet}</Swap></Stack>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!said && !controls} stands={high} /><Edge at="right" shade shown={hub.open || !!going.in('side')} />{/snippet}
{#snippet side()}<Beside {going} onplay={play} /><HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet player()}<PartyChat {hub} {talk} party={undefined} {playback} {hands} bind:volume={search.set.volume} shown={controls} />{/snippet}
{#snippet toast()}<Caption notes={playback.offer} above={stands} aside={hub.open} onleave={playback.stay} bind:saying={said} bind:stands={high} />{/snippet}

<Frame {content} stage={playback.there || layers.length ? stage : undefined} {bar} {blur} hub={side} {pill} {player} {toast} />
