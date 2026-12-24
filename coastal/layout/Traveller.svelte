<!--
  One piece that lives in one place at a time and can move to another layer.
  It is the same piece the whole way, so whatever it was doing carries on, and nothing is ever drawn twice.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { to, children }: { to?: HTMLElement; children: Snippet } = $props();
  let self: HTMLElement;

  $effect(() => {
    if (!to || self.parentElement === to) return;
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && self.contains(active) ? active : undefined;
    to.append(self);
    focused?.focus({ preventScroll: true });
  });
</script>

<div bind:this={self}>{@render children()}</div>
