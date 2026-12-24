<!-- All text. A role sets size, weight and line height together. The colour is that of the page, or what the glass under it calls for. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { role = 'body', quiet = false, as = 'span', children }:
    { role?: 'hero' | 'title' | 'body' | 'small'; quiet?: boolean; as?: 'span' | 'p' | 'h1' | 'h2' | 'h3'; children: Snippet } = $props();
</script>

<svelte:element this={as} class="text" class:quiet data-role={role}>{@render children()}</svelte:element>

<style>
  .text { display: block; margin: 0; color: inherit; font: var(--text-body); }
  .quiet { color: var(--muted); }
  :global([data-lg-tone='light']) .quiet { color: color-mix(in srgb, currentColor var(--opacity-shade), transparent); }
  [data-role='hero'] { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  [data-role='title'] { font: var(--text-title); letter-spacing: var(--tracking-tight); }
  [data-role='small'] { font: var(--text-small); }
</style>
