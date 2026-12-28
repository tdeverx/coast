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
  import Finds from './Finds.svelte';
  import Night from './Night.svelte';
  import Paper from './Paper.svelte';
  import Offers from './Offers.svelte';
  import Steps from './Steps.svelte';
  import Theirs from './Theirs.svelte';
  import Ticket from './Ticket.svelte';
  import Together from './Together.svelte';
  import Whole from './Whole.svelte';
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
  /** Whose side of it is up, once everyone is asked: yours, or that of the first who is. */
  let whose = $state<'you' | 'friend'>('you');
  let finding = $state(false);
  $effect(() => { if (plan.step !== 'what') finding = false; });
  const idea = $derived(ideas[number - 1]!), theirs = $derived(idea.as === 'theirs' || (whose === 'friend' && plan.asked)), friend = $derived(idea.as === 'theirs' ? 'Joss' : plan.who[0]!);
  /** Asked, with the time settled. The joined one is a party as soon as it is asked. */
  const party = $derived(plan.asked && (idea.as === 'whole' || !plan.offers.length));
  /** What each idea starts with. The last two are further on, so theirs is filled in. */
  function made() {
    const { as } = ideas[number - 1]!, plan = new Plan(from);
    if (as === 'after' || as === 'theirs') { plan.at = 20 * 60 + 30; plan.who = as === 'after' ? ['Joss', 'Devi', 'Mira', 'Theo'] : ['Devi', 'Mira', 'Joss']; }
    if (as === 'whole') plan.step = 'how';
    return plan;
  }
  const opens = () => {
    const id = `plan ${number} ${from} ${party} ${theirs} ${many}`;
    hub.beside = { id, title: theirs ? `${me.name} asks you along` : idea.as === 'whole' ? '' : party ? 'Your party' : 'Plan a party', content: planner, top: idea.as === 'whole' && !party && !theirs && plan.step === 'what' ? finds : undefined, foot: asks, back: idea.as === 'whole' && !plan.asked && plan.before ? () => { if (plan.before) plan.step = plan.before; } : undefined };
  };
  /** Begins again, with what the place it starts from knows. */
  const start = () => { plan.stop(); plan = made(); many += 1; whose = 'you'; if (idea.as === 'after') plan.ask(); opens(); };
  const go = (to: number) => { number = ((to - 1 + ideas.length) % ideas.length) + 1; from = ideas[number - 1]!.from; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); start(); };
  $effect(() => { untrack(start); return () => plan.stop(); });
  // Asked, or gone back to: another page of the same sidebar.
  $effect(() => { void [party, theirs, plan.step]; untrack(() => { if (hub.beside) opens(); }); });
  $effect(() => { const hear = () => { if (numberIn() !== number) go(numberIn()); }; addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  const ends = () => { hub.beside = undefined; plan.stop(); plan = made(); };

  const does: Does = { saved: (id) => search.later.includes(id), keep: (id) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; }, open: () => {}, play: (one, begins, pick) => begin(playback, one, pick, begins), go: () => {}, meet: () => {}, plan: () => (plan.asked ? opens() : start()) };
  /** Whether whoever is asked can make any of the times. */
  const can = $derived(Object.values(plan.votes).some((who) => who.includes(friend)));
  /** To the other side of the same party. Whoever is asked first has not answered yet. */
  const turns = (to: string) => { if (to === 'friend') plan.forgets(friend); whose = to as typeof whose; };
  /** In the sidebar's own rows: the way in, and once everyone is asked the party itself. */
  const row = $derived<NoteContent>(party ? { id: 'plan', title: plan.name, line: plan.when, art: plan.titles[0] && pictureOf(plan.titles[0]), faces: [me, ...plan.faces], big: true, open: opens } : { id: 'plan', icon: 'party', title: 'Plan a party', open: () => { from = 'nothing'; start(); } });
  const switches = $derived(!clean && !playback.there && !alone && (!hub.open || !screen.narrow));
  const froms = [{ value: 'movie', label: 'A movie' }, { value: 'friend', label: 'A friend' }, { value: 'nothing', label: 'The sidebar' }, { value: 'set', label: 'A collection' }];
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.there) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

<!-- The ticket stands over everything that is asked about it, and scrolls along. Empty it is the way to something to watch, and later to something else. -->
{#snippet ticket()}
  {#if theirs || party}<Paper {plan} faces={[]} />
  {:else}<Paper {plan} empty="Pick something to watch" onclick={() => { if (plan.step === 'what') finding = true; else plan.step = 'what'; }} />{/if}
{/snippet}
<!-- The search stays at hand while the list scrolls. -->
{#snippet finds()}<Finds {plan} bind:open={finding} />{/snippet}
{#snippet planner()}
  {#if theirs || party || (idea.as === 'whole' && plan.step !== 'how')}{@render ticket()}{/if}
  {#if theirs}<Theirs {plan} host={me} who={friend} />
  {:else if party}<After {plan} you={me} onend={ends} />
  {:else if idea.as === 'whole'}<Whole {plan} />
  {:else if idea.as === 'evening'}<Evening {plan} />
  {:else if idea.as === 'together'}<Together {plan} />
  {:else if idea.as === 'steps'}<Steps {plan} />
  {:else if idea.as === 'offers'}<Offers {plan} />
  {:else if idea.as === 'night'}<Night {plan} />
  {:else}<Ticket {plan} {from} />{/if}
{/snippet}
<!-- The one button everything leads to. It says what is still open. -->
{#snippet asks()}
  {#if theirs}
    {#if plan.answers[friend] === 'yes'}<Button tinted tone="danger" danger label="Can’t go" onclick={() => plan.says(friend, 'no')} />{:else}<Button tinted tone="success" label={plan.offers.length && !can ? 'Pick what you can make' : 'I’m in'} disabled={!!plan.offers.length && !can} onclick={() => plan.says(friend, 'yes')} />{/if}
  {:else if plan.asked && plan.offers.length}<Button tinted tone="success" label={plan.best && plan.voted ? `Make it ${clocked(plan.best).replace(/^T/, 't').replace(/^t(ue|hu)/, 'T$1')}` : 'Waiting for answers'} disabled={!plan.voted} onclick={() => plan.best && plan.settle(plan.best)} />
  {:else if plan.asked}<Button icon="play" label="Start now" onclick={() => { if (plan.titles[0]) does.play(plan.titles[0]); }} />
  {:else if idea.as === 'whole' && (plan.after || plan.missing)}<Button label={plan.has(plan.step) ? 'Next' : { how: 'Next', who: 'Pick who comes', what: 'Pick something', when: 'Pick a time' }[plan.step]} disabled={!plan.has(plan.step)} onclick={() => { const to = plan.after ?? plan.next; if (to) plan.step = to; }} />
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
  {#if idea.as === 'whole' && plan.asked}<Segmented label="Whose side" options={[{ value: 'you', label: 'Yours' }, { value: 'friend', label: `${friend}’s` }]} bind:value={() => whose, turns} />{:else if number < 7 || idea.as === 'whole'}<Segmented label="Where it starts" options={froms} bind:value={() => from, (to) => { from = to as From; start(); }} />{/if}
  <Surface fit><Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} /><Button label={`${number}. ${idea.name}`} menu={list} /><Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} /></Surface>
</Stack></Dock>{/if}{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
