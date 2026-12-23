<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMoves } from '../../../system/feel';
  let { title, count, end, children, i = 0 }: { title?: string; count?: string | number; end?: Snippet; children: Snippet; i?: number } = $props();
  const moves = useMoves();
</script>
<section class="group" aria-label={title} in:moves.arrive|global={{ i }}>
  {#if title}<header class="group-head"><h2>{title}{#if count !== undefined}<small>{count}</small>{/if}</h2>{@render end?.()}</header>{/if}
  {@render children()}
</section>
