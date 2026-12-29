<!--
  Concept piece, not in the kit: what is in it and says `data-arrives` comes slowly, one after the other, on refocus.
  It starts a moment after what it stands in, so it arrives in its own time and not in that of the sidebar.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useLink, useMotion } from '../../../coastal/materials/linked.svelte';
  let { children }: { children: Snippet } = $props();
  const { focus } = useMotion(), link = useLink();
  let there = $state(false);
  $effect(() => { let before = false; return link.run(() => { if (before) there = true; before = !before; return !there; }); });
</script>

<div class="arrives" {@attach focus(() => there, 'refocus', { rows: true })}>{@render children()}</div>

<style>
  .arrives { opacity: 0; visibility: hidden; }
</style>
