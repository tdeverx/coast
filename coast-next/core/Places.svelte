<!-- The library's places as a row, in the look of the networks and studios: each type, and then the genres, studios and networks, which open as a list in the search. -->
<script lang="ts">
  import { Section, World } from '../../coastal';
  import { useCore } from './core.svelte';
  import { lists, names, types } from './places';
  const core = useCore();
  /** by hand: what one of each is called, as a type is named after many */
  const said: Record<string, string> = { album: 'albums' };
</script>

<Section title="Library" steps>
  {#each types as { value, label, many, arts } (value)}<World as="wall" name={label} line={`${many} ${said[value] ?? label.toLowerCase()}`} {arts} onclick={() => core.go({ page: 'discover', id: value })} />{/each}
  {#each names as list (list)}{@const { label, all, arts } = lists[list]}<World as="wall" name={label} line={`${all.length} ${label.toLowerCase()}`} {arts} onclick={() => core.find(list)} />{/each}
</Section>
