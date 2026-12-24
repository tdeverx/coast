<!-- One titled part of a page. A row runs past both edges and starts and stops on them, a list fills the width in columns, and a whole one is as wide as the page. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from '../elements/Text.svelte';
  import Link from '../elements/Link.svelte';
  let { title, href, list = false, children }: {
    title: string;
    /** The whole of it is there, and the title leads to it. */
    href?: string;
    /** As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. */
    list?: boolean | 'whole';
    children: Snippet;
  } = $props();
</script>

<section aria-label={title}>
  <div class="title">{#if href}<h2><Link role="title" label={title} {href} /></h2>{:else}<Text as="h2" role="title">{title}</Text>{/if}</div>
  {#if list}<div class="list" class:whole={list === 'whole'}>{@render children()}</div>{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
  <div class="row" role="group" aria-label={title} tabindex="0">{@render children()}</div>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  h2 { margin: 0; font: inherit; }
  .title { padding-inline: var(--space-edge); }
  .list { display: grid; align-items: start; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--size-panel)), 1fr)); gap: var(--space-gap); padding-inline: var(--space-edge); }
  .whole { grid-template-columns: minmax(0, 1fr); }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-gap);
    /* What scrolls cuts off what stands out of it, so there is room for glass that lifts or is pulled at. It takes no space. */
    margin-block: calc(-1 * var(--space-gap));
    padding-block: var(--space-gap);
    padding-inline: var(--space-edge);
    scroll-padding-inline: var(--space-edge);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .row > :global(*) { flex: none; }
</style>
