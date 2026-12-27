<!-- For You, with one difference: stay on a card and it grows into a large one that plays its trailer. What stands at the foot on the left says how. -->
<script lang="ts">
  import { Button, Dock, Edge, Frame, Hands, Hero, Page, Player, Stack, screen, type Featured } from '../../coastal';
  import { FrameRate } from '../../coastal/tools';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import { Playback } from '../player/playback.svelte';
  import Whole from '../player/Whole.svelte';
  import { goingOf, savedAtFirst, unseen } from '../progress/titles';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { featured, heroOf, made, type Title } from '../search/brain/library';
  import SearchBar from '../search/SearchBar.svelte';
  import { pageOf } from '../title/library';
  import Marks from '../title/Marks.svelte';
  import { begin } from '../title/play';
  import { Growing, ways } from './growing.svelte';
  import Grown from './Grown.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';

  const asked = new URLSearchParams(location.search);
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), growing = new Growing(), hands = new Hands();
  growing.way = ways.find(({ id }) => id === asked.get('way')) ?? growing.way;
  search.later = savedAtFirst;
  provideBar(search);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  const titleOf = (id: string) => pageOf(id)!.title;
  const fresh = made.filter(({ id, medium }) => unseen[id] && medium === 'watch' && pageOf(id));
  const rows: { name: string; list: Title[]; look?: 'wide' | 'large' }[] = [
    { name: 'New to you', list: fresh.filter((title) => goingOf(title).type === 'film') },
    { name: 'With friends', list: fresh.filter((title) => goingOf(title).type === 'series') },
    { name: 'Because it is raining', list: from(4).map(({ id }) => titleOf(id)), look: 'wide' },
    { name: 'Worth a look', list: from(6).map(({ id }) => titleOf(id)).filter(({ id }) => !featured.some((one) => one.id === id)).slice(0, 4), look: 'large' },
    { name: 'From your library', list: from(1).map(({ id }) => titleOf(id)) },
  ];
  /** `?only=2` draws just that row, for looking at one thing on a slow machine. */
  const only = asked.get('only');
  const leads = featured.filter(({ id }) => pageOf(id)).map((item) => heroOf(titleOf(item.id), { note: item.why }));
  const save = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  const open = (id: string) => search.say(`${titleOf(id).name} would open here`);
  search.go = () => { search.say('Not in this concept'); return undefined; };
  const play = (title: Title, start?: boolean) => { if (title.here) begin(playback, title, undefined, start); else search.say('Not in the library'); };
  const covered = $derived(search.open || playback.there || hub.open), saved = (id: string) => search.later.includes(id);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0);
</script>

<svelte:window onkeydown={search.shortcut} />

{#snippet actions(it: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => open(it.id)} />
  <Marks title={titleOf(it.id)} saved={saved(it.id)} onplay={(start) => play(titleOf(it.id), start)} onsave={() => save(it.id)} />
{/snippet}
<!-- One trailer at a time: the one on top waits while a card has one. -->
{#snippet hero()}<Hero titles={leads} covered={covered || !!growing.up} {actions} />{/snippet}
{#snippet content()}
  <Page hero={only ? undefined : hero}>{#each only ? rows.filter((_, i) => only.includes(String(i))) : rows as row (row.name)}<Row {...row} {growing} {covered} {saved} onopen={open} onplay={play} onsave={save} />{/each}</Page>
  {#each growing.ups as up (up.key)}<Grown {up} {growing} {covered} saved={saved(up.title.id)} onopen={open} onplay={play} onsave={save} />{/each}
{/snippet}
{#snippet stage()}<Whole {playback} covered={hub.open} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={screen.phone && search.open} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<Stack across><SearchBar {room} small={screen.phone} /></Stack>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !(screen.phone && search.open)} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} shown={!(screen.phone && search.open) && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet toast()}{#if !asked.has('clean')}<Switch {growing} shown={!search.open && !hub.open && !playback.whole} />{/if}{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
{#if asked.has('fps')}<FrameRate />{/if}
