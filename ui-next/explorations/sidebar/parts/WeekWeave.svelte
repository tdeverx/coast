<!-- NEW. A week you can recognise: every bar is made of the art you spent it with. -->
<script lang="ts">
  import { week, wide, titles, minutes, tall } from '../../shared/data'; import { useHub, useNav } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel'; import Plate from '../../shared/Plate.svelte';
  let { tallness = 200, list = true }: { tallness?: number; list?: boolean } = $props();
  const hub = useHub(), nav = useNav(), moves = useMoves(); let chosen = $state(6), grown = $state(false);
  const total = (i: number) => week[i].items.reduce((a, [, m]) => a + m, 0); const most = Math.max(...week.map((_, i) => total(i))); const all = week.reduce((a, _, i) => a + total(i), 0);
  $effect(() => { const t = requestAnimationFrame(() => grown = true); return () => cancelAnimationFrame(t); });
</script>
<div class="weave">
  <div class="sum"><b class="nums">{chosen === 6 ? minutes(all) : minutes(total(chosen))}</b><span>{chosen === 6 ? 'this week' : week[chosen].name}</span></div>
  <div class="days" style:height={`${tallness}px`}>
    {#each week as d, i}
      <button type="button" aria-pressed={chosen === i} aria-label={`${d.name}, ${minutes(total(i))}`} onclick={() => chosen = i}>
        <span class="col" style:height={`${grown ? total(i) / most * 100 : 4}%`} style:transition-delay={`calc(${i} * var(--step))`}>{#each d.items as [id, m]}<i style:flex={m} style:background-image={`url(${tall(id)})`}></i>{/each}</span><em>{d.day}</em>
      </button>{/each}
  </div>
  {#if list}{#key chosen}<div class="stack">{#each week[chosen].items as [id, m], i}<div in:moves.arrive={{ i }}><Plate art={id} label={titles[id].name} onclick={e => nav.go({ kind: 'title', id }, e)}><div class="line"><strong>{titles[id].name}</strong><span class="nums">{minutes(m)}</span></div></Plate></div>{/each}</div>{/key}{/if}
</div>
<style>.weave { display: grid; gap: 16px; } .sum { display: flex; align-items: baseline; gap: 8px; padding-inline: 4px; } .sum b { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; } .sum span { font: var(--title); color: var(--quiet-ink); }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; } .days button { display: grid; grid-template-rows: minmax(0, 1fr) 20px; gap: 6px; padding: 0; border: 0; background: none; cursor: pointer; align-items: end; justify-items: center; }
  .col { display: flex; flex-direction: column; gap: 3px; width: 100%; transition: height var(--move), opacity var(--action-feedback); opacity: .62; } .col i { display: block; min-height: 6px; border-radius: 8px; background-size: cover; background-position: 50% 40%; box-shadow: var(--art-edge); transition: scale var(--move); } .days button:hover .col { opacity: .85; } .days [aria-pressed=true] .col { opacity: 1; }
  em { font: 650 12px/20px var(--font-sans); color: var(--quiet-ink); width: 20px; text-align: center; border-radius: 99px; } [aria-pressed=true] em { background: #fff; color: #000; }
  .stack { display: grid; gap: var(--hub-gap); } .line { display: flex; align-items: center; justify-content: space-between; height: 44px; padding-inline: 14px; text-shadow: 0 1px 6px rgb(0 0 0 / .55); } strong { font: var(--title); } .line span { font: var(--title); }</style>
