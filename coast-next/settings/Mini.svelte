<!-- The settings page in the sidebar: a few lines, and its title leads to all of them. -->
<script lang="ts">
  import { Cells, Stack } from '../../coastal';
  import type { Settings } from './list.svelte';
  import Setting from './Setting.svelte';
  let { settings, managed = false }: { settings: Settings; managed?: boolean } = $props();
</script>

<Stack>{#each settings.for(managed) as group (group.name)}<Cells label={group.name}>{#each group.settings as setting (setting.id)}<Setting {setting} {settings} />{/each}</Cells>{/each}</Stack>
