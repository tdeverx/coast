<!-- Everyone's picture behind the dial, crossing over as it turns. -->
<script lang="ts">
  import { tall } from '../../shared/data'; import { large } from '../heroes'; import { useCoast } from '../coast.svelte'; let { at, big = false }: { at: number; big?: boolean } = $props(); const coast = useCoast(), n = $derived(coast.faces.length);
  const off = (i: number) => { const d = (((i - at) % n) + n) % n; return d > n / 2 ? d - n : d; };
</script>
{#each coast.faces as p, i (p.id)}{@const d = off(i)}{#if Math.abs(d) < 1.2}<img src={big ? large(p.art) : tall(p.art)} alt="" aria-hidden="true" style:opacity={Math.max(0, 1 - Math.abs(d) * 1.4)} style:transform={`translateX(${d * 14}%) scale(1.08)`} />{/if}{/each}
<style>img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }</style>
