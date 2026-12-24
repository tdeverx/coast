<!-- Everything there is, by folder, with a field to find it. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Stack, Text } from '../../index';
  import { folders, type Reference } from '../state.svelte';
  let { reference, onall }: { reference: Reference; onall: () => void } = $props();
</script>

<Stack>
  <Cells label="Find a piece"><Picker icon="filter" label="Show" empty="Everything" bind:value={reference.folder} options={[{ value: '', label: 'Everything' }, ...folders.map((value) => ({ value, label: value }))]} /><Cell icon="search" label="Find"><Field kind="search" placeholder="Name or use" bind:value={reference.query} /></Cell></Cells>
  {#if !reference.query && !reference.folder}<Cells label="All of it"><Cell icon="layers" label="Side by side" pressed={!reference.at} href="#all" onclick={onall} /></Cells>{/if}
  {#each folders as folder (folder)}
    {@const found = reference.found.filter((entry) => entry.folder === folder)}
    {#if found.length}<Text as="h3" role="title">{folder}</Text>
      <Cells label={folder}>{#each found as { id, name } (id)}<Cell label={name} pressed={reference.at?.id === id} href="#{id}" onclick={() => (reference.picking = true)} />{/each}</Cells>{/if}
  {/each}
  {#if !reference.found.length}<Text quiet>Nothing called that</Text>{/if}
</Stack>
