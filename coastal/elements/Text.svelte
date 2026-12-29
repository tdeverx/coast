<!-- All text. A role sets size, weight and line height together. The colour is that of the page, or what the glass under it calls for. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { role = 'body', quiet = false, counts = false, long = false, inline = false, lines, as = 'span', children }: {
    /** `long` is for a hero's name that needs more room, `read` for sentences. */
    role?: 'hero' | 'long' | 'title' | 'body' | 'read' | 'small';
    /** Steps back: the line under something, or a value beside its name. */
    quiet?: boolean;
    /** For a number that changes: every digit is as wide as the next, so nothing shifts. */
    counts?: boolean;
    /** More than a line or two, like an explanation: it never gets wider than reads well. */
    long?: boolean;
    /** One of several that make up a sentence together, each with its own ink. They stand in one that is not. */
    inline?: boolean;
    /** No more lines than this. Whatever does not fit ends in dots. */
    lines?: 1 | 2 | 3;
    /** What it means, which changes nothing about how it looks. Only `pre` keeps its lines as they were written, for code. */
    as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'pre';
    children: Snippet;
  } = $props();
</script>

<svelte:element this={as} class="text" class:counts class:long class:inline data-role={role} data-lines={lines} data-share={quiet ? 'quiet' : ''}>{@render children()}</svelte:element>

<style>
  .text { display: block; margin: 0; color: inherit; font: var(--text-body); }
  [data-role='hero'] { font: var(--text-hero); letter-spacing: var(--tracking-tight); }
  [data-role='long'] { font: var(--text-hero-long); letter-spacing: var(--tracking-tight); }
  [data-role='title'] { font: var(--text-title); letter-spacing: var(--tracking-tight); }
  [data-role='read'] { font: var(--text-read); }
  [data-role='small'] { font: var(--text-small); }
  .inline { display: inline; font: inherit; }
  .long { max-width: var(--width-read); }
  [data-lines] { min-width: 0; overflow: hidden; }
  [data-lines='1'] { text-overflow: ellipsis; white-space: nowrap; }
  [data-lines='2'] { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  [data-lines='3'] { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; }
  .text.counts { font-variant-numeric: tabular-nums; }
</style>
