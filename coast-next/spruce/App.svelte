<!-- The ideas for the pages of a movie, a show and a collection, each in its place in Coast. The bar at the foot goes from one to the next. `#5` in the address is where a link can go. -->
<script lang="ts">
  import { Button, Cell, Cells, Dock, Edge, Frame, Hands, Player, Profile, Segmented, Stack, Surface, Swap, screen } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import FullScreen from '../player/Whole.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { title } from '../search/brain/library';
  import SearchBar from '../search/SearchBar.svelte';
  import { alike, pageOf } from '../title/library';
  import { begin } from '../title/play';
  import TitlePage from '../title/TitlePage.svelte';
  import Collection from './Collection.svelte';
  import { movie, set, show } from './data';
  import { Foot, ideas, type Does, type Where } from './ideas.svelte';
  import Movie from './Movie.svelte';
  import Show from './Show.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands(), foot = new Foot();
  provideBar(search);
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0);

  const numberIn = () => { const asked = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === asked) ? asked : 1; };
  let number = $state(numberIn()), where = $state<Where>('half'), opened = $state<string>(), asked = $state<{ name: string; art?: string; line?: string }>();
  const idea = $derived(ideas.find((one) => one.number === number)!), found = $derived(opened ? title(opened) : undefined);
  const go = (to: number) => { opened = undefined; hub.beside = undefined; asked = undefined; where = 'half'; number = ((to - 1 + ideas.length) % ideas.length) + 1; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); };
  const open = (id: string) => { opened = id; scrollTo(0, 0); };
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  const meet = (name: string) => {
    const people = [movie, show].flatMap(({ id }) => pageOf(id)?.page.people ?? []), one = people.find((person) => person.name === name) ?? set.people.find((person) => person.name === name);
    asked = { name, art: one?.art, line: one?.as }; hub.beside = { id: name, title: 'Cast and crew', content: about, gone: () => { asked = undefined; } };
  };
  const does: Does = { saved: (id) => search.later.includes(id), keep, open, play: (one, start, pick) => begin(playback, one, pick, start), go, meet };
  $effect(() => { const hear = () => { if (numberIn() !== number) go(numberIn()); }; addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  const switches = $derived(!clean && !playback.there && !hub.open && !alone), line = $derived(!playback.there && !hub.open && !alone && !found ? foot.line : undefined);
  const wheres = [{ value: 'new', label: 'Not seen' }, { value: 'half', label: 'Halfway' }, { value: 'seen', label: 'Seen' }];
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.there) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet about()}{#if asked}<Swap fit="high" id={asked.name} what={asked}>{#snippet children(one)}<Stack><Profile {...one} /><Cells title="In your library">{#each set.titles.filter(({ here }) => here) as title (title.id)}<Cell art={title.wide ?? undefined} label={title.name} line={String(title.year ?? '')} onclick={() => open(title.id)} />{/each}</Cells></Stack>{/snippet}</Swap>{/if}{/snippet}
{#snippet content()}
  <Swap id={`${number} ${opened ?? ''}`} what={{ idea, found }}>
    {#snippet children({ idea: { as, page }, found }, here)}
      {@const covered = search.open || playback.there || !here}
      {#if found}<TitlePage title={found} page={pageOf(found.id)?.page ?? {}} alike={alike(found)} saved={does.saved} owner {covered} onplace={() => {}} onsave={keep} onplay={(...what) => begin(playback, ...what)} onopen={open} onperson={meet} />
      {:else if page === 'Movie'}<Movie {as} {where} {does} {foot} {covered} />
      {:else if page === 'Show'}<Show {as} {does} {foot} {covered} />
      {:else}<Collection {as} {does} {foot} {covered} />{/if}
    {/snippet}
  </Swap>
{/snippet}
{#snippet stage()}<FullScreen {playback} covered={hub.open} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet list()}{#each ideas as { number: to, page, name } (to)}<Cell label={`${to}. ${name}`} value={page} pressed={to === number} onclick={() => go(to)} />{/each}{/snippet}
{#snippet chooses()}
  {#if !opened && idea.where}<Segmented label="How far you are" options={wheres} bind:value={() => where, (to) => (where = to as Where)} />{/if}
  <Surface fit>
    <Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} />
    {#if opened}<Button bare={false} icon="arrowLeft" label={`Back to ${number}`} onclick={() => { opened = undefined; }} />{:else}<Button label={`${number}. ${idea.name}`} menu={list} />{/if}
    <Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} />
  </Surface>
{/snippet}
{#snippet toast()}
  <!-- The line belongs to the page and stands in the middle. What goes from idea to idea steps aside for it, or stands over it on a phone. -->
  {#if line && screen.narrow}<Dock at="bottom" wide><Stack gap="nest">{#if switches}<Stack center gap="nest">{@render chooses()}</Stack>{/if}{@render line()}</Stack></Dock>
  {:else}
    {#if line}<Dock at="bottom" wide>{@render line()}</Dock>{/if}
    {#if switches}<Dock at={line ? 'left' : 'bottom'}><Stack center={!line} gap="nest">{@render chooses()}</Stack></Dock>{/if}
  {/if}
{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
