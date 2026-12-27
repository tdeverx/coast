<!-- The settings page in the sidebar. What changes often stands here at once, and every group leads to the rest of it. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import { yours } from './list';
  import Setting from './Setting.svelte';
  import { told } from '../notes/told';
  import type { Yours } from './yours.svelte';
  import { built } from './yours/tabs';
  let { settings, onopen }: { settings: Yours; onopen: (tab: string) => void } = $props();
  const near = $derived(settings.near);
  /** The ones with nothing at hand, and only those with something in them for whoever is in use. */
  const others = $derived(yours.filter(({ id, label, groups }) => !near.some(({ name }) => name === label) && (built(id, settings.account.managed) ?? groups.some((group) => settings.of(group.settings).length))));
  // The server answers this address, not the app, so the browser has to ask for it.
  const classic = () => location.assign('/classic');
  // The browser keeps posters and backdrops so that a page comes back fast. Only the server can tell it to let go of them.
  const forget = async () => {
    const done = await fetch('/api/v1/settings/pictures', { method: 'DELETE' }).then(({ ok }) => ok, () => false);
    if (done) told.say({ icon: 'check', title: 'Saved pictures cleared', line: 'They load afresh from here on' }); else told.failed('Couldn’t clear the saved pictures');
  };
</script>

<Stack>
  <Cells label="Settings">{#each others as { id, label, icon } (id)}<Cell {icon} {label} opens onclick={() => onopen(id)} />{/each}</Cells>
  {#each near as group (group.name)}
    <Cells title={group.name}>
      {#each group.settings as setting (setting.id)}<Setting {setting} {settings} />{/each}
      <Cell icon="more" label={`More in ${group.name}`} opens onclick={() => onopen(yours.find(({ label }) => label === group.name)!.id)} />
    </Cells>
  {/each}
  <Cells label="More"><Cell icon="trash" label="Clear saved pictures" onclick={forget} /><Cell icon="left" label="Classic Coast" onclick={classic} /></Cells>
</Stack>
