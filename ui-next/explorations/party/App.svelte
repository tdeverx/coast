<!-- Everyday Coast's frame with a party in it. The places, search, pill, slim bar and pages are the everyday demo's own;
     the right side, and the page of everyone, are this demo's. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte';
  import Button from '../../components/Button.svelte'; import Label from '../../components/Label.svelte';
  import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte';
  import { setCoast, type Page } from '../demo/coast.svelte'; import { Party, ways } from './party.svelte';
  import Places from '../demo/frame/Places.svelte'; import Command from '../demo/frame/Command.svelte'; import Pill from '../demo/frame/Pill.svelte'; import PartySide from './Side.svelte'; import Everyone from './Everyone.svelte'; import Rail from '../demo/frame/Rail.svelte'; import Picker from '../demo/frame/Picker.svelte'; import Controls from './Controls.svelte'; import AppPage from '../demo/pages/AppPage.svelte';
  const coast = new Party(), moves = makeMoves(feels.push), query = new URLSearchParams(location.search);
  setCoast(coast); setHub(coast); setMoves(() => moves); onDestroy(() => coast.stop());
  // The exploration parts ask for sidebar pages. Out here the same things open as full pages.
  const full = (p: Side): Page => p.kind === 'title' ? { kind: 'title', id: p.id } : p.kind === 'friend' ? { kind: 'person', id: p.id } : p.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : p.kind === 'inbox' ? { kind: 'activity' } : p.kind === 'profiles' ? { kind: 'person', id: coast.profile } : p;
  setNav({ go: (p: Side, e?: Event) => coast.app.go(full(p), e), back: () => coast.app.back(), home: () => coast.app.home() } as unknown as Nav);
  let width = $state(innerWidth), top = $state(0);
  const phone = $derived(width < 768), SIDE = 408;
  coast.way = ways.find(t => t.id === location.hash.slice(1)) ?? ways[0];
  if (width >= 1000 && !query.has('closed')) coast.left = true; if (query.has('hub')) { coast.right = true; if (width < 1280) coast.left = false; }
  // Two sides need room. Without it, opening one puts the other away.
  let was = { left: false, right: false };
  $effect(() => { const { left, right } = coast; if (left && right && width < 1280) { if (was.left) coast.left = false; else coast.right = false; } was = { left: coast.left, right: coast.right }; });
  const L = $derived(!phone && coast.left ? SIDE - 24 : 0), R = $derived(phone ? 0 : coast.right && coast.way.shape !== 'panel' ? SIDE - 24 : coast.take.slim === 'pill' ? 0 : 56);
  const middle = $derived(phone ? Math.max(0, width - 64 - 16 - 8 - coast.pill) : Math.max(180, width - 2 * Math.max(L ? L + 24 : 180, coast.right ? SIDE : 230) - 32));
</script>
<svelte:window bind:innerWidth={width} onhashchange={() => coast.way = ways.find(t => t.id === location.hash.slice(1)) ?? coast.way} />
<div class="demo" class:mini={coast.way.shape === 'panel'} style={moves.css} style:--slide={phone ? '0px' : `${coast.amount.left * (SIDE - 24)}px`} style:--shift={`${L}px`} style:--right={`${R}px`} style:--room={`calc(100vw - 2 * var(--page) - ${L + R}px)`} style:--middle={`${middle}px`} style:--l={coast.amount.left} style:--r={coast.amount.right}>
  <main inert={phone && (coast.left || coast.right) || coast.picking}><Pages trail={coast.app} solid onscroll={y => top = y}>{#snippet children(page)}{#if page.kind === 'extra'}<Everyone {phone} />{:else}<AppPage {page} {phone} />{/if}{/snippet}</Pages></main>
  {#if top > 24}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
  <header class="corner" inert={coast.picking}>
    {#if coast.app.deep}<span in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => coast.app.back()} /></span>{/if}
    <span class="menu" class:gone={coast.left && !phone} inert={coast.left && !phone}><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'menu', label: 'Places' }} onclick={() => coast.left = true} />{#if !phone && !coast.app.deep}<Label icon="coast" text="Coast" scale="large" />{/if}</span>
  </header>
  <Command {phone} away={phone && (coast.left || coast.right) || coast.picking} squeezed={phone && middle < 72} />
  <Rail {phone} /><Places /><PartySide {phone} /><Pill {phone} />
  {#if coast.picking}<Picker />{/if}
  {#if !query.has('bare')}<Controls />{/if}
</div>
<style>
  .demo { position: fixed; inset: 0; background: #000; --veil: 120%; } .demo :global(.shell[data-side=right]) { --veil: 136%; } main { position: absolute; inset: 0; } .mini :global(.rail) { opacity: 1; translate: none; } .haze { position: fixed; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; }
  .corner { position: fixed; z-index: 12; top: 24px; left: var(--page); display: flex; align-items: center; gap: 12px; translate: var(--slide) 0; } .menu { display: flex; align-items: center; gap: 12px; transition: opacity var(--action-feedback); } .gone { opacity: 0; }
  @media (max-width: 767px) { .corner { top: 20px; left: 16px; } .corner > span + .menu { display: none; } }
</style>
