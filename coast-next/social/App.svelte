<!-- Ideas for the social page by number, in the whole of Coast: the menu, the search, the sidebar with your friends. The bar at the foot goes from one to the next. `#3` in the address is where a link can go. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Cell, Dock, Edge, Frame, Hands, Player, Stack, Surface, Swap, screen } from '../../coastal';
  import type { Beside } from '../../coastal/studio';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import FullScreen from '../player/Whole.svelte';
  import { Bar, provideBar } from '../search/brain/bar.svelte';
  import { title, type Title } from '../search/brain/library';
  import { alike, pageOf } from '../title/library';
  import { begin } from '../title/play';
  import TitlePage from '../title/TitlePage.svelte';
  import { wordsOf, type Post } from './feed';
  import Friend from './Friend.svelte';
  import Finder from './Finder.svelte';
  import { ideas, parts, type Does } from './ideas';
  import Pages from './Pages.svelte';
  import { one } from './pool';
  import Saying from './Saying.svelte';
  import Talk from './Talk.svelte';
  import { Told } from './told.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  const search = new Bar(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands(), told = new Told();
  provideBar(search);
  /** What is open needs the whole width on a phone, so the pill of the hub steps aside. */
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0);

  const numberIn = () => { const asked = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === asked) ? asked : 12; };
  let number = $state(numberIn()), opened = $state<string>(), about = $state.raw<Post>(), saying = $state.raw<Title>(), joined = $state.raw<string[]>([]);
  const idea = $derived(ideas.find((one) => one.number === number)!), found = $derived(opened ? title(opened) : undefined);
  const go = (to: number) => { opened = undefined; search.hide(); hub.open = false; told.only = 'all'; told.who = undefined; number = ((to - 1 + ideas.length) % ideas.length) + 1; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); };
  let was = 0, friendly = $state('');
  // Wherever a friend is pressed, also in the list in the sidebar, the new page of them comes up.
  $effect(() => { const id = hub.friend; if (id && number > 11) untrack(() => { const known = hub.friends.of(id); hub.home(); if (known) does.meet(known.name); }); });
  const open = (id: string) => { was = scrollY; opened = id; if (screen.narrow) hub.open = false; scrollTo(0, 0); };
  const back = () => { opened = undefined; void tick().then(() => scrollTo(0, was)); };
  const keep = (id: string) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; };
  const say = (about: Title) => { saying = about; hub.beside = { id: `say ${about.id}`, title: 'Say something', content: words }; };
  const does: Does = {
    open, club: () => go(13), play: (one) => begin(playback, one), go, keep, kept: (id) => search.later.includes(id), say,
    meet: (name) => { if (number < 12) return hub.meet(name.toLowerCase()); hub.beside = { id: `friend ${name}`, title: name, content: friend, named: true } as Beside; friendly = name; },
    talk: (post) => { about = post; hub.beside = { id: `talk ${post.id}`, title: wordsOf(post) ? 'What they said' : 'What they did', content: talk }; },
    join: (name) => { joined = joined.includes(name) ? joined.filter((one) => one !== name) : [...joined, name]; }, joined: (name) => joined.includes(name),
  };
  $effect(() => { const hear = () => { const to = numberIn(); if (to !== number) go(to); }; addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  // The one about saying something begins with that open, as it would be when the credits end.
  $effect(() => { if (number === 10) untrack(() => say(one('lanterns', 1))); });
  const foot = $derived(!playback.there && !hub.open && !(screen.phone && search.open));
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.there) return; if (event.key === 'Escape' && opened) back(); const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet talk()}{#if about}<Talk post={about} {told} {does} />{/if}{/snippet}
{#snippet words()}{#if saying}<Saying title={saying} onsay={(post) => { told.say(post); hub.open = false; }} />{/if}{/snippet}
{#snippet friend(_: boolean, page: { id: string })}<Friend name={page.id.slice(7) || friendly} {hub} {told} {does} />{/snippet}
{#snippet content()}<Swap id={[number, opened].join(' ')} what={{ found, number }}>{#snippet children({ found, number }, here)}
  {@const covered = search.open || playback.there || !here}
  {#if found}<TitlePage title={found} page={pageOf(found.id)?.page ?? {}} alike={alike(found)} saved={does.kept} owner {covered} onplace={() => {}} onsave={keep} onplay={(...what) => begin(playback, ...what)} onopen={open} />
  {:else}<Pages {number} {told} {does} {covered} />{/if}
{/snippet}</Swap>{/snippet}
{#snippet stage()}<FullScreen {playback} covered={hub.open} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<Finder {told} {room} narrows={!opened && [1, 2, 5, 6, 11, 12].includes(number)} before={opened || number === 13 ? 'Social' : undefined} onreturn={() => (opened ? back() : go(12))} onpress={() => { if (number === 13) go(12); opened = undefined; }} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet list()}{#each parts as part (part)}<Cell heading label={part} />{#each ideas.filter((one) => one.part === part) as { number: to, name } (to)}<Cell label={`${to}. ${name}`} pressed={to === number} onclick={() => go(to)} />{/each}{/each}{/snippet}
{#snippet toast()}{#if !clean && foot}<Dock at="bottom"><Stack center><Surface fit>
  <Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} />
  <Button label={`${number}. ${idea.name}`} menu={list} />
  <Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} />
</Surface></Stack></Dock>{/if}{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
