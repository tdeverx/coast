<!-- The settings page in the sidebar. What changes often stands here at once, and every group leads to the rest of it. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../coastal';
  import { yours, type Settings } from './list.svelte';
  import Setting from './Setting.svelte';
  let { settings, managed = false, admin = false, onopen }: {
    settings: Settings; managed?: boolean;
    /** Looks after the server, so there is a way there. */
    admin?: boolean;
    onopen: (tab: string) => void;
  } = $props();
  const near = $derived(settings.for(managed));
  /** The ones with nothing at hand, and for a managed profile only those with something in them. */
  const others = $derived(yours.filter(({ id, label, groups }) => !near.some(({ name }) => name === label) && (id === 'account' || !managed || groups.some((group) => settings.of(group.settings, true).length))));
</script>

<Stack>
  <Cells label="Settings">{#each others as { id, label, icon } (id)}<Cell {icon} {label} opens onclick={() => onopen(id)} />{/each}</Cells>
  {#each near as group (group.name)}
    <Cells title={group.name}>
      {#each group.settings as setting (setting.id)}<Setting {setting} {settings} />{/each}
      <Cell icon="more" label={`More in ${group.name}`} opens onclick={() => onopen(yours.find(({ label }) => label === group.name)!.id)} />
    </Cells>
  {/each}
  {#if admin}<Cells title="Server"><Cell icon="server" label="Backstage" opens href="#backstage" /></Cells>{/if}
</Stack>
