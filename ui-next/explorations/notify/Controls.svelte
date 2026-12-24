<!-- Not part of Coast: flip between takes and send yourself anything. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import { liquidGlass } from '../../components/internal/glass.ts'; import { useMoves } from '../../system/feel'; import { sends } from './says'; import { useTalk, ways, type Way } from './talk.svelte';
  let { phone, touched }: { phone: boolean; touched: () => void } = $props(); const talk = useTalk(), moves = useMoves(), sets = [...new Set(sends.map(s => s.set))]; let open = $state(false), box: HTMLElement;
  function choose(w: Way) { touched(); talk.clear(); talk.way = w; history.replaceState(null, '', `#${w}`); setTimeout(() => talk.send('ready'), 260); }
  function send(id: string) { touched(); if (phone) { open = false; talk.right = false; } talk.send(id); }
  function few() { touched(); if (phone) open = false; ['ready', 'loved', 'award', 'bea'].forEach((id, i) => setTimeout(() => talk.send(id), i * 420)); }
</script>
<svelte:window onpointerdown={e => { if (open && phone && !box.contains(e.target as Node)) open = false; }} />
<div class="controls" class:phone bind:this={box}>
  {#if open}<div class="card scroller" in:moves.pop out:moves.pop>
    <div class="chips"><Button actionSize="small" contentSpec={{ text: 'A few at once', icon: 'layers' }} onclick={few} /><Button actionSize="small" contentSpec={{ text: talk.watching ? 'Stop watching' : 'Start watching', icon: talk.watching ? 'stop' : 'play' }} onclick={() => { touched(); talk.right = false; talk.watching = !talk.watching; }} /><Button actionSize="small" contentSpec={{ text: talk.music ? 'Stop music' : 'Play music', icon: 'volume' }} onclick={() => { touched(); if (phone) open = false; if (talk.music) talk.music = null; else talk.play('hollow-tide'); }} /></div>
    {#each sets as set}<section><h3>{set}</h3><div class="chips">{#each sends.filter(s => s.set === set) as s (s.id)}<Button actionSize="small" contentSpec={{ text: s.name }} onclick={() => send(s.id)} />{/each}</div></section>{/each}</div>{/if}
  <div class="bar"><i use:liquidGlass={{ variant: 'clear' }}></i><SegmentedControl label="Take" value={talk.way} onchange={v => choose(v as Way)} options={ways.map(t => ({ value: t.id, label: t.name }))} /><Button actionSize="small" contentSpec={{ text: open ? 'Close' : 'Send', icon: open ? 'close' : 'bell' }} onclick={() => open = !open} /></div>
</div>
<style>
  .controls { position: fixed; z-index: 90; left: 20px; bottom: 16px; display: grid; justify-items: start; gap: 8px; } .phone { left: 50%; translate: -50% 0; justify-items: center; } .bar { position: relative; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; } .bar i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .72); backdrop-filter: blur(12px); } .bar > :global(:not(i)) { position: relative; }
  .card { width: min(328px, calc(100vw - 32px)); box-sizing: border-box; max-height: min(660px, calc(100dvh - 180px)); display: grid; gap: 16px; padding: 16px; border-radius: 24px; background: rgb(14 16 22 / .97); box-shadow: 0 0 0 1px rgb(255 255 255 / .12), 0 24px 60px rgb(0 0 0 / .6); transform-origin: 0 100%; } .phone .card { transform-origin: 50% 100%; } section { display: grid; gap: 8px; } h3 { font: var(--detail); color: var(--quiet-ink); } .chips { display: flex; flex-wrap: wrap; gap: 6px; }
</style>
