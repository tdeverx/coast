<!-- What the timeline is: an order, a route through it, or another universe. One choice, in one place. -->
<script lang="ts">
  import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { useVerse } from '../verse.svelte'; const v = useVerse(), all = $derived(v.path.startsWith('s:') ? [...v.paths, [v.path, v.pathName] as [string, string]] : v.paths);
</script>
<div class="paths"><SegmentedControl label="Watch order" value={v.path} onchange={p => v.path = p} options={all.map(([value, label]) => ({ value, label }))} /></div>
<style>.paths { padding-inline: var(--page); min-width: 0; display: flex; } .paths > :global(.segmented-control) { min-width: 0; max-width: 100%; }</style>
