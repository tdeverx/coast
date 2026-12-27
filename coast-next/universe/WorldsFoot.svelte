<script lang="ts">
  import { Dock, Segmented, Stack } from '../../coastal';
  import type { Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
</script>

<Dock at="bottom" wide><Stack><Segmented label="Which part" options={[{ value: '', label: 'All' }, ...verse.u.strands.map(({ id, name }) => ({ value: id, label: name }))]} bind:value={() => verse.strand ?? '', (id) => (verse.strand = id || undefined)} /></Stack></Dock>
