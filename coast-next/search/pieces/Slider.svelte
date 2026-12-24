<!-- How much of something. The jelly physics, straight from the refactor. -->
<script lang="ts">
  import GlassSlider from '../jelly/GlassSlider.svelte';
  let { label, value, onchange }: { label: string; value: number; onchange: (value: number) => void } = $props();
</script>

<GlassSlider class="bar-slider" aria-label={label} {value} onValueChange={onchange} />

<style>
  :global(.bar-slider) { --lg-slider-fill: var(--accent); --lg-slider-track: var(--fill-quiet); width: 100%; pointer-events: auto; }
</style>
