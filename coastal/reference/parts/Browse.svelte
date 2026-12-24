<!-- Everything there is, by folder, with a field to find it. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Stack, Text } from '../../index';
  import { entries, folders, type Reference } from '../state.svelte';
  let { reference, onall }: { reference: Reference; onall: () => void } = $props();
</script>

<Stack>
  <Cells label="Find a piece"><Picker icon="filter" label="Show" empty="Everything" bind:value={reference.folder} options={[{ value: '', label: 'Everything' }, ...folders.map((value) => ({ value, label: value }))]} /><Cell icon="search" label="Find"><Field kind="search" placeholder="Name or use" bind:value={reference.query} /></Cell></Cells>
  {#if !reference.query && !reference.folder}<Cells label="All of it"><Cell icon="layers" label="Side by side" pressed={!reference.at} href="#all" onclick={onall} /></Cells>{/if}
  {#each folders as folder (folder)}
    {@const found = reference.found.filter((entry) => entry.folder === folder)}
    {#if found.length}{@const whole = entries.filter((entry) => entry.folder === folder).length}<Stack across spread><Text as="h3" role="title">{folder}</Text><Text role="small" quiet counts>{found.length === whole ? whole : `${found.length} of ${whole}`}</Text></Stack>
      <Cells label={folder}>{#each found as { id, name, used } (id)}<Cell label={name} value={used?.length ? `${used.length} ${used.length === 1 ? 'use' : 'uses'}` : undefined} pressed={reference.at?.id === id} href="#{id}" onclick={() => (reference.picking = true)} />{/each}</Cells>{/if}
  {/each}
  {#if !reference.found.length}<Text quiet>Nothing called that</Text>{/if}
</Stack>
