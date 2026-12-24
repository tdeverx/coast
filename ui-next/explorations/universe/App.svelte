<!-- One universe hub, thirteen ways of showing it. The frame is only what a page needs to be tried: search, the title panel and the switch. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte'; import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import { liquidGlass } from '../../components/internal/glass.ts';
  import { address, current, setVerse, rounds } from './verse.svelte'; import Find from './parts/Find.svelte'; import Sheet from './parts/Sheet.svelte'; import TitlePage from './parts/TitlePage.svelte'; import World from './parts/World.svelte'; import Whole from './three/Whole.svelte';
  const [id, take] = address(), v = current(id, take), moves = makeMoves(feels.push), bare = new URLSearchParams(location.search).has('bare'); setVerse(v); setMoves(() => moves);
  import Atlas from './three/Atlas.svelte'; import Cut from './three/Cut.svelte'; import Cast from './three/Cast.svelte'; import Split from './three/Split.svelte';
  // Round three brings its own everything. Only the switch at the bottom is shared.
  const three = { atlas: Atlas, cut: Cut, cast: Cast, split: Split } as Record<string, typeof Atlas>, Free = $derived(three[v.take]), round = $derived(rounds.findIndex(r => r.some(t => t.id === v.take)));
  let width = $state(innerWidth), top = $state(0); const phone = $derived(width < 768);
</script>
<svelte:window bind:innerWidth={width} onhashchange={() => { const [i, t] = address(); if (i && (i !== v.id || t !== v.take)) v.go(i, t); }} />
<div class="verse" style={moves.css}>
  {#if Free}{#key v.id + v.take}<Whole {v} View={Free} />{/key}{:else}<main><Pages trail={v.app} solid onscroll={y => top = y}>{#snippet children(page)}{#if page.kind === 'title'}<TitlePage id={page.id} {phone} />{:else}<World {page} {phone} />{/if}{/snippet}</Pages></main>
  {#if top > 24 && v.take !== 'chapters'}<div class="haze"><ProgressiveBlur edge="top" size="100%" radius={12} steps={3} tint="black" tintOpacity={.5} /></div>{/if}
  {#if v.app.deep}<div class="back" in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => v.app.back()} /></div>{/if}
  <Find {phone} shift={v.app.deep} /><Sheet {phone} />{/if}
  {#if v.toast}{#key v.toast}<div class="toast" role="status" in:moves.pop out:moves.pop><Button static contentSpec={{ text: v.toast, icon: 'check' }} actionSize="regular" /></div>{/key}{/if}
  {#if !bare}<div class="bar" class:phone><i use:liquidGlass={{ variant: 'clear' }}></i><SegmentedControl label="Take" value={v.take} onchange={t => v.go(v.id, t)} options={rounds[round].map(t => ({ value: t.id, label: t.name }))} /><SegmentedControl label="Round" value={String(round)} onchange={r => v.go(v.id, rounds[+r][0].id)} options={rounds.map((_, i) => ({ value: String(i), label: String(rounds.length - i) })).reverse()} /></div>{/if}
</div>
<style>
  .verse { position: fixed; inset: 0; background: #000; --right: 0px; --shelf-card: clamp(112px, 10vw, 152px); } main { position: absolute; inset: 0; } .haze { position: fixed; inset: 0 0 auto; height: 104px; z-index: 11; pointer-events: none; }
  .back { position: fixed; z-index: 24; top: 24px; left: var(--page); } .toast { position: fixed; z-index: 95; top: 24px; left: 50%; translate: -50% 0; } @media (max-width: 767px) { .toast { top: 76px; width: max-content; max-width: calc(100vw - 32px); } .back { top: 20px; } }
  .bar { width: max-content; position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; max-width: calc(100vw - 24px); box-sizing: border-box; } .bar i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .78); backdrop-filter: blur(12px); } .bar > :global(:not(i)) { position: relative; min-width: 0; }
  .verse :global(.sr) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
