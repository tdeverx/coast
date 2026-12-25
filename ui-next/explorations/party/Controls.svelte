<!-- Not part of Coast: flip between the two sidebars, and fill the party. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import { liquidGlass } from '../../components/internal/glass.ts'; import { useMoves } from '../../system/feel'; import { useParty, ways, type Way } from './party.svelte';
  const party = useParty(), moves = useMoves(); let open = $state(false), box: HTMLElement;
  const set = (w: Way) => { party.whole = false; if (party.app.now.page.kind === 'extra') party.app.back(); party.way = w; };
  const choose = (w: Way) => { set(w); history.replaceState(null, '', `#${w.id}`); };
</script>
<svelte:window onpointerdown={(e: PointerEvent) => { if (open && !box.contains(e.target as Node)) open = false; }} />
<div class="controls" bind:this={box} data-own-drag>
  {#if open}<div class="card scroller" in:moves.pop out:moves.pop><p>{party.way.line}</p>
    <section><h3>How many are in</h3><SegmentedControl label="How many are in" value={String([3, 6, 9, 13].find(n => n === party.here.length + 1) ?? '')} onchange={v => party.fill(+v)} options={['3', '6', '9', '13'].map(v => ({ value: v, label: v }))} /></section>
    <section class="try"><Button actionSize="small" contentSpec={{ text: 'Someone joins', icon: 'plus' }} onclick={() => party.arrive()} /><Button actionSize="small" contentSpec={{ text: 'Start over', icon: 'retry' }} onclick={() => { open = false; party.again(); }} /></section></div>{/if}
  <div class="bar"><i use:liquidGlass={{ variant: 'clear' }}></i><SegmentedControl label="Sidebar" value={party.way.id} onchange={v => choose(ways.find(w => w.id === v)!)} options={ways.map(w => ({ value: w.id, label: w.name }))} /><Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'sliders', label: 'Try things' }} onclick={() => open = !open} /></div>
</div>
<style>
  .controls { position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: grid; justify-items: center; gap: 8px; } .bar { position: relative; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; } .bar i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .72); backdrop-filter: blur(12px); } .bar > :global(:not(i)) { position: relative; }
  .card { width: min(400px, calc(100vw - 32px)); box-sizing: border-box; max-height: calc(100dvh - 104px); display: grid; gap: 20px; padding: 20px; border-radius: 24px; background: rgb(14 16 22 / .97); box-shadow: 0 0 0 1px rgb(255 255 255 / .12), 0 24px 60px rgb(0 0 0 / .6); transform-origin: 50% 100%; } p { font: 650 14px/20px var(--font-sans); } section { display: grid; gap: 8px; justify-items: start; } h3 { font: var(--detail); color: var(--quiet-ink); } .try { display: flex; flex-wrap: wrap; }
</style>
