<!-- Concept piece, not in the kit: 2. One panel as wide as the rows: the story over a line, every fact under it. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import type { About } from '../facts';
  import Facts from './Facts.svelte';
  let { about }: { about: About } = $props();
</script>

<div class="panel" data-corner><Text as="p" role="title">{about.story}</Text><div class="facts"><Facts facts={about.facts} line /></div></div>

<style>
  .panel { --corner: var(--radius); --side: var(--size-card); display: grid; gap: var(--space-edge); padding: var(--space-edge); background: var(--fill-quiet); }
  .facts { padding-block-start: var(--space-edge); border-block-start: var(--size-line) solid var(--fill-quiet); }
</style>
