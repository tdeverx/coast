<!-- NEW. A picture turned into the light in the room, crossing over when the picture changes. -->
<script lang="ts">
  import { fade } from 'svelte/transition'; import { useMoves } from './feel';
  let { src, tint }: { src: string; tint?: string } = $props(); const moves = useMoves();
</script>
<div class="glow" aria-hidden="true" style:--tint={tint}>{#key src}<img {src} alt="" transition:fade={{ duration: moves.duration * .6 }} />{/key}<i></i></div>
<style>.glow { position: absolute; inset: 0; overflow: hidden; isolation: isolate; background: #000; } img { position: absolute; inset: -60px; width: calc(100% + 120px); height: calc(100% + 120px); max-width: none; object-fit: cover; filter: blur(40px) saturate(1.25); } i { position: absolute; inset: 0; mix-blend-mode: multiply; background: linear-gradient(color-mix(in srgb, var(--night) 45%, white), color-mix(in srgb, var(--night) 88%, white)); transition: background var(--move); }</style>
