<!-- In which order, at the foot of the page. Routes through the universe are behind the last button. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Cells, Dock, Segmented, Stack } from '../../coastal';
  import type { Verse } from './universe.svelte';
  let { verse, children }: { verse: Verse; children?: Snippet } = $props();
</script>

{#snippet routes()}<Cells>{#each verse.routes as { value, label, list } (value)}<Cell {label} line={`${verse.done(list)} of ${list.length} seen`} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}</Cells>{/snippet}

<Dock at="bottom"><Stack across spread>
  <Segmented label="Order" options={verse.orders} bind:value={verse.order} />
  <Button bare icon="orbit" label="Routes" pressed={!!verse.route} opens="menu" menu={routes} />
  {@render children?.()}
</Stack></Dock>
