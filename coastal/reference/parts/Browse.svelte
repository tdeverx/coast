<!-- Everything there is, by folder, with a field to find it. -->
<script lang="ts">
  import { Cell, Cells, Field, Stack, Text } from '../../index';
  import { folders, type Reference } from '../state.svelte';
  let { reference, onpick }: { reference: Reference; onpick: () => void } = $props();
</script>

<Stack>
  <Cells label="Find a piece"><Cell icon="search" label="Find"><Field kind="search" placeholder="Name or use" bind:value={reference.query} /></Cell></Cells>
  {#if !reference.query}<Cells label="All of it"><Cell icon="layers" label="Everything" pressed={!reference.at} href="#all" onclick={onpick} /></Cells>{/if}
  {#each folders as folder (folder)}
    {@const found = reference.found.filter((entry) => entry.folder === folder)}
    {#if found.length}<Text as="h3" role="title">{folder}</Text>
      <Cells label={folder}>{#each found as { id, name } (id)}<Cell label={name} pressed={reference.at?.id === id} href="#{id}" onclick={onpick} />{/each}</Cells>{/if}
  {/each}
  {#if !reference.found.length}<Text quiet>Nothing called that</Text>{/if}
</Stack>
