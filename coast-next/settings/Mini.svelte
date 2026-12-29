<!-- Everything there is to set, a row for each, with what belongs together on one piece of glass, as in the app since v0.9. A row says at its end what is set there, where one thing says it. It is the settings page in the sidebar, and can stand under something else as well. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../coastal';
  import { sorted, yours, type Settings } from './list.svelte';
  let { settings, managed = false, says = {}, onopen }: {
    settings: Settings; managed?: boolean;
    /** What a row says at its end, by its tab, where the settings themselves do not know it. */
    says?: Record<string, string | undefined>;
    onopen: (tab: string) => void;
  } = $props();
  const seen: Record<string, string> = { public: 'Everyone', friends: 'Friends', private: 'Only you' };
  const said = $derived<Record<string, string | undefined>>({ privacy: seen[String(settings.now.audience)], playback: `Autoplay ${settings.now.next ? 'on' : 'off'}`, ...says });
  /** For a managed profile only those with something in them. */
  const there = (id: string) => !managed || ['profile', 'requests', 'about'].includes(id) || yours.find((one) => one.id === id)!.groups.some((group) => settings.of(group.settings, true).length);
  const shown = $derived(sorted.map(({ name, tabs }) => ({ name, tabs: tabs.filter(there).map((id) => yours.find((one) => one.id === id)!) })).filter(({ tabs }) => tabs.length));
</script>

<Stack>
  {#each shown as { name, tabs } (name)}
    <Cells label={name}>
      {#each tabs as { id, label, icon } (id)}<Cell {icon} {label} value={said[id]} opens onclick={() => onopen(id)} />{/each}
      {#if name === 'More'}<Cell icon="trash" label="Clear saved pictures" onclick={() => {}} /><Cell icon="left" label="Classic Coast" onclick={() => {}} />{/if}
    </Cells>
  {/each}
</Stack>
