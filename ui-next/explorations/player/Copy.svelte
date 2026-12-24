<!-- A window onto what is playing. -->
<script lang="ts">
  import { picture } from './picture';
  let { at }: { at?: () => number | null } = $props();
  const copy = (canvas: HTMLCanvasElement) => { const c = { canvas, at }, p = picture(); p.copies.add(c); return () => { p.copies.delete(c); }; };
</script>
<canvas {@attach copy} aria-hidden="true"></canvas>
<style>canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }</style>
