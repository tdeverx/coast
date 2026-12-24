<!-- The same three questions on every universe: in what order, how much of it, and along which route. -->
<script lang="ts">
  import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { useVerse } from '../verse.svelte';
  let { order = true }: { order?: boolean } = $props(); const v = useVerse(), moves = useMoves();
</script>
<div class="lens" role="group" aria-label="How to show this universe">
  {#if order}<SegmentedControl label="Order" value={v.order} onchange={o => v.order = o as typeof v.order} options={[{ value: 'release', label: 'Release' }, { value: 'story', label: 'Story' }]} />{/if}
  <SegmentedControl label="How much" value={v.show} onchange={o => v.show = o as typeof v.show} options={[{ value: 'all', label: 'All' }, { value: 'essential', label: 'Essential' }, { value: 'left', label: 'Left' }]} />
  {#if v.route !== null}<span in:moves.pop><Button actionSize="small" contentSpec={{ text: v.u.routes[v.route][0], icon: 'close' }} onclick={() => v.route = null} /></span>{/if}
  {#if v.strand}<span in:moves.pop style:--c={v.hue(v.strand)}><Button actionSize="small" contentSpec={{ text: v.u.strands.find(s => s.id === v.strand)!.name, icon: 'close' }} onclick={() => v.strand = null} /></span>{/if}
</div>
<style>.lens { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .lens > :global(.segmented-control) { width: auto !important; flex: none; }</style>
