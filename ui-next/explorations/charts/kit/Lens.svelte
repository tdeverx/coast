<!-- The glass that says where you are. It rides a spring and stretches with speed. -->
<script lang="ts">
  import { untrack } from 'svelte'; import { Spring } from '../../../system/spring.svelte';
  import { reduced, useMoves } from '../../shared/feel';
  let { x, y = 0, label, show = true, min, max }: { x: number; y?: number; label: string; show?: boolean; min?: number; max?: number } = $props();
  const moves = useMoves();
  const at = new Spring(untrack(() => ({ x, y })), moves.spring);
  let was = false, w = $state(0);
  // Appear where the finger is; only travel once visible.
  $effect(() => { const to = { x, y }, seen = show; untrack(() => at.set(to, { instant: reduced() || !was || !seen })); was = seen; });
  const lag = $derived(Math.min(1, Math.abs(at.target.x - at.current.x) / 90));
  const left = $derived(min === undefined || max === undefined ? at.current.x : Math.min(max - w / 2, Math.max(min + w / 2, at.current.x)));
</script>
<span class="lens" class:show bind:offsetWidth={w} aria-hidden="true" style:transform={`translate(-50%, -50%) translate(${left}px, ${at.current.y}px) scale(${1 + lag * .22}, ${1 - lag * .12})`}><span>{label}</span></span>
<style>
  .lens { position: absolute; left: 0; top: 14px; z-index: 3; height: 28px; padding-inline: 12px; border-radius: 99px; display: grid; place-items: center; white-space: nowrap; font: 750 12px/16px var(--chart-family); color: #fff; pointer-events: none;
    background: rgb(255 255 255 / .16); backdrop-filter: blur(6px) saturate(1.4); box-shadow: var(--chart-glass-edge), 0 4px 14px rgb(0 0 0 / .35); opacity: 0; transition: opacity var(--action-feedback, .16s ease); }
  .show { opacity: 1; }
</style>
