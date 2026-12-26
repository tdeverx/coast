<!-- What is in one folder, by name. -->
<script lang="ts">
  import { Cell, Cells } from '../../index';
  import { inFolder } from '../finding.svelte';
  import type { Reference } from '../state.svelte';
  let { reference, folder }: { reference: Reference; folder: string } = $props();
</script>

<Cells label={folder}>{#each inFolder(folder) as { id, name } (id)}<Cell label={name} pressed={reference.at?.id === id} href="#{id}" />{/each}</Cells>
