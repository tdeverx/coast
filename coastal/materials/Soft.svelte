<!--
  A blur of one strength that the browser draws, under a fade on the same curve as the progressive one. For a device that one is too much for.
  The glass sees the page without it, so what stands on it bends something sharp.
  With something in it that goes out of focus itself, all of it, and nothing behind it. For a picture in a round corner, which a blur of what is behind does not keep to.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { blur, onPicture } from '../tokens/materials';
  import { fade } from './materials';
  let { edge, words = false, children }: {
    /** Where all of it is there. Not with something in it. */
    edge?: 'top' | 'right' | 'bottom' | 'left';
    /** Words stand on a picture there, see `onPicture`. */
    words?: boolean;
    /** What goes out of focus, like a picture. */
    children?: Snippet;
  } = $props();
</script>

{#if children}<div class="own" style:--soft="{words ? onPicture.blur : blur.progressiveBlur}px">{@render children()}</div>
{:else}<div class="soft" data-lg-ignore style:--soft="{words ? onPicture.blur : blur.progressiveBlur}px" style:mask-image={edge && fade(edge, 'var(--canvas)')}></div>{/if}

<style>
  .soft { position: absolute; inset: 0; pointer-events: none; -webkit-backdrop-filter: blur(var(--soft)); backdrop-filter: blur(var(--soft)); }
  /* It goes on past the edge, where a blur would let the ground through. */
  .own { position: absolute; inset: calc(-1 * var(--space-edge)); pointer-events: none; filter: blur(var(--soft)); }
</style>
