<!-- Someone's request, as they saw it when they asked. Which seasons can still be changed before the yes. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Rows, Section, Stack, Text, Waiting } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import type { RequestAbout, RequestEntry, RequestRoom } from '#lib/media/request-pages.js';
  import type { RequestDestination } from '#lib/media/requests.js';
  import { api } from '#lib/ui/client.js';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import Seasons from './Seasons.svelte';
  import { many } from '../when';
  import { everyone, roomSaid, watchedSaid, when } from './words';
  let { id, requests, go, onanswered }: { id: string; requests: Requests; go: (to: string) => void; onanswered: () => void } = $props();
  let one = $state.raw<RequestEntry>(), gone = $state(false), about = $state.raw<RequestAbout>(), servers = $state.raw<RequestDestination[]>([]), room = $state.raw<RequestRoom>({}), picks = $state<number[]>([]), busy = $state(false);
  $effect(() => {
    const wanted = id;
    void (async () => {
      if (!requests.waits) await requests.readWaits();
      try { one = requests.waits?.people.flatMap((person) => person.requests).find((entry) => entry.id === wanted) ?? await api<RequestEntry>(`requests/${wanted}`, undefined, 'GET'); } catch { gone = true; return; }
      picks = [...one.seasons];
      // What it takes and which other seasons there are come along after, so an answer never waits for them.
      void api<RequestRoom>(`requests/${wanted}/room`, undefined, 'GET').then((known) => { room = known; }, () => {});
      if (one.seasons.length) void requests.choices(one.item.id).then((all) => { ({ about, servers } = all); }, () => {});
    })();
  });
  const habit = $derived(requests.waits?.people.find(({ person }) => person.id === one?.person?.id)), may = $derived(!!requests.waits?.may || !!one?.home), title = $derived(one && shownOf(one.item));
  const server = $derived(servers.find(({ variants }) => variants[one?.is4k ? 'fourK' : 'standard']?.seasons.some(({ number, requested }) => requested && one!.seasons.includes(number))) ?? servers[0]);
  const same = $derived(!!one && picks.length === one.seasons.length && picks.every((season) => one!.seasons.includes(season)));
  const takes = $derived(roomSaid(room.each, room.free, picks));
  const approve = async () => { busy = true; try { if (await requests.answer([one!], 'approve', same ? {} : { seasons: picks })) onanswered(); } finally { busy = false; } };
</script>

{#if gone}<Stack><Trouble stage="gone" what="request" line="It was cancelled or answered meanwhile." /></Stack>
{:else if !one || !title}<Stack><Waiting as="note" /><Waiting caption /></Stack>
{:else}
  <Stack><Rows label="Who asked" notes={[{ id: 'who', title: one.person ? everyone(one.person.name, one.also) : 'You', line: one.also ? 'One answer for all of them' : habit && watchedSaid(habit), faces: one.person && [one.person, ...one.also ?? []].map(({ name, avatar }) => ({ name, art: avatar ?? undefined })) }]} /></Stack>
  {#if about}<Seasons {about} {server} sharp={one.is4k} own={[...one.seasons]} alone bind:picks fixed={!may || !!one.joined} />
  {:else}<Section title={title.name} list="cards"><Card art={title.talls} name={title.name} caption line={title.line} /></Section>{/if}
  <Stack>
    <Cells>
      <Cell icon="clock" label="Asked" value={when(one.asked)} />
      {#if one.bumped}<Cell icon="send" label="Bumped" value={when(one.bumped)} />{/if}
      {#if one.is4k}<Cell icon="hd" label="In 4K" value="Yes" />{/if}
      {#if takes}<Cell icon="server" label="Room" value={takes} />{/if}
    </Cells>
    {#if one.state !== 'pending'}<Text as="p" quiet>It was answered already.</Text>
    {:else if may}
      <Stack gap="nest">
        <Button tinted wide tone="success" label={!one.seasons.length ? 'Approve' : picks.length ? `Approve ${many(picks.length, 'season')}` : 'Pick a season'} disabled={!!one.seasons.length && !picks.length} {busy} onclick={() => void approve()} />
        <Button tinted wide danger label="Not this time" disabled={busy} onclick={() => go(`why:${id}`)} />
      </Stack>
    {:else if requests.waits?.why}<Text as="p" quiet>{requests.waits.why}</Text>{/if}
  </Stack>
{/if}
