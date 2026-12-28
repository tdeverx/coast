<!-- Backstage in the sidebar: the first few things that wait for an answer, the way to what happened and to every page, and what is done in passing. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Badge, Cell, Cells, Rows, Stack, Switch } from 'coastal';
  import { levelOf, openAreas, type AdminArea } from '#lib/auth/admin-areas.js';
  import { Kept } from '../../automations/kept.svelte';
  import { forAdmins } from '../../automations/words';
  import type { Hub } from '../../hub/hub.svelte';
  import { lines } from './backups';
  import { Server } from './installation.svelte';
  import { tabs } from './tabs';
  import { capped, most } from './waits';
  let { hub }: { hub: Hub } = $props();
  const me = $derived(hub.user()), told = $derived(hub.told()), may = (area: AdminArea) => levelOf(me, me?.areas ?? openAreas, area);
  const kept = new Kept(), server = new Server();
  // Each is only asked for by whoever may see it.
  $effect(() => untrack(() => { if (may('automations') !== 'hidden') void kept.load(); if (may('server') !== 'hidden') void server.load(); if (hub.may().requests) void hub.going.read(); }));
  $effect(() => { if (!server.backingUp) return; const timer = setInterval(() => { if (!document.hidden) void server.look(); }, 3000); return () => clearInterval(timer); });

  const trouble = $derived(told?.waiting ?? []), asks = $derived(hub.may().requests && may('requests') === 'change'), wanted = $derived(asks ? hub.going.total : 0);
  /** What each page has waiting. */
  const waiting = (tab: string) => trouble.filter(({ where }) => where?.startsWith(`/backstage/${tab}`)).length + (tab === 'automations' ? kept.view.held.length + kept.view.asked.filter((one) => forAdmins(one, kept.all)).length : 0);
  let all = $state(false);
  // What more there is of requests stands on their own page, so only the rest of the others opens here.
  const waits = $derived(capped([...trouble.map(({ note }) => note), ...(asks ? hub.going.wanted : [])], trouble.length + wanted, all, () => { if (!all && trouble.length > most) all = true; else hub.ask('people'); }));
  const { view } = $derived(kept), theirs = $derived(view.developer || (view.paused === 'owner' && !view.you.owner));
  const { backups } = $derived(server);
</script>

<Stack>
  <Stack gap="nest">
    <Rows label="What needs an answer" notes={waits} />
    {#if !waits.length}<Cells label="What needs an answer"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
  </Stack>
  <Cells label="Pages">
    <Cell icon="bell" label="Activity" opens onclick={() => (hub.at = ['activity'])}>{#if told?.news.backstage}<Badge count={told.news.backstage} />{/if}</Cell>
    {#if hub.may().requests && may('requests') !== 'hidden'}<Cell icon="ticket" label="Requests" value={wanted ? `${wanted} waiting` : undefined} opens onclick={() => hub.ask('people')} />{/if}
    {#each tabs.filter(({ value }) => may(value as AdminArea) !== 'hidden') as { value, label, icon } (value)}{@const many = waiting(value)}<Cell {icon} {label} value={many ? `${many} waiting` : undefined} opens href={`/backstage/${value}`} />{/each}
  </Cells>
  {#if may('automations') !== 'hidden' || may('server') !== 'hidden'}<Cells title="Quick actions">
    {#if may('automations') !== 'hidden'}<Cell icon="pause" label={view.you.owner ? 'Pause automations' : 'Pause all but the locked'} line={view.developer ? 'Everything stands still in developer mode' : theirs ? 'The owner paused everything' : undefined} disabled={kept.stage !== 'ready' || theirs || !view.may.change}><Switch bind:on={() => !!view.paused, (on) => void kept.pause(on)} /></Cell>{/if}
    {#if may('server') !== 'hidden'}<Cell icon="save" label="Back up now" line={backups && lines(backups)} long busy={server.backingUp} disabled={!backups?.available || !backups.policy.recipient || may('server') !== 'change'} onclick={server.backUp} />{/if}
  </Cells>{/if}
</Stack>
