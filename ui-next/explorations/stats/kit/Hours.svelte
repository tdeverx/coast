<!-- A day as a clock, midnight at the top, with what usually fills the busiest hour in the middle. -->
<script lang="ts">
  import { fade } from 'svelte/transition';
  let { values, art, on = null, marks = false }: { values: number[]; art?: string; on?: number | null; marks?: boolean } = $props();
  const most = $derived(Math.max(1, ...values)), peak = $derived(values.indexOf(Math.max(...values))); let up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 60); return () => clearTimeout(t); });
</script>
<div class="hours"><svg viewBox="-100 -100 200 200" aria-hidden="true">
    {#each values as v, i}{@const a = i * 15}<g transform={`rotate(${a})`} data-i={i} class:lit={on === null ? i === peak : on === i}><path class="zone" d="M-13 -98 13 -98 6 -40 -6 -40Z" /><line y1="-56" y2={up ? -56 - 2 - v / most * 38 : -56.01} style:--i={i} class:nil={v < .2} /></g>{/each}
    {#if marks}{#each [0, 6, 12, 18] as m}<text x={Math.sin(m * Math.PI / 12) * 47} y={-Math.cos(m * Math.PI / 12) * 47}>{m % 12 || 12}</text>{/each}{/if}</svg>
  {#if art}<span class="hub" class:marks>{#key art}<img src={art} alt="" transition:fade={{ duration: 240 }} />{/key}</span>{/if}</div>
<style>
  .hours, svg { position: absolute; inset: 0; width: 100%; height: 100%; } .zone { fill: transparent; } line { stroke: rgb(255 255 255 / .42); stroke-width: 7; stroke-linecap: round; transition: all var(--move); transition-delay: calc(var(--i) * var(--step) * .25); } .nil { stroke-width: 2.5; } .lit line { stroke: #fff; } text { fill: rgb(255 255 255 / .72); font: 700 6.5px/1 var(--font-sans); text-anchor: middle; dominant-baseline: central; }
  .hub { position: absolute; inset: 27%; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 1px rgb(255 255 255 / .18); pointer-events: none; } .hub.marks { inset: 31%; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
</style>
