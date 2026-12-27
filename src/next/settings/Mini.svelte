<!-- The settings page in the sidebar: a row for everything there is to set, with what belongs together on one piece of glass. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import { parts, yours } from './list';
  import { told } from '../notes/told';
  import type { Yours } from './yours.svelte';
  import { built } from './yours/tabs';
  let { settings, onopen }: { settings: Yours; onopen: (tab: string) => void } = $props();
  /** Only those with something in them for whoever is in use. */
  const there = (id: string) => { const tab = yours.find((one) => one.id === id)!; return built(id, settings.account.managed) ?? tab.groups.some((group) => settings.of(group.settings).length) ? [tab] : []; };
  const shown = $derived(parts.map(({ name, tabs }) => ({ name, tabs: tabs.flatMap(there) })).filter(({ tabs }) => tabs.length));
  // The server answers this address, not the app, so the browser has to ask for it.
  const classic = () => location.assign('/classic');
  // The browser keeps posters and backdrops so that a page comes back fast. Only the server can tell it to let go of them.
  const forget = async () => {
    const done = await fetch('/api/v1/settings/pictures', { method: 'DELETE' }).then(({ ok }) => ok, () => false);
    if (done) told.say({ icon: 'check', title: 'Saved pictures cleared', line: 'They load afresh from here on' }); else told.failed('Couldn’t clear the saved pictures');
  };
</script>

<Stack>
  {#each shown as { name, tabs } (name)}
    <Cells label={name}>
      {#each tabs as { id, label, icon } (id)}<Cell {icon} {label} opens onclick={() => onopen(id)} />{/each}
      {#if name === 'More'}<Cell icon="trash" label="Clear saved pictures" onclick={forget} /><Cell icon="left" label="Classic Coast" onclick={classic} />{/if}
    </Cells>
  {/each}
</Stack>
