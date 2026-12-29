<!-- Concept piece, not in the kit: quick links, two beside each other, each with how much is in it on the picture of the newest. -->
<script lang="ts">
  import { Named, Surface } from '../../../coastal';
  import Part from './Part.svelte';
  let { title, ways }: { title: string; ways: { name: string; line: string; art?: string; onclick: () => void }[] } = $props();
</script>

<Part {title}><div class="ways">{#each ways as { name, line, art, onclick } (name)}<Surface material="glass" size="row" {art} {onclick}><Named {name} {line} /></Surface>{/each}</div></Part>

<style>
  .ways { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-gap); }
  .ways :global(.named) { text-align: start; }
</style>
