<!-- STAND-IN. The charts exploration owns how achievements look; this file is the one place to swap it. -->
<script lang="ts">
  import { wide } from '../../shared/data';
  let { art, progress = 1, size = '100%', turn = false }: { art: string; progress?: number; size?: string; turn?: boolean } = $props();
</script>
<span class="medal" class:done={progress >= 1} class:turn style:--s={size} style:--p={progress}><span class="rim"></span><img src={wide(art)} alt="" draggable="false" /><span class="shine"></span></span>
<style>
  .medal { position: relative; display: block; width: var(--s); aspect-ratio: 1; border-radius: 50%; flex: none; } .rim { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(#fff calc(var(--p) * 360deg), rgb(255 255 255 / .16) 0); mask: radial-gradient(closest-side, transparent 91%, #000 92%); }
  .done .rim { background: conic-gradient(from 210deg, #8d929d, #fff 12%, #9aa0ac 24%, #f4f6fa 40%, #7f858f 55%, #fff 70%, #a5aab5 85%, #8d929d); mask: radial-gradient(closest-side, transparent 87%, #000 88%); filter: drop-shadow(0 3px 6px rgb(0 0 0 / .5)); }
  img { position: absolute; inset: 11%; width: 78%; height: 78%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 .5px rgb(0 0 0 / .4), 0 1px 3px rgb(0 0 0 / .6); } .done img { inset: 12%; width: 76%; height: 76%; } .medal:not(.done) img { filter: saturate(.2) brightness(.7); }
  .shine { position: absolute; inset: 12%; border-radius: 50%; background: radial-gradient(120% 80% at 50% -8%, rgb(255 255 255 / .5), rgb(255 255 255 / .08) 48%, transparent 50%); } .medal:not(.done) .shine { opacity: .4; }
  .turn { animation: turn calc(var(--move-time) * 1.6) var(--move-curve) both; } @keyframes turn { from { transform: perspective(500px) rotateY(-540deg) scale(.4); } to { transform: perspective(500px) rotateY(0) scale(1); } }
  @media (prefers-reduced-motion: reduce) { .turn { animation: none; } }
</style>
