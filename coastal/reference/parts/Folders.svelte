<!-- Where the side starts: the one that is being looked at, and every folder of the kit. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../index';
  import { folderIcons, inFolder } from '../finding.svelte';
  import { folders, type Reference } from '../state.svelte';
  let { reference }: { reference: Reference } = $props();
</script>

<Stack>
  {#if reference.at && reference.beside}<Cells title={reference.at.name}><Cell icon="sliders" label="Options" opens onclick={() => (reference.panel = 'options')} /></Cells>{/if}
  <Cells title="In the kit">{#each folders as folder (folder)}<Cell icon={folderIcons[folder]} label={folder} value={String(inFolder(folder).length)} opens onclick={() => (reference.folder = folder)} />{/each}</Cells>
  <Cells label="All of it"><Cell icon="home" label="Everything" pressed={!reference.at} href="#all" /></Cells>
</Stack>
