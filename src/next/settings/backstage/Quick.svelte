<!-- Backstage in the sidebar, the first page: the first few things that wait for an answer, who watches, the six parts, and what is done in passing. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Arrives, Badge, Cell, Cells, Named, Rows, Stack, Surface } from 'coastal';
  import { levelOf, openAreas, type AdminArea } from '#lib/auth/admin-areas.js';
  import { forAdmins } from '../../automations/words';
  import type { Hub } from '../../hub/hub.svelte';
  import { shortly } from './backups';
  import { bring } from './bring.svelte';
  import { addressOf, lines as every, parts, partOf, sees } from './parts';
  import { openStage } from '#lib/reports/model.js';
  import { reportRow } from '../../reports/row';
  import { runningOf } from './running.svelte';
  import { capped } from './waits';
  import Watches from './Watches.svelte';
  let { hub }: { hub: Hub } = $props();
  const me = $derived(hub.user()), told = $derived(hub.told()), may = (area: AdminArea) => levelOf(me, me?.areas ?? openAreas, area);
  const running = untrack(() => runningOf(hub)), { kept, settings: server } = running;
  // Each is only asked for by whoever may see it.
  $effect(() => untrack(() => { if (may('automations') !== 'hidden') running.look(kept); if (may('server') !== 'hidden') running.look(server); if (hub.may().requests) void hub.going.read(); bring(running); }));
  $effect(() => { if (!server.backingUp) return; const timer = setInterval(() => { if (!document.hidden) void server.look(); }, 3000); return () => clearInterval(timer); });

  const trouble = $derived(told?.waiting ?? []), asks = $derived(hub.may().requests && may('requests') === 'change'), wanted = $derived(asks ? hub.going.total : 0), wrong = $derived(hub.may().looks ? (hub.reports.waits ?? []).filter(({ stage }) => openStage(stage)) : []);
  $effect(() => { if (hub.may().looks) untrack(() => void hub.reports.readWaits()); });
  /** What each part has waiting. */
  const waiting = (part: string) => trouble.filter(({ where }) => where?.startsWith('/backstage') && partOf(addressOf(where.split('/').slice(2)), running.about) === part).length + (part === 'library' ? kept.view.held.length + kept.view.asked.filter((one) => forAdmins(one, kept.all)).length : part === 'now' ? wanted + hub.reports.total : 0);
  /** The first few things in it. People and services come with the server, so those are said here. */
  const first: Record<string, [string, AdminArea?][]> = { now: [['Who watches', 'server'], ['Activity'], ['Requests', 'requests'], ['Reports', 'requests']], library: [['Services', 'services']], messages: [['Webhooks', 'services']], upkeep: [['Tasks', 'automations']] };
  const holds = (part: string) => [...(first[part] ?? []).filter(([, area]) => !area || may(area) !== 'hidden').map(([label]) => label), ...every.filter((one) => one.part === part && part !== 'now' && sees(one.id, may)).map(({ label }) => label)].slice(0, 3).join(', ') || 'What runs by itself';
  let all = $state(false);
  // What more there is of requests stands on their own page, so only the rest of the others opens here.
  const waits = $derived(capped([...trouble.map(({ note }) => note), ...(asks ? hub.going.wanted : []), ...wrong.map((one) => reportRow(one, () => hub.report('waits', `answer:${one.id}`)))], trouble.length + wanted + wrong.length, all, () => { if (!all && trouble.length + wrong.length) all = true; else hub.ask('people'); }));
  const { view } = $derived(kept), theirs = $derived(view.developer || (view.paused === 'owner' && !view.you.owner));
  const { backups } = $derived(server);
</script>

<Arrives><Stack>
  <Stack gap="nest">
    <Rows label="What needs an answer" notes={waits} />
    {#if !waits.length}<Cells label="What needs an answer"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
  </Stack>
  {#if sees('server/watched', may)}<Watches {running} may={(address) => sees(address, may)} still={may('server') !== 'change'} onopen={(address) => { hub.at = [address]; }} />{/if}
  {#if may('automations') !== 'hidden' || may('server') !== 'hidden'}<Stack across>
    {#if may('automations') !== 'hidden'}<Surface material="glass" size="row" pressed={!!view.paused} disabled={kept.stage !== 'ready' || theirs || !view.may.change} onclick={() => void kept.pause(!view.paused)}><Named name="Pause automations" line={view.developer ? 'Developer mode' : theirs ? 'Paused by the owner' : view.paused ? 'Paused' : view.you.owner ? 'All running' : 'All but the locked'} /></Surface>{/if}
    {#if may('server') !== 'hidden' && backups?.available !== false}{#if backups && !backups.policy.recipient}<Surface material="glass" size="row" onclick={() => (hub.at = ['server/backup'])}><Named name="Set up backups" line="There are none yet" /></Surface>{:else}<Surface material="glass" size="row" busy={server.backingUp} disabled={!backups || may('server') !== 'change'} onclick={server.backUp}><Named name="Back up now" line={backups && shortly(backups)} /></Surface>{/if}{/if}
  </Stack>{/if}
  <Cells label="Parts">
    {#each parts.filter(({ id }) => sees(id, may)) as { id, label, icon } (id)}{@const many = waiting(id)}<Cell {icon} {label} line={holds(id)} value={many ? `${many} waiting` : undefined} opens onclick={() => (hub.at = [id])}>{#if id === 'now' && !many && told?.news.backstage}<Badge count={told.news.backstage} />{/if}</Cell>{/each}
  </Cells>
</Stack></Arrives>
