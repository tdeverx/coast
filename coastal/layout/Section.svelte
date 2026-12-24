<!-- One titled part of a page. The row runs past both edges and starts and stops on them. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from '../elements/Text.svelte';
  let { title, children }: { title: string; children: Snippet } = $props();
</script>

<section aria-label={title}>
  <div class="title"><Text as="h2" role="title">{title}</Text></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" role="group" aria-label={title} tabindex="0">{@render children()}</div>
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .title { padding-inline: var(--space-edge); }
  .row {
    display: flex;
    gap: var(--space-gap);
    padding-inline: var(--space-edge);
    scroll-padding-inline: var(--space-edge);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .row > :global(*) { flex: none; scroll-snap-align: start; }
</style>
