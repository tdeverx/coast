<!-- Climb, opened from its row. The same path and faces, with the one you just finished added. -->
<script lang="ts">
  import Path from '../../../system/Path.svelte'; import Face from '../../../system/Face.svelte'; import Button from '../../../components/Button.svelte'; import { people, tall, wide } from '../../shared/data'; import { race } from '../../shared/trophies'; import { reduced, useMoves } from '../../../system/feel'; import { still } from '../stills'; import type { Flow } from '../flow.svelte';
  let { flow }: { flow: Flow } = $props(); const moves = useMoves(), w = flow.c.way, all = [{ id: 'morgan', at: w.at }, ...w.people.map(([id, at]) => ({ id, at }))]; const won = w.at >= 12;
  const push = (_: Element) => reduced() ? { duration: 0 } : { duration: moves.duration, css: (t: number) => `transform:translate3d(${(1 - moves.ease(t)) * 108}%,0,0)` };
</script>
<svelte:window onkeydown={e => { if (e.key === 'Escape') flow.climb = false; }} />
<aside class="hill" aria-label={w.name} transition:push><img class="sky" src={tall(w.art)} alt="" /><div class="shade"></div>
  <header><span class="two"><h1>{w.name}</h1><span>{race.left} left</span></span><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close' }} onclick={() => flow.climb = false} /></header>
  <div class="map"><Path of={12} me="morgan" walkers={all}>
    {#snippet stop(n)}<span class="stop" class:on={n <= w.at} class:now={n === w.at}>{#if n <= w.at}<img src={wide(w.stops[n - 1].art)} alt="" style:object-position={w.stops[n - 1].from} />{/if}</span>{/snippet}
    {#snippet walker(id)}<Face person={people[id]} size={id === 'morgan' ? 44 : 34} dot={false} />{/snippet}
    {#snippet end()}<img class="end" class:won src={still('coin')} alt={won ? 'Yours' : 'What’s at the end'} />{/snippet}</Path></div>
  <footer><b class="nums">{w.at}</b><span>{won ? 'You made it' : `${12 - w.at} to go`}</span></footer></aside>
<style>
  .hill { position: fixed; z-index: 30; inset: 12px 12px 12px auto; width: calc(var(--hub-width) - 12px); border-radius: 34px; overflow: hidden; display: grid; grid-template-rows: auto 1fr auto; isolation: isolate; box-shadow: 0 0 0 1px rgb(255 255 255 / .14), 0 30px 70px rgb(0 0 0 / .6); } .sky { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; } .shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(rgb(0 0 0 / .5), rgb(0 0 0 / .08) 24%, rgb(2 6 14 / .35) 62%, rgb(2 6 14 / .85)); }
  header { display: flex; align-items: flex-start; gap: 12px; padding: 20px 16px 0 20px; } .two { flex: 1; } h1 { font: 850 24px/28px var(--font-sans); letter-spacing: -.03em; white-space: normal !important; text-wrap: balance; } .two span { font: 600 14px/20px var(--font-sans); } .map { margin: 24px 26px 0; min-height: 0; }
  .stop { display: block; width: 14px; height: 14px; border-radius: 50%; background: rgb(255 255 255 / .3); box-shadow: 0 0 0 3px rgb(6 12 24 / .5); overflow: hidden; } .on { width: 32px; height: 32px; box-shadow: 0 0 0 2px #fff, 0 4px 12px rgb(0 0 0 / .5); } .now { width: 56px; height: 56px; } .stop img { width: 100%; height: 100%; object-fit: cover; display: block; } .end { width: 104px; display: block; filter: brightness(.35) saturate(.4) drop-shadow(0 8px 16px rgb(0 0 0 / .5)); } .won { filter: drop-shadow(0 8px 16px rgb(0 0 0 / .5)); }
  footer { display: flex; align-items: baseline; gap: 8px; padding: 16px 20px 20px; } footer b { font: 850 44px/44px var(--font-sans); letter-spacing: -.05em; } footer span { font: 650 15px/20px var(--font-sans); } @media (max-width: 767px) { .hill { inset: 0; width: auto; border-radius: 0; } }
</style>
