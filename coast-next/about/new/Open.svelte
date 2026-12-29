<!-- Concept piece, not in the kit: 1. No panels: the story, and the facts beside it on the same columns as every list on the page. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import type { About } from '../facts';
  import Facts from './Facts.svelte';
  let { about }: { about: About } = $props();
</script>

<div class="open"><Text as="p" role="read" long>{about.story}</Text><div class="facts"><Facts facts={about.facts} /></div></div>

<style>
  .open { --half: min(100%, var(--size-panel)); display: flex; flex-wrap: wrap; align-items: start; gap: var(--space-edge) var(--space-section); }
  .open > :global(p) { flex: 1 1 var(--half); }
  .facts { flex: 2 1 var(--half); }
</style>
