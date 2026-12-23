<!-- What is on one day, as rows. Shared by every calendar. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import type { Entry } from './days'; import { useMoves } from '../../../../system/feel';
  let { entries, most = 4, empty = 'Nothing here', mark }: { entries: Entry[]; most?: number; empty?: string; mark?: Snippet<[Entry]> } = $props(); const moves = useMoves();
</script>
<ul>{#each entries.slice(0, most) as e, i (e.id)}<li class={e.state} in:moves.arrive|global={{ i }}><img src={e.art} alt="" style:filter={e.look} /><span><b>{e.name}</b><small>{e.note}</small></span>{#if e.faces?.length}<i class="faces">{#each e.faces.slice(0, 3) as f}<img src={f} alt="" />{/each}</i>{:else if mark}{@render mark(e)}{/if}</li>{:else}<li class="none">{empty}</li>{/each}{#if entries.length > most}<li class="none">and {entries.length - most} more</li>{/if}</ul>
<style>
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; align-content: start; min-width: 0; } li { display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 56px; } li > img { width: 42px; height: 56px; object-fit: cover; border-radius: 8px; box-shadow: var(--chart-art-edge); flex: none; } span { display: grid; gap: 2px; min-width: 0; flex: 1; } b, small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } b { font: 750 14px/18px var(--chart-family); color: #fff; } small { font: 600 12px/16px var(--chart-family); color: var(--chart-quiet); } .none { min-height: 32px; color: var(--chart-quiet); font: var(--chart-label); } .faces { display: flex; flex: none; } .faces img { width: 26px; height: 26px; border-radius: 50%; box-shadow: 0 0 0 2px #12151d; } .faces img + img { margin-left: -8px; }
</style>
