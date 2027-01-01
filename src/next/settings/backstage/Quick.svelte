<!-- Backstage in the sidebar, the first page, built like the hub's own rows: what waits for an answer with everything that happened under it, who watches, two things done in passing, and at the foot a row for every part. A row says at its end what waits in it, or how the one thing stands that matters most. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Arrives, Cell, Cells, Named, Rows, Stack, Surface } from 'coastal';
  import { levelOf, openAreas, type AdminArea } from '#lib/auth/admin-areas.js';
  import { forAdmins, stateOf } from '../../automations/words';
  import { people as counted } from '../../people/access';
  import type { Hub } from '../../hub/hub.svelte';
  import { shortly } from './backups';
  import { bring } from './bring.svelte';
  import { addressOf, lots, parts, partOf, sees, type PartId } from './parts';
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
  const { view } = $derived(kept), theirs = $derived(view.developer || (view.paused === 'owner' && !view.you.owner)), { backups, config } = $derived(server);
  const held = $derived(view.held.length + view.asked.filter((one) => forAdmins(one, kept.all)).length);
  /** What each part has waiting. */
  const waiting = (part: PartId) => trouble.filter(({ where }) => where?.startsWith('/backstage') && partOf(addressOf(where.split('/').slice(2)), running.about) === part).length + (part === 'requests' ? wanted + held + hub.reports.total : 0);
  /** How each stands, where one thing says it. */
  const how = $derived<Partial<Record<PartId, string>>>({
    people: running.rest?.people.stage === 'ready' ? counted(running.rest.people.everyone.length) : undefined,
    playback: config && `Up to ${config.system.maxBitrateMbps} Mbps`,
    automations: kept.stage !== 'ready' ? undefined : view.developer ? 'Developer mode' : view.paused ? 'Paused' : kept.all.some((one) => stateOf(one, view) === 'Needs a look') ? 'Needs a look' : undefined,
    services: running.rest?.connections.stage === 'ready' ? `${running.rest.connections.all.length || 'None'} connected` : undefined,
  });
  // They come with the rest of Backstage, which is fetched once this page stands.
  $effect(() => { const { rest } = running; if (rest) untrack(() => { if (may('people') !== 'hidden') running.look(rest.people); if (may('services') !== 'hidden') running.look(rest.connections); }); });
  let all = $state(false);
  // What more there is of requests stands on their own page, so only the rest of the others opens here.
  const waits = $derived(capped([...trouble.map(({ note }) => note), ...(asks ? hub.going.wanted : []), ...wrong.map((one) => reportRow(one, () => hub.report('waits', `answer:${one.id}`)))], trouble.length + wanted + wrong.length, all, () => { if (!all && trouble.length + wrong.length) all = true; else hub.ask('people'); }));
</script>

<Arrives><Stack>
  <Rows label="What’s going on" notes={[...waits, { id: 'activity', icon: 'bell', title: 'All activity', line: waits.length ? undefined : 'Nothing waits for you', news: told?.news.backstage || undefined, open: () => (hub.at = ['activity']) }]} />
  {#if sees('server/watched', may)}<Watches {running} may={(address) => sees(address, may)} still={may('server') !== 'change'} onopen={(address) => { hub.at = [address]; }} />{/if}
  {#if may('automations') !== 'hidden' || may('server') !== 'hidden'}<Stack across>
    {#if may('automations') !== 'hidden'}<Surface material="glass" size="row" pressed={!!view.paused} disabled={kept.stage !== 'ready' || theirs || !view.may.change} onclick={() => void kept.pause(!view.paused)}><Named name="Pause automations" line={view.developer ? 'Developer mode' : theirs ? 'Paused by the owner' : view.paused ? 'Paused' : view.you.owner ? 'All running' : 'All but the locked'} /></Surface>{/if}
    {#if may('server') !== 'hidden' && backups?.available !== false}{#if backups && !backups.policy.recipient}<Surface material="glass" size="row" onclick={() => (hub.at = ['server/backup'])}><Named name="Set up backups" line="There are none yet" /></Surface>{:else}<Surface material="glass" size="row" busy={server.backingUp} disabled={!backups || may('server') !== 'change'} onclick={server.backUp}><Named name="Back up now" line={backups && shortly(backups)} /></Surface>{/if}{/if}
  </Stack>{/if}
  {#each lots as { name, parts: ids } (name)}{@const some = parts.filter(({ id }) => ids.includes(id) && sees(id, may))}{#if some.length}<Cells title={name}>
    {#each some as { id, label, icon } (id)}{@const many = waiting(id)}<Cell {icon} {label} value={many ? `${many} waiting` : how[id]} opens onclick={() => (hub.at = [id])} />{/each}
  </Cells>{/if}{/each}
</Stack></Arrives>
