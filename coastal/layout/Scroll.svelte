<!-- A list too long for its panel. As tall as a panel is wide, then it scrolls. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { label, children }: {
    /** Read out by a screen reader when the list takes focus. */
    label: string;
    children: Snippet;
  } = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
<div class="scroll" data-corner role="group" aria-label={label} tabindex="0">{@render children()}</div>

<style>
  .scroll { max-height: var(--size-panel); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; --corner: var(--outer-corner, var(--radius)); --side: var(--size-panel); }
</style>
