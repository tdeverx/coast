<!-- A no, with why, and what whoever asked gets to read. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Rows, Stack, Waiting } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import type { RequestEntry } from '#lib/media/request-pages.js';
  import { api } from '#lib/ui/client.js';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { reasons } from './words';
  let { id, requests, onanswered }: { id: string; requests: Requests; onanswered: () => void } = $props();
  let one = $state.raw<RequestEntry>(), gone = $state(false), reason = $state(reasons[0]!), own = $state(''), busy = $state(false);
  $effect(() => { const wanted = id; one = requests.waits?.people.flatMap((person) => person.requests).find((entry) => entry.id === wanted) ?? one; if (one?.id !== wanted) api<RequestEntry>(`requests/${wanted}`, undefined, 'GET').then((entry) => { one = entry; }, () => { gone = true; }); });
  const says = $derived(own.trim() || reason), title = $derived(one && shownOf(one.item));
  const decline = async () => { busy = true; try { if (await requests.answer([one!], 'decline', { reason: says })) onanswered(); } finally { busy = false; } };
</script>

<Stack>
  {#if gone}<Trouble stage="gone" what="request" line="It was cancelled or answered meanwhile." />
  {:else if !one || !title}<Waiting as="tiles" many={3} />
  {:else}
    <Cells label="Why">
      {#each reasons as text (text)}<Cell label={text} pressed={!own.trim() && reason === text} onclick={() => { reason = text; own = ''; }} />{/each}
      <Cell icon="chat" label="Own words"><Field bind:value={own} placeholder="Optional" length={200} /></Cell>
    </Cells>
    <Rows named label={`What ${one.person?.name ?? 'whoever asked'} gets`} notes={[{ id: 'told', title: `${title.name}, not this time`, line: says, art: title.wide || undefined, actions: [{ text: 'Ask again', run: () => {} }] }]} />
    <Button tinted wide danger label="Decline" {busy} onclick={() => void decline()} />
  {/if}
</Stack>
