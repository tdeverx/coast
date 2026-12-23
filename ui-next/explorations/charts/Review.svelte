<!-- Review controls. Not part of any chart. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import { slide } from 'svelte/transition'; import { explorations } from './explorations'; import type { Amount } from './coast/media';
  let { at, go, amount = $bindable() }: { at: number; go: (i: number) => void; amount: Amount } = $props(); let open = $state(false), all = $state(false); const e = $derived(explorations[at]);
  const amounts: [Amount, string][] = [['normal', 'Usual'], ['little', 'A little'], ['none', 'Nothing'], ['loads', 'Loads']];
</script>
<div class="review">
  {#if open}<div class="card scroller" transition:slide={{ duration: 180 }}>
    {#if all}<div class="all">{#each ['Calendar', 'Instruments', 'Awards', 'Charts', 'Together'] as set}{#if explorations.some(x => x.set === set)}<h3>{set}</h3>{/if}{#each explorations as x, i}{#if x.set === set}<button aria-current={i === at} onclick={() => { go(i); all = false; }}><b>{x.name}</b><span>{x.asks}</span></button>{/if}{/each}{/each}</div>
    {:else}<p class="idea">{e.asks}</p><dl><dt>Try</dt><dd>{e.tryit}</dd><dt>Takes the place of</dt><dd>{e.replaces}</dd><dt>Coast has this today</dt><dd>{e.has}</dd><dt>Needs</dt><dd>{e.needs}</dd></dl>{/if}
    <div class="tools"><Button actionSize="badge" contentSpec={{ text: all ? 'This one' : 'All of them' }} onclick={() => all = !all} />{#each amounts as [v, name]}<Button actionSize="badge" activeMode="action" active={amount === v} contentSpec={{ text: name }} onclick={() => amount = v} />{/each}</div>
  </div>{/if}
  <div class="pill"><Button actionSize="badge" finish="clear" contentSpec={{ icon: 'left', label: 'Previous' }} onclick={() => go(at - 1)} /><button class="name" aria-expanded={open} onclick={() => open = !open}>{e.name}<small class="nums">{at + 1}/{explorations.length}</small></button><Button actionSize="badge" finish="clear" contentSpec={{ icon: 'right', label: 'Next' }} onclick={() => go(at + 1)} /></div>
</div>
<style>
  .review { position: fixed; z-index: 90; left: 50%; bottom: 16px; translate: -50% 0; display: grid; justify-items: center; gap: 8px; width: min(380px, calc(100vw - 32px)); pointer-events: none; } .review > * { pointer-events: auto; }
  .pill { display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 99px; background: rgb(12 14 20 / .78); backdrop-filter: blur(12px); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .22); } .name { height: 28px; padding: 0 10px; border: 0; background: none; font: 750 12px/1 var(--font-sans); cursor: pointer; display: flex; align-items: center; gap: 8px; white-space: nowrap; } small { font: 500 11px/1 var(--font-sans); opacity: .55; }
  .card { width: 100%; max-height: min(560px, 74vh); padding: 18px; border-radius: 22px; background: rgb(14 16 22 / .97); box-shadow: 0 0 0 1px rgb(255 255 255 / .12), 0 24px 60px rgb(0 0 0 / .6); } .idea { font: 650 14px/20px var(--font-sans); } dl { margin: 14px 0; font: 500 12px/18px var(--font-sans); } dt { color: var(--accent); margin-top: 10px; } dd { margin: 2px 0 0; color: rgb(255 255 255 / .82); } .tools { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .all { display: grid; gap: 2px; } h3 { font: var(--detail); color: var(--accent); margin: 10px 8px 2px !important; } .all button { display: grid; text-align: start; border: 0; background: none; border-radius: 12px; padding: 8px; cursor: pointer; } .all button:hover, .all [aria-current=true] { background: rgb(255 255 255 / .08); } .all b { font: 650 13px/18px var(--font-sans); } .all span { font: 500 12px/16px var(--font-sans); opacity: .65; }
</style>
