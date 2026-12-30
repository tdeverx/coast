<!-- How much someone's account may play at once at most, and the way to ask for more. Nothing stands here for whoever has no such limit. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker } from 'coastal';
  import type { ownBitrate } from '#lib/server/auth/people.server.js';
  import { rightOf, says } from '#lib/auth/rights.js';
  import { api } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { told } from '../../notes/told';
  import { picked, valueOf } from '../../people/access';
  import { moreThan, standsOf } from './quality';
  /** As it comes: a moment is its words by then, and what was not asked for is not there. */
  type Limit = (Omit<NonNullable<Awaited<ReturnType<typeof ownBitrate>>>, 'until'> & { until: string | null }) | null;
  const right = rightOf('bitrate')!, mine = createResource<Limit>(null), sending = createOperation();
  const load = () => mine.load((signal) => api('access/bitrate', undefined, 'GET', { signal }));
  onMount(() => { void load(); return mine.dispose; });
  let open = $state(false), to = $state(''), why = $state('');
  const options = $derived(mine.data ? moreThan(mine.data.limit) : []);
  const begin = () => { const asked = mine.data?.asked; to = asked === undefined ? options[1]?.value ?? options[0]!.value : picked(asked); why = ''; sending.error = ''; open = true; };
  const send = () => void sending.run(async () => { await api('access/asks', { right: right.id, value: valueOf(right, to), why: why.trim() }); open = false; told.say({ icon: 'check', tone: 'success', title: 'You asked for it', line: 'You hear about it here' }); await load(); });
</script>

{#if mine.data}{@const { limit } = mine.data}
  <Cells title="Quality"><Cell icon="hd" label={right.label} line={standsOf(mine.data)} value={says(right, limit)} opens onclick={begin} /></Cells>
{/if}

<Dialog bind:open busy={sending.busy} title="Ask for a higher quality" message="Whoever runs the server decides, and for how long." onsend={send}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    <Picker icon="hd" label="Up to" {options} bind:value={() => to, (value) => { to = value as string; }} />
    <Cell icon="chat" label="Why"><Field length={300} autocomplete="off" placeholder="Optional" bind:value={why} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label="Ask" busy={sending.busy} />{/snippet}
</Dialog>
