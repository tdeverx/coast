<script lang="ts">
  import { explorations } from './explorations';
  import Exploration from './Exploration.svelte';
  import Review from './Review.svelte';
  import type { Hub } from './system/hub.svelte';
  const query = new URLSearchParams(location.search), bare = query.has('bare');
  const read = () => Math.max(0, explorations.findIndex(e => e.id === location.hash.slice(1)));
  let at = $state(read()), hub = $state<Hub>();
  const go = (i: number) => { location.hash = explorations[(i + explorations.length) % explorations.length].id; };
</script>
<svelte:window onhashchange={() => at = read()} onkeydown={e => { if ((e.target as HTMLElement).closest('input, [role=slider], .segmented-control')) return; if (e.key === ']') go(at + 1); if (e.key === '[') go(at - 1); }} />
{#key at}<Exploration entry={explorations[at]} onready={h => hub = h} />{/key}
{#if !bare}<Review {at} {go} {hub} />{/if}
