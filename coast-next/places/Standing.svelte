<!-- The friends who are at one episode, on top of its slice. Yours is in front. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Heads } from './kit';
  let { faces, children }: { faces: { name: string; art?: string }[]; children: Snippet } = $props();
</script>
<div class="standing"><div class="heads">{#if faces.length}<Heads {faces} upright />{/if}</div>{@render children()}</div>
<style>
  .standing { display: grid; gap: var(--space-nest); justify-items: center; }
  /* Room for two on each other, so every slice stands on one line. */
  .heads { display: grid; align-content: end; min-height: calc(2 * var(--size-control) - var(--space-nest)); }
</style>
