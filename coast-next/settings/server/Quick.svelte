<!-- Backstage's settings in the sidebar: what waits, the few things done in passing, and the way to every page. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch } from '../../../coastal';
  import { levelOf } from '../../people/access';
  import type { Running } from '../running.svelte';
  import { tabsOf } from './tabs';
  let { running }: { running: Running } = $props();
  const { people, automations } = $derived(running), waiting = $derived<Record<string, number>>({ overview: running.failed.length, people: people.asked.length, requests: running.pending.length });
  const may = (area: string) => levelOf(people.me, area) === 'change', theirs = $derived(automations.paused === 'owner' && automations.as === 'admin');
</script>

<Stack>
  <Cells label="Pages">{#each tabsOf(people.me) as { value, label, icon } (value)}<Cell {icon} {label} value={waiting[value] ? `${waiting[value]} waiting` : undefined} opens href={`#backstage/${value}`} />{/each}</Cells>
  <Cells title="In passing">
    <Cell icon="pause" label={automations.as === 'owner' ? 'Pause automations' : 'Pause all but the locked'} disabled={theirs || !may('automations')}><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? automations.as : ''; }} /></Cell>
    <Cell icon="save" label="Back up now" line={running.saved[0] && `Last: ${running.saved[0].when}`} busy={running.busy === 'backup'} disabled={!may('server')} onclick={running.backUp} />
  </Cells>
</Stack>
