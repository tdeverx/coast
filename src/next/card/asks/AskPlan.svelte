<!-- When you want to watch, read, play or listen to it. Coast says so a little before, and a party can come with it. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Swap, Switch } from 'coastal';
  import { change } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import type { Made } from '../badges';
  import { Friends } from './friends.svelte';
  import { dayOf, evening, latest, partied, planBody, planWrong } from './words';
  let { id, name, kind, party: allowed = false, onclose }: { id: string; name: string; kind: Made; /** Whoever plans may have parties at all. */ party?: boolean; onclose: () => void } = $props();
  const now = new Date(), start = evening(now), saving = createOperation(), friends = new Friends();
  let open = $state(true), date = $state(start.date), time = $state(start.time), party = $state(false), going = $state<string[]>([]), wrong: string | undefined = $state();
  const together = $derived(allowed && partied(kind) && party);
  $effect(() => { if (together) untrack(() => { if (!friends.ready) void friends.next(); }); });
  onDestroy(friends.stop);
  const says = $derived(wrong ?? (saving.error || (together && friends.failed) || undefined));
  async function save() {
    const at = new Date(`${date}T${time}`);
    wrong = planWrong(at, new Date(), together ? going : []);
    if (!wrong && await saving.run(() => change('planning', planBody(id, at, together, $state.snapshot(going))))) open = false;
  }
</script>

{#snippet more()}<Cell icon="more" label="More friends" keeps busy={friends.busy} onclick={() => void friends.next()} />{/snippet}

<Dialog bind:open busy={saving.busy} title={`Plan ${name}`} {onclose} onsend={() => void save()}>
  <Cells material="fill" disabled={saving.busy} state={says ? 'wrong' : undefined} message={says}>
    <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} min={dayOf(now)} max={latest(now)} required onchange={() => (wrong = undefined)} /></Cell>
    <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required onchange={() => (wrong = undefined)} /></Cell>
    {#if allowed && partied(kind)}<Cell icon="party" label="Plan a party"><Switch bind:on={party} /></Cell>{/if}
    <Swap id={together ? 'friends' : undefined} what={together || undefined}>{#snippet children()}<Picker icon="friends" label="Friends" bind:value={going} empty="Nobody yet" all={friends.more ? undefined : 'Everyone'} busy={friends.busy && !friends.ready} options={friends.all.map(({ id, name, art }) => ({ value: id, label: name, art }))} more={friends.more ? more : undefined} onchange={() => (wrong = undefined)} />{/snippet}</Swap>
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={saving.busy} onclick={() => (open = false)} /><Button tinted submit label="Save" busy={saving.busy} whenBusy={{ label: 'Saving' }} />{/snippet}
</Dialog>
