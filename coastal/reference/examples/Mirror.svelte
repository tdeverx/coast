<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { whole: false }, more: [] };
</script>
<script lang="ts">
  import { Mirror, Reel } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass, trailer } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let video = $state<HTMLVideoElement>();
  $effect(() => { if (!video) return; video.muted = video.loop = true; video.src = trailer.src; void video.play().catch(() => {}); });
</script>

<Reel bind:video name="A trailer" />
<Plate art={saltglass.wide}><Mirror of={video} {...options} /></Plate>
