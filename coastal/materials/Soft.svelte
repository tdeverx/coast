<!--
  A blur of one strength that the browser draws, under a fade on the same curve as the progressive one. For a device that one is too much for.
  The glass sees the page without it, so what stands on it bends something sharp.
-->
<script lang="ts">
  import { blur, onPicture } from '../tokens/materials';
  import { fade } from './materials';
  let { edge, words = false }: {
    /** Where all of it is there. */
    edge: 'top' | 'right' | 'bottom' | 'left';
    /** Words stand on a picture there, see `onPicture`. */
    words?: boolean;
  } = $props();
</script>

<div class="soft" data-lg-ignore style:--soft="{words ? onPicture.blur : blur.progressiveBlur}px" style:mask-image={fade(edge, 'var(--canvas)')}></div>

<style>
  .soft { position: absolute; inset: 0; pointer-events: none; -webkit-backdrop-filter: blur(var(--soft)); backdrop-filter: blur(var(--soft)); }
</style>
