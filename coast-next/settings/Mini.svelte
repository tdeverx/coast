<!-- The settings page in the sidebar: a row for everything there is to set, with what belongs together on one piece of glass. A row says at its end what is set there, where one thing says it. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../coastal';
  import { parts, yours, type Settings } from './list.svelte';
  import type { Mine } from './mine.svelte';
  let { settings, mine, theme = 'Your own', me, managed = false, onopen }: {
    settings: Settings; mine: Mine; me: string; managed?: boolean;
    /** What the theme is called. */
    theme?: string;
    onopen: (tab: string) => void;
  } = $props();
  /** For a managed profile only those with something in them. */
  const there = (id: string) => { const tab = yours.find((one) => one.id === id)!; return ['profile', 'requests', 'about'].includes(id) || !managed || tab.groups.some((group) => settings.of(group.settings, true).length) ? [tab] : []; };
  const shown = $derived(parts.map(({ name, tabs }) => ({ name, tabs: tabs.flatMap(there) })).filter(({ tabs }) => tabs.length));
  const on = $derived(Object.values(mine.logins).filter(Boolean).length);
  const says = $derived<Record<string, string | undefined>>({
    security: mine.safe(me).twice ? 'Second step on' : 'Second step off',
    privacy: { public: 'Everyone', friends: 'Friends', private: 'Only you' }[settings.now.audience as string],
    appearance: theme, playback: settings.now.next ? 'Autoplay on' : 'Autoplay off',
    services: on ? `${on} connected` : 'None',
  });
</script>

<Stack>
  {#each shown as { name, tabs } (name)}
    <Cells label={name}>{#each tabs as { id, label, icon } (id)}<Cell {icon} {label} value={says[id]} opens onclick={() => onopen(id)} />{/each}</Cells>
  {/each}
</Stack>
