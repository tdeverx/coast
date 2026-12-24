<!-- All text. A role sets size, weight and line height together. The colour is that of the page, or what the glass under it calls for. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { role = 'body', quiet = false, counts = false, as = 'span', children }: {
    /** `long` is for a hero's name that needs more room, `read` for sentences. */
    role?: 'hero' | 'long' | 'title' | 'body' | 'read' | 'small';
    /** Steps back: the line under something, or a value beside its name. */
    quiet?: boolean;
    /** For a number that changes: every digit is as wide as the next, so nothing shifts. */
    counts?: boolean;
    as?: 'span' | 'p' | 'h1' | 'h2' | 'h3';
    children: Snippet;
  } = $props();
</script>

<svelte:element this={as} class="text" class:counts data-role={role} data-share={quiet ? 'quiet' : ''}>{@render children()}</svelte:element>

<style>
  .text { display: block; margin: 0; color: inherit; font: var(--text-body); }
  [data-role='hero'] { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  [data-role='long'] { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); }
  [data-role='title'] { font: var(--text-title); letter-spacing: var(--tracking-tight); }
  [data-role='read'] { font: var(--text-read); }
  [data-role='small'] { font: var(--text-small); }
  .text.counts { font-variant-numeric: tabular-nums; }
</style>
