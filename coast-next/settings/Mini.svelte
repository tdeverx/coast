<!-- The settings page in the sidebar: a row for everything there is to set, with what belongs together on one piece of glass. -->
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
  /** What there is to say at the end of a row, for whoever wants to see it here. */
  const says = $derived<Record<string, string | undefined>>(mine.rows !== 'set' ? {} : {
    security: mine.safe(me).twice ? 'Second step on' : undefined,
    privacy: { public: 'Everyone', friends: 'Friends', private: 'Only you' }[settings.now.audience as string],
    appearance: theme, playback: settings.now.next ? 'Autoplay on' : undefined,
    services: `${Object.values(mine.logins).filter(Boolean).length} connected`,
  });
</script>

<Stack>
  {#each shown as { name, tabs } (name)}
    <Cells label={mine.rows === 'named' ? undefined : name} title={mine.rows === 'named' ? name : undefined}>{#each tabs as { id, label, icon } (id)}<Cell {icon} {label} value={says[id]} opens onclick={() => onopen(id)} />{/each}</Cells>
  {/each}
</Stack>
