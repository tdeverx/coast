<!-- Gives a take its own universe to hold on to, and nothing else. -->
<script lang="ts">
  import type { Component } from 'svelte'; import { setVerse, type Verse } from '../verse.svelte'; let { v, View }: { v: Verse; View: Component } = $props();
  // svelte-ignore state_referenced_locally
  setVerse(v.shared.worlds.get(v.id)!);
</script>
<View />
