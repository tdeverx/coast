<!-- Toasts and notifications as one thing. The demo frame, with search top left and the hub on the right. -->
<script lang="ts">
  import { onDestroy } from 'svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte'; import Button from '../../components/Button.svelte';
  import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte'; import { setCoast, type Page } from '../demo/coast.svelte'; import AppPage from '../demo/pages/AppPage.svelte'; import HubSide from '../demo/frame/HubSide.svelte';
  import { setTalk, Talk, ways } from './talk.svelte'; import Find from './Find.svelte'; import Pill from './Pill.svelte'; import Isle from './Isle.svelte'; import Caption from './Caption.svelte'; import Activity from './Activity.svelte'; import Home from './Home.svelte'; import Watching from './Watching.svelte'; import Controls from './Controls.svelte';
  const talk = new Talk(), moves = makeMoves(feels.push), query = new URLSearchParams(location.search); setTalk(talk); setCoast(talk); setHub(talk); setMoves(() => moves); onDestroy(() => talk.stop());
  const full = (p: Side): Page => p.kind === 'title' ? { kind: 'title', id: p.id } : p.kind === 'friend' ? { kind: 'person', id: p.id } : p.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : p.kind === 'inbox' ? { kind: 'activity' } : p.kind === 'profiles' ? { kind: 'person', id: talk.profile } : p;
  setNav({ go: (p: Side, e?: Event) => talk.app.go(full(p), e), back: () => talk.app.back(), home: () => talk.app.home() } as unknown as Nav);
  let width = $state(innerWidth), top = $state(0), hello: ReturnType<typeof setTimeout>[] = []; const phone = $derived(width < 768), R = $derived(!phone && talk.right ? 384 : 0);
  const named = () => ways.find(w => w.id === location.hash.slice(1))?.id; talk.way = named() ?? 'island'; if (query.has('hub')) talk.right = true;
  // Two things happen on their own, once. Touch the controls and it is yours.
  const touched = () => hello.forEach(clearTimeout); if (!query.has('quiet')) hello = [setTimeout(() => talk.send('ready'), 1600), setTimeout(() => talk.send('bea'), 9500)]; onDestroy(touched);
  let was = talk.still; $effect(() => { const now = talk.still; if (was && !now) setTimeout(() => talk.release(), 500); was = now; });
  $effect.pre(() => { talk.parts = { home, activity }; });
  if (query.has('test')) (window as unknown as { talk: Talk }).talk = talk;
</script>
{#snippet home()}<Home />{/snippet}{#snippet activity(all: boolean)}<Activity full={all} />{/snippet}
<svelte:window bind:innerWidth={width} onhashchange={() => talk.way = named() ?? talk.way} onkeydowncapture={e => { if (e.key === 'Escape' && talk.up.length && !talk.finding) { e.stopPropagation(); talk.lower(talk.front!); } }} />
<div class="demo" style={moves.css} style:--slide="0px" style:--shift="0px" style:--right={`${R}px`} style:--room={`calc(100vw - 2 * var(--page) - ${R}px)`} style:--r={talk.amount.right}>
  <main inert={phone && talk.right || talk.watching}><Pages trail={talk.app} solid onscroll={y => top = y}>{#snippet children(page)}<AppPage {page} {phone} />{/snippet}</Pages></main>
  {#if top > 24}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
  <header class="corner" inert={talk.watching}>{#if talk.app.deep}<span class="back" in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => talk.app.back()} /></span>{/if}<Find {phone} /></header>
  <HubSide />{#if talk.watching}<Watching />{/if}
  {#if talk.way === 'island' || talk.way === 'glass'}<Isle {phone} glass={talk.way === 'glass'} />{:else}<Pill {phone} />{/if}{#if talk.way === 'caption'}<Caption {phone} />{/if}
  <p class="sr-only" role="status" aria-live="polite">{talk.spoken}</p>
  {#if !query.has('bare')}<Controls {phone} {touched} />{/if}
</div>
<style>
  .demo { position: fixed; inset: 0; background: #000; } .demo :global(.shell[data-side=right]) { --veil: 136%; } main { position: absolute; inset: 0; } .haze { position: fixed; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; }
  .corner { position: fixed; z-index: 17; top: 20px; left: var(--page); display: flex; align-items: flex-start; gap: 8px; } .back { padding-top: 4px; } @media (max-width: 767px) { .corner { top: 16px; } }
</style>
