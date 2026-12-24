<!-- The shared demo frame, showing browsing. Only the pages in the middle are new. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte';
  import Button from '../../components/Button.svelte'; import Label from '../../components/Label.svelte';
  import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte';
  import { Coast, setCoast, type Page } from '../demo/coast.svelte';
  import Places from '../demo/frame/Places.svelte'; import Command from '../demo/frame/Command.svelte'; import Pill from '../demo/frame/Pill.svelte'; import HubSide from '../demo/frame/HubSide.svelte'; import Rail from '../demo/frame/Rail.svelte'; import Picker from '../demo/frame/Picker.svelte'; import Controls from './Controls.svelte'; import BrowsePage from './BrowsePage.svelte'; import { Browse, scenes, setBrowse, type Way } from './browse.svelte';
  const coast = new Coast(), moves = makeMoves(feels.push), query = new URLSearchParams(location.search);
  setCoast(coast); setHub(coast); setMoves(() => moves); onDestroy(() => coast.stop());
  // The exploration parts ask for sidebar pages. Out here the same things open as full pages.
  const full = (p: Side): Page => p.kind === 'title' ? { kind: 'title', id: p.id } : p.kind === 'friend' ? { kind: 'person', id: p.id } : p.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : p.kind === 'inbox' ? { kind: 'activity' } : p.kind === 'profiles' ? { kind: 'person', id: coast.profile } : p;
  setNav({ go: (p: Side, e?: Event) => coast.app.go(full(p), e), back: () => coast.app.back(), home: () => coast.app.home() } as unknown as Nav);
  let width = $state(innerWidth), top = $state(0);
  const phone = $derived(width < 768), SIDE = 408;
  const browse = new Browse(coast); setBrowse(browse);
  // #pick-full, #albums-beside, #home-full: an idea and a take, so either can be linked to.
  function route() { const [id, way] = location.hash.slice(1).split('-'); if (way === 'full' || way === 'beside') browse.way = way as Way; return scenes.find(s => s.id === id) ?? (id === 'home' ? undefined : scenes[0]); }
  const first = route(); if (first?.id === 'pick') { coast.app.go(first.page); coast.app.still = true; } else if (first) { browse.visit(first.id); coast.app.still = true; }
  if (width >= 1000 && !query.has('closed')) coast.left = true; if (query.has('hub')) coast.right = true;
  // Two sides need room. Without it, opening one puts the other away.
  let was = { left: false, right: false };
  $effect(() => { const { left, right } = coast; if (left && right && width < 1280) { if (was.left) coast.left = false; else coast.right = false; } was = { left: coast.left, right: coast.right }; });
  const L = $derived(!phone && coast.left ? SIDE - 24 : 0), R = $derived(phone ? 0 : coast.right ? SIDE - 24 : coast.take.slim === 'pill' ? 0 : 56);
  const middle = $derived(phone ? Math.max(0, width - 64 - 16 - 8 - coast.pill) : Math.max(180, width - 2 * Math.max(L ? L + 24 : 180, coast.right ? SIDE : 230) - 32));
  // One thing happens on its own, once, so the pill gets to speak.
  const hello = setTimeout(() => { if (!coast.right && !coast.finding && !query.has('quiet')) coast.say({ art: 'winterkeep', text: 'Winterkeep is ready', line: 'You asked for it on Monday', go: { kind: 'requests' } }); }, 6000); onDestroy(() => clearTimeout(hello));
</script>
<svelte:window bind:innerWidth={width} onhashchange={() => { const s = route(); if (s) browse.visit(s.id); }} />
<div class="demo" style={moves.css} style:--slide={phone ? '0px' : `${coast.amount.left * (SIDE - 24)}px`} style:--shift={`${L}px`} style:--right={`${R}px`} style:--room={`calc(100vw - 2 * var(--page) - ${L + R}px)`} style:--middle={`${middle}px`} style:--l={coast.amount.left} style:--r={coast.amount.right}>
  <main inert={phone && (coast.left || coast.right) || coast.picking}><Pages trail={coast.app} solid onscroll={y => top = y}>{#snippet children(page)}<BrowsePage {page} {phone} />{/snippet}</Pages></main>
  {#if top > 24}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
  <header class="corner" inert={coast.picking}>
    {#if coast.app.deep}<span in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => coast.app.back()} /></span>{/if}
    <span class="menu" class:gone={coast.left && !phone} inert={coast.left && !phone}><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'menu', label: 'Places' }} onclick={() => coast.left = true} />{#if !phone && !coast.app.deep}<Label icon="coast" text="Coast" scale="large" />{/if}</span>
  </header>
  <Command {phone} squeezed={phone && middle < 72} />
  <Rail {phone} /><Places /><HubSide {phone} /><Pill {phone} />
  {#if coast.picking}<Picker />{/if}
  {#if !query.has('bare')}<Controls />{/if}
</div>
<style>
  .demo { position: fixed; inset: 0; background: #000; --veil: 120%; } .demo :global(.shell[data-side=right]) { --veil: 136%; } main { position: absolute; inset: 0; } .haze { position: fixed; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; }
  .corner { position: fixed; z-index: 12; top: 24px; left: var(--page); display: flex; align-items: center; gap: 12px; translate: var(--slide) 0; } .menu { display: flex; align-items: center; gap: 12px; transition: opacity var(--action-feedback); } .gone { opacity: 0; }
  @media (max-width: 767px) { .corner { top: 20px; left: 16px; } .corner > span + .menu { display: none; } }
</style>
