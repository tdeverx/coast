<!-- The awards you have, in a plain row. The newest one's place is held open until it arrives. -->
<script lang="ts">
  import { had, hadCoins, stillOf } from '../cases'; import type { Flow } from '../flow.svelte'; import { still } from '../stills'; let { flow }: { flow: Flow } = $props();
  const mine = $derived(flow.award && stillOf(flow.award)), rest = $derived((flow.shape === 'coin' ? hadCoins : had).filter(h => h.still !== mine).slice(0, 3));
</script>
<div class="shelf">{#if mine}<span data-seat>{#if flow.kept}<img src={still(mine)} alt={flow.c.award!.name} />{/if}</span>{/if}{#each rest as h (h.still)}<span><img src={still(h.still)} alt={h.name} /></span>{/each}</div>
<style>.shelf { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-inline: -6px; } span { display: block; aspect-ratio: 1; } img { width: 100%; height: 100%; object-fit: contain; display: block; filter: drop-shadow(0 6px 10px rgb(0 0 0 / .5)); }</style>
