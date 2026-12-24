<!-- One titled part of a page. A row runs past both edges and starts and stops on them, a list fills the width in columns. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from '../elements/Text.svelte';
  let { title, list = false, children }: {
    title: string;
    /** As many columns one panel wide as fit, all in view, instead of a row that scrolls. */
    list?: boolean;
    children: Snippet;
  } = $props();
</script>

<section aria-label={title}>
  <div class="title"><Text as="h2" role="title">{title}</Text></div>
  {#if list}<div class="list">{@render children()}</div>{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" role="group" aria-label={title} tabindex="0">{@render children()}</div>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .title { padding-inline: var(--space-edge); }
  .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); gap: var(--space-nest); padding-inline: var(--space-edge); }
  .row {
    display: flex;
    gap: var(--space-gap);
    padding-inline: var(--space-edge);
    scroll-padding-inline: var(--space-edge);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .row > :global(*) { flex: none; }
</style>
