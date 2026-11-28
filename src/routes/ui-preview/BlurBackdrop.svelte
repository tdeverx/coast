<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<div class="blur-backdrop">
  {@render children()}
</div>

<style>
  .blur-backdrop {
    position: relative;
    overflow: clip;
    width: min(100%, 680px);
    height: clamp(240px, 40vw, 360px);
    border-radius: 18px;

  }
</style>
