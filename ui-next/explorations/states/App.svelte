<!-- Coast when there is nothing to show, or not yet. The frame is the agreed one: search top left with the way round
     inside it, no left sidebar, the hub on the right. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte'; import Button from '../../components/Button.svelte'; import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte'; import { setCoast, type Page } from '../demo/coast.svelte'; import Pill from '../demo/frame/Pill.svelte'; import HubSide from '../demo/frame/HubSide.svelte'; import Rail from '../demo/frame/Rail.svelte';
  import { Demo, states, takes } from './states.svelte'; import Search from './Search.svelte'; import Switch from './Switch.svelte'; import View from './View.svelte'; import HubStates from './HubStates.svelte';
  const d = new Demo(), moves = makeMoves(feels.push), query = new URLSearchParams(location.search); setCoast(d); setHub(d); setMoves(() => moves); onDestroy(() => d.stop());
  const full = (p: Side): Page => p.kind === 'title' ? { kind: 'title', id: p.id } : p.kind === 'friend' ? { kind: 'person', id: p.id } : p.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : p.kind === 'inbox' ? { kind: 'activity' } : p.kind === 'profiles' ? { kind: 'person', id: d.profile } : p;
  setNav({ go: (p: Side, e?: Event) => d.app.go(full(p), e), back: () => d.app.back(), home: () => d.app.home() } as unknown as Nav);
  let width = $state(innerWidth), top = $state(0); const phone = $derived(width < 768), SIDE = 408, R = $derived(phone ? 0 : d.right ? SIDE - 24 : 56);
  function read() { const [look, state] = location.hash.slice(1).split('-'); d.held = query.has('hold'); d.show(states.find(s => s.id === state)?.id ?? 'loading', takes.find(t => t.id === look)?.id ?? 'sky'); } read(); if (query.has('hub')) d.right = true;
  const shut = $derived(!d.clear && (d.state === 'loading' && d.look !== 'last' || d.state === 'empty'));
  $effect(() => { d.parts = shut ? { home: hub } : { row }; });
  // Away from the page there is no title to read, so say what happened.
  const said = $derived(d.clear ? '' : d.trying ? 'Trying again' : states.find(s => s.id === d.state)!.name);
</script>
{#snippet hub()}<HubStates what="home" />{/snippet}{#snippet row()}<HubStates what="row" />{/snippet}
<svelte:window bind:innerWidth={width} onhashchange={read} />
<div class="demo" style={moves.css} style:--slide="0px" style:--shift="0px" style:--right={`${R}px`} style:--room={`calc(100vw - 2 * var(--page) - ${R}px)`} style:--l={0} style:--r={d.amount.right}>
  <main inert={phone && d.right || d.picking}><Pages trail={d.app} solid onscroll={y => top = y}>{#snippet children(page)}<View {page} {phone} />{/snippet}</Pages></main>
  {#if top > 24}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
  <header class="corner" class:away={phone && d.right} inert={phone && d.right}>{#if d.app.deep}<span class="back" in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => d.app.back()} /></span>{/if}<Search {phone} room={phone ? width - 44 - d.pill - (d.app.deep ? 48 : 0) : width - 96 - (d.right ? SIDE : d.pill + 24) - (d.app.deep ? 52 : 0)} /></header>
  <Rail {phone} /><HubSide /><Pill {phone} /><p class="sr" role="status">{said}</p>
  {#if !query.has('bare')}<Switch />{/if}
</div>
<style>
  .demo { position: fixed; inset: 0; background: #000; --veil: 150%; } .demo :global(.shell[data-side=right]) { --veil: 136%; } main { position: absolute; inset: 0; } .haze { position: fixed; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; }
  .corner { position: fixed; z-index: 23; top: 20px; left: var(--page); display: flex; align-items: flex-start; gap: 12px; transition: opacity var(--action-feedback); } .back { padding-top: 4px; } .away { opacity: 0; } .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-width: 767px) { .corner { top: 16px; left: 16px; gap: 8px; } }
</style>
