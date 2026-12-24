<!-- All text. A role sets size, weight, line height and colour together. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { role = 'body', quiet = false, as = 'span', children }:
    { role?: 'hero' | 'title' | 'body' | 'small'; quiet?: boolean; as?: 'span' | 'p' | 'h1' | 'h2' | 'h3'; children: Snippet } = $props();
</script>

<svelte:element this={as} class="text" class:quiet data-role={role}>{@render children()}</svelte:element>

<style>
  .text { display: block; margin: 0; color: var(--ink); font: var(--text-body); }
  .quiet { color: var(--muted); }
  [data-role='hero'] { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  [data-role='title'] { font: var(--text-title); letter-spacing: var(--tracking-tight); }
  [data-role='small'] { font: var(--text-small); }
</style>
