<!-- The ideas for the missing pages, each in its place in Coast, with everything round it. The bar at the foot goes from one to the next. `#5` in the address is where a link can go. -->
<script lang="ts">
  import { Button, Cell, Dock, Edge, Frame, Hands, Player, Segmented, Stack, Surface, Swap, screen } from '../../coastal';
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
  import Aside from './Aside.svelte';
  import { castOf, doing, houses, person } from './data';
  import Discover from './Discover.svelte';
  import House from './House.svelte';
  import { ideas, type Does } from './ideas';
  import Person from './Person.svelte';
  import Profile from './Profile.svelte';
  import Whole from './Whole.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands();
  provideBar(search);
  search.later = doing.flatMap(({ one, facts }) => ('saved' in facts ? [one.id] : []));
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0);

  const numberIn = () => { const asked = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === asked) ? asked : 1; };
  let number = $state(numberIn()), which = $state<string>(houses[0].id), whose = $state('yours'), opened = $state<string>(), asked = $state<{ name: string; art?: string; line?: string }>();
  const idea = $derived(ideas.find((one) => one.number === number)!), house = $derived(houses.find(({ id }) => id === which)!);
  /** The page of a title that was opened from one of them, or the one idea 2 starts on. */
  const at = $derived(opened ?? (number === 2 ? person.lead.id : undefined)), found = $derived(at ? title(at) : undefined);
  const go = (to: number) => { opened = undefined; hub.beside = undefined; asked = undefined; number = ((to - 1 + ideas.length) % ideas.length) + 1; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); };
  const open = (id: string) => { opened = id; scrollTo(0, 0); };
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  const does: Does = {
    saved: (id) => search.later.includes(id), keep, open, play: (one, start) => begin(playback, one, undefined, start), go,
    person: () => go(1), house: (id) => { which = id; if (idea.of !== 'house') go(16); else scrollTo(0, 0); },
  };
  const meet = (name: string) => { const one = castOf.find((person) => person.name === name); asked = { name, art: one?.art, line: one?.as }; hub.beside = { id: name, title: 'Cast and crew', content: about, gone: () => { asked = undefined; } }; };
  $effect(() => { const hear = () => go(numberIn()); addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  const page = $derived(found && { ...(pageOf(found.id)?.page ?? {}), ...(found.id === person.lead.id && { people: castOf }) });
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.there) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet about()}{#if asked}<Swap fit="high" id={asked.name} what={asked}>{#snippet children(one)}<Aside {...one} {does} />{/snippet}</Swap>{/if}{/snippet}
{#snippet content()}
  <Swap id={[number, at, idea.of && !opened ? (idea.of === 'who' ? whose : which) : ''].join(' ')} what={{ idea, found, page, house, who: whose }}>
    {#snippet children({ idea: { number }, found, page, house, who }, here)}
      {@const covered = search.open || playback.there || !here}
      {#if found}<TitlePage title={found} page={page!} alike={alike(found)} saved={does.saved} owner {covered} onplace={() => {}} onsave={keep} onplay={(...what) => begin(playback, ...what)} onopen={open} onperson={meet} />
      {:else if number === 1 || number === 3}<Person as={number === 1 ? 'known' : 'roles'} {does} {covered} />
      {:else if number === 16}<House as="one" it={house} {does} {covered} />
      {:else if number < 7}<House as={number === 4 ? 'wall' : number === 5 ? 'time' : 'all'} it={house} {does} {covered} />
      {:else if number < 11}<Discover as={number === 7 ? 'front' : number === 8 ? 'doors' : number === 9 ? 'one' : 'sentence'} {does} {covered} />
      {:else if number < 14}<Profile as={number === 11 ? 'cover' : number === 12 ? 'shelf' : 'two'} yours={who === 'yours'} {does} {covered} onfriend={() => { whose = 'mira'; scrollTo(0, 0); }} />
      {:else}<Whole as={number === 14 ? 'cast' : 'alike'} {does} />{/if}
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
{#snippet toast()}
  {#if !clean && !playback.there && !hub.open && !alone}<Dock at="bottom"><Stack center gap="nest">
    {#if !opened && idea.of === 'house'}<Segmented label="Which one" options={houses.map(({ id, name, kind }) => ({ value: id, label: `${name}, ${kind.toLowerCase()}` }))} bind:value={which} />{:else if !opened && idea.of === 'who'}<Segmented label="Whose" options={[{ value: 'yours', label: 'Yours' }, { value: 'mira', label: 'Mira’s' }]} bind:value={whose} />{/if}
    <Surface fit>
      <Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} />
      {#if opened}<Button bare={false} icon="arrowLeft" label={`Back to ${number}`} onclick={() => { opened = undefined; }} />{:else}<Button label={`${number}. ${idea.name}`} menu={list} />{/if}
      <Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} />
    </Surface></Stack></Dock>{/if}
{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
