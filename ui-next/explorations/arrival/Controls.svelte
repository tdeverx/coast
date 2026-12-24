<!-- Not part of Coast: which way in, which take, and what should go wrong. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import Field from '../../components/Field.svelte'; import FieldItem from '../../components/FieldItem.svelte'; import { liquidGlass } from '../../components/internal/glass.ts'; import { useMoves } from '../../system/feel'; import { PIN, takes, useArrival, ways, type TakeId, type Way } from './arrival.svelte';
  let { phone }: { phone: boolean } = $props(); const a = useArrival(), moves = useMoves(); let open = $state(false), box: HTMLElement;
  const choose = (t: TakeId) => { a.take = t; a.ask = 0; if (!a.landing) { a.picked = null; a.error = ''; } if (a.landing) a.start(a.way); keep(); }, enter = (w: Way) => { a.start(w); keep(); }, keep = () => history.replaceState(null, '', `#${a.take}-${a.way}`);
</script>
<svelte:window onpointerdown={e => { if (open && !box.contains(e.target as Node)) open = false; }} />
<div class="controls" bind:this={box}>
  {#if open}<div class="card" in:moves.pop out:moves.pop><p>{takes.find(t => t.id === a.take)!.line}</p>
    <section><h3>Way in</h3><SegmentedControl label="Way in" value={a.way} onchange={v => enter(v as Way)} options={ways.map(w => ({ value: w.id, label: w.name }))} /></section>
    <Field><FieldItem toggle label="Next answer is wrong" icon="closeCircle" bind:checked={a.wrong} /><FieldItem toggle label="Invited with a link" icon="link" checked={a.linked} onchange={v => a.start('invite', v)} /></Field>
    <h3>Leave a box empty and Continue fills it in. Every PIN is {PIN}.</h3></div>{/if}
  <div class="bar"><i use:liquidGlass={{ variant: 'clear' }}></i>{#if !phone}<SegmentedControl label="Way in" value={a.way} onchange={v => enter(v as Way)} options={ways.map(w => ({ value: w.id, label: w.name }))} /><u></u>{/if}<SegmentedControl label="Take" value={a.take} onchange={v => choose(v as TakeId)} options={takes.map(t => ({ value: t.id, label: t.name }))} /><Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'retry', label: 'Start again' }} onclick={() => a.start(a.way)} /><Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'sliders', label: 'Ways in, and what goes wrong' }} onclick={() => open = !open} /></div>
</div>
<style>
  .controls { position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: grid; justify-items: center; gap: 8px; } .bar { position: relative; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; } .bar i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .72); backdrop-filter: blur(12px); } .bar > :global(:not(i)) { position: relative; } u { width: 1px; height: 20px; background: rgb(255 255 255 / .18); margin-inline: 4px; }
  .card { width: min(420px, calc(100vw - 32px)); box-sizing: border-box; display: grid; gap: 20px; padding: 20px; border-radius: 24px; background: rgb(14 16 22 / .97); box-shadow: 0 0 0 1px rgb(255 255 255 / .12), 0 24px 60px rgb(0 0 0 / .6); transform-origin: 50% 100%; } p { font: 650 14px/20px var(--font-sans); } section { display: grid; gap: 8px; min-width: 0; } h3 { font: var(--detail); color: var(--quiet-ink); }
</style>
