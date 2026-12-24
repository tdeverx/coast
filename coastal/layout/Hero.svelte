<!-- A picture to every edge with its words standing on the foot of it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Shade from '../materials/Shade.svelte';
  let { art, children }: { art: string; children: Snippet } = $props();
</script>

<header>
  <img src={art} alt="" />
  <div class="foot"><Shade edge="bottom" solid /></div>
  <div class="words">{@render children()}</div>
</header>

<style>
  header { position: relative; display: grid; align-items: end; height: var(--size-hero); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .foot { position: absolute; inset: auto 0 calc(-1 * var(--space-nest)); height: calc(3 * var(--reach-blur)); }
  .words { position: relative; padding: var(--space-edge); }
</style>
