<!-- Backstage in the sidebar: the first few things that wait for an answer, the way to what happened and to every page, and what is done in passing. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Badge, Cell, Cells, Rows, Stack, Switch } from '../../../coastal';
  import { levelOf } from '../../people/access';
  import type { Running } from '../running.svelte';
  import { tabsOf } from './tabs';
  import { access, capped, requests, trouble } from './waits';
  let { running, news, onactivity, between }: { running: Running; /** What happened on the server since it was last looked at. */ news: number; onactivity: () => void; /** Stands under what waits for an answer. */ between?: Snippet } = $props();
  const { people, automations } = $derived(running), waiting = $derived<Record<string, number>>({ overview: running.failed.length, people: people.asked.length, requests: running.open });
  const may = (area: string) => levelOf(people.me, area) === 'change', theirs = $derived(automations.paused === 'owner' && automations.as === 'admin');
  let all = $state(false);
  /** Only what whoever looks can do something about. */
  const waits = $derived(capped([...(may('services') ? trouble(running) : []), ...(may('requests') ? requests(running) : []), ...(may('people') ? access(people).filter(({ actions }) => actions) : [])], all, { icon: 'more', title: 'The rest', open: () => { all = true; } }));
</script>

<Stack>
  <Stack gap="nest">
    <Rows label="What needs an answer" notes={waits} />
    {#if !waits.length}<Cells label="What needs an answer"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
  </Stack>
  {@render between?.()}
  <Cells label="Pages"><Cell icon="bell" label="Activity" opens onclick={onactivity}>{#if news}<Badge count={news} />{/if}</Cell>{#each tabsOf(people.me) as { value, label, icon } (value)}<Cell {icon} {label} value={waiting[value] ? `${waiting[value]} waiting` : undefined} opens href={`#backstage/${value}`} />{/each}</Cells>
  <Cells title="In passing">
    <Cell icon="pause" label={automations.as === 'owner' ? 'Pause automations' : 'Pause all but the locked'} disabled={theirs || !may('automations')}><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? automations.as : ''; }} /></Cell>
    <Cell icon="save" label="Back up now" line={running.saved[0] && `Last: ${running.saved[0].when}`} busy={running.busy === 'backup'} disabled={!may('server')} onclick={running.backUp} />
  </Cells>
</Stack>
