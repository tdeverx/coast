<!-- One thing, the whole screen. The page underneath is out of sight and out of reach. -->
<script lang="ts">
  import { unbroken } from '../materials/unbroken';
  import type { Snippet } from 'svelte';
  import Plane from '../materials/Plane.svelte';
  let { art, children }: { art?: string; children?: Snippet } = $props();
</script>

<Plane past><div class="stage">{#if art}<img {@attach unbroken} src={art} alt="" />{/if}<div class="on">{@render children?.()}</div></div></Plane>

<style>
  .stage { position: absolute; inset: 0; pointer-events: auto; background: var(--canvas); }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  /* What stands on it keeps to the screen. */
  .on { position: absolute; inset: var(--space-section); }
</style>
