<!-- Concept piece, not in the kit: ways in, beside each other, each with how many are in it on the picture of the newest. -->
<script lang="ts">
  import { Named, Surface } from '../../../coastal';
  import Part from './Part.svelte';
  let { title, ways }: { title: string; ways: { name: string; count: number; art?: string; onclick: () => void }[] } = $props();
</script>

<Part {title}><div class="ways">{#each ways as { name, count, art, onclick } (name)}<Surface material="glass" size="row" {art} {onclick}><Named {name} line={String(count)} /></Surface>{/each}</div></Part>

<style>
  .ways { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .ways :global(.named) { text-align: start; }
</style>
