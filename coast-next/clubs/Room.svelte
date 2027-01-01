<!-- What stands at a stop, as wide as the line leaves. It says how wide that is, for what measures itself by its room: a `Bubble` and a wide `Card`. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { ticket = false, children }: { /** A `Stub`, whose own edge goes round the picture. */ ticket?: boolean; children: Snippet } = $props();
</script>

<div class="room" class:ticket>{@render children()}</div>

<style>
  .room { --frame: 0px; container-type: inline-size; }
  .ticket { --frame: calc(2 * var(--space-nest)); }
  .room > :global(*) { --outer-card: min(var(--size-card), calc((var(--width-page) - var(--size-control) - 4 * var(--space-nest) - var(--frame)) / (var(--shape-wide)))); }
</style>
