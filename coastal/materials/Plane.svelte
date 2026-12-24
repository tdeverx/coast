<!--
  A clear sheet the size of whatever it is in. It draws nothing.
  Glass and blur can only tell that something is above them, or under them, when it stands on a material.
  So plain content over a glass or a blur stands on one of these. Without it the blur below would show it a second time.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Material from './liquid-glass/Material.svelte';
  let { children }: { children: Snippet } = $props();
</script>

<Material class="coastal-plane" options={{ body: false, radius: 0, bleed: 0 }}>{@render children()}</Material>

<style>
  :global(.coastal-plane) { position: absolute; inset: 0; pointer-events: none; }
</style>
