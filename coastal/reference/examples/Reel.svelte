<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: {}, more: [] };
</script>
<script lang="ts">
  import { Mirror, Reel } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass, trailer } from '../made-up';
  let video = $state<HTMLVideoElement>();
  // The reel only holds the film. Whoever uses it plays it.
  $effect(() => { if (!video) return; video.muted = video.loop = true; video.src = trailer.src; void video.play().catch(() => {}); });
</script>

<Reel bind:video name="A trailer" />
<Plate art={saltglass.wide}><Mirror of={video} /></Plate>
