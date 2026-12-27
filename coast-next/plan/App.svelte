<!-- The ideas for planning a party, each in the sidebar over the page it starts from. The bar at the foot goes from one to the next, and changes where it starts. `#5` in the address is where a link can go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Dock, Edge, Frame, Hands, Player, Segmented, Stack, Surface, Swap, screen, type NoteContent } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import { people as home } from '../hub/people';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import FullScreen from '../player/Whole.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import Collection from '../spruce/Collection.svelte';
  import { movie, wide as pictureOf } from '../spruce/data';
  import { Foot, type Does } from '../spruce/ideas.svelte';
  import Movie from '../spruce/Movie.svelte';
  import { begin } from '../title/play';
  import After from './After.svelte';
  import Evening from './Evening.svelte';
  import Night from './Night.svelte';
  import Offers from './Offers.svelte';
  import Steps from './Steps.svelte';
  import Theirs from './Theirs.svelte';
  import Ticket from './Ticket.svelte';
  import Together from './Together.svelte';
  import { ideas } from './ideas';
  import { Plan, and, clocked, type From } from './plan.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands(), foot = new Foot();
  provideBar(search);
  const alone = $derived(screen.phone && search.open), me = { name: home[0]!.name, art: home[0]!.face };
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0);

  const numberIn = () => { const asked = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === asked) ? asked : 1; };
  let number = $state(numberIn()), from = $state<From>(untrack(() => ideas[numberIn() - 1]!.from)), plan = $state.raw(untrack(() => made())), many = 0;
  const idea = $derived(ideas[number - 1]!);
  /** What each idea starts with. The last two are further on, so theirs is filled in. */
  function made() {
    const { as } = ideas[number - 1]!, plan = new Plan(from);
    if (as === 'after' || as === 'theirs') { plan.at = 20 * 60 + 30; plan.who = as === 'after' ? ['Joss', 'Devi', 'Mira', 'Theo'] : ['Devi', 'Mira', 'Joss']; }
    return plan;
  }
  const opens = () => {
    const theirs = idea.as === 'theirs', id = `plan ${number} ${from} ${plan.asked && !plan.offers.length} ${many}`;
    hub.beside = { id, title: theirs ? `${me.name} asks you along` : plan.asked && !plan.offers.length ? 'Your party' : 'Plan a party', content: planner, foot: asks };
  };
  /** Begins again, with what the place it starts from knows. */
  const start = () => { plan.stop(); plan = made(); many += 1; if (idea.as === 'after') plan.ask(); opens(); };
  const go = (to: number) => { number = ((to - 1 + ideas.length) % ideas.length) + 1; from = ideas[number - 1]!.from; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); start(); };
  $effect(() => { untrack(start); return () => plan.stop(); });
  // Asked, or gone back to: another page of the same sidebar.
  $effect(() => { void [plan.asked, plan.offers.length > 0]; untrack(() => { if (hub.beside) opens(); }); });
  $effect(() => { const hear = () => { if (numberIn() !== number) go(numberIn()); }; addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  const ends = () => { hub.beside = undefined; plan.stop(); plan = made(); };

  const does: Does = { saved: (id) => search.later.includes(id), keep: (id) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; }, open: () => {}, play: (one, begins, pick) => begin(playback, one, pick, begins), go: () => {}, meet: () => {}, plan: () => (plan.asked ? opens() : start()) };
  /** In the sidebar's own rows: the way in, and once everyone is asked the party itself. */
  const row = $derived<NoteContent>(plan.asked && !plan.offers.length ? { id: 'plan', title: plan.name, line: plan.when, art: plan.titles[0] && pictureOf(plan.titles[0]), faces: [me, ...plan.faces], big: true, open: opens } : { id: 'plan', icon: 'party', title: 'Plan a party', open: () => { from = 'nothing'; start(); } });
  const switches = $derived(!clean && !playback.there && !alone && (!hub.open || !screen.narrow));
  const froms = [{ value: 'movie', label: 'A movie' }, { value: 'friend', label: 'A friend' }, { value: 'nothing', label: 'The sidebar' }, { value: 'set', label: 'A collection' }];
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.there) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet planner()}
  {#if idea.as === 'theirs'}<Theirs {plan} host={me} />
  {:else if plan.asked && !plan.offers.length}<After {plan} you={me} onend={ends} />
  {:else if idea.as === 'evening'}<Evening {plan} />
  {:else if idea.as === 'together'}<Together {plan} />
  {:else if idea.as === 'steps'}<Steps {plan} />
  {:else if idea.as === 'offers'}<Offers {plan} />
  {:else if idea.as === 'night'}<Night {plan} />
  {:else}<Ticket {plan} {from} />{/if}
{/snippet}
<!-- The one button everything leads to. It says what is still open. -->
{#snippet asks()}
  {#if idea.as === 'theirs'}
    {#if plan.answers.Joss === 'yes'}<Button tinted tone="danger" danger label="Can’t go" onclick={() => (plan.answers = {})} />{:else}<Button tinted tone="success" label="I’m in" onclick={() => (plan.answers = { Joss: 'yes' })} />{/if}
  {:else if plan.asked && plan.offers.length}<Button tinted tone="success" label={plan.best && Object.keys(plan.votes).length ? `Make it ${clocked(plan.best).replace(/^T/, 't').replace(/^t(ue|hu)/, 'T$1')}` : 'Waiting for answers'} disabled={!Object.keys(plan.votes).length} onclick={() => plan.best && plan.settle(plan.best)} />
  {:else if plan.asked}<Button icon="play" label="Start now" onclick={() => { if (plan.titles[0]) does.play(plan.titles[0]); }} />
  {:else if idea.as === 'steps' && (plan.next || !plan.answered)}<Button label="Next" disabled={!plan.answered} onclick={() => { if (plan.next) plan.step = plan.next; }} />
  {:else}<Button tinted tone="success" disabled={!!plan.missing} label={plan.missing ?? `${plan.now ? 'Start with' : 'Ask'} ${and(plan.who)}`} onclick={plan.ask} />{/if}
{/snippet}
{#snippet content()}
  <Swap id={from === 'set' ? 'set' : 'movie'} what={from === 'set' ? 'set' : 'movie'}>{#snippet children(page, here)}{@const covered = search.open || playback.there || !here}
    {#if page === 'set'}<Collection as="order" {does} {foot} {covered} />{:else}<Movie as="plain" {does} {foot} {covered} />{/if}
  {/snippet}</Swap>
{/snippet}
{#snippet stage()}<FullScreen {playback} covered={hub.open} {hands} bind:volume={search.set.volume} bind:controls bind:stands />{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={[row, ...playback.row]} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet list()}{#each ideas as { number: to, name } (to)}<Cell label={`${to}. ${name}`} pressed={to === number} onclick={() => go(to)} />{/each}{/snippet}
{#snippet toast()}{#if switches}<Dock at={screen.narrow ? 'bottom' : 'left'}><Stack center={screen.narrow} gap="nest">
  {#if number < 7}<Segmented label="Where it starts" options={froms} bind:value={() => from, (to) => { from = to as From; start(); }} />{/if}
  <Surface fit><Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} /><Button label={`${number}. ${idea.name}`} menu={list} /><Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} /></Surface>
</Stack></Dock>{/if}{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
