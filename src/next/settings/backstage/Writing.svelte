<!-- A few words to everyone: they stand in Activity, and go by email to whoever chose that. Titles from the library can go along in the email. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Field, Picker, Stack, Switch } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { told } from '../../notes/told';
  import { Finding } from '../../finding.svelte';
  import { many as count } from '../../when';
  let { ondone }: { ondone: () => void } = $props();
  let title = $state(''), body = $state(''), email = $state(true), picks = $state.raw<string[]>([]), get = $state.raw<number | null>();
  const sending = createOperation(), titles = new Finding(), people = (many: number) => count(many, 'person gets', 'people get');
  onMount(() => { void api<{ mailed: number | null }>('notifications/broadcast', undefined, 'GET').then(({ mailed }) => { get = mailed; }, () => { get = null; }); });
  const mails = $derived(typeof get === 'number'), good = $derived(!!title.trim() && !sending.busy);
  const send = () => { if (good) void sending.run(async () => {
    const { mailed } = await api<{ mailed: number }>('notifications/broadcast', { title: title.trim(), body: body.trim(), level: 'normal', locked: false, email: mails && email, picks: mails && email ? picks : [] });
    told.say({ icon: 'check', tone: 'success', title: 'Sent to everyone', line: mailed ? `${people(mailed)} it by email` : undefined });
    ondone();
  }); };
</script>

{#snippet search()}<Cell icon="search" label="Find" busy={titles.busy}><Field placeholder="A title" length={200} state={titles.none ? 'info' : undefined} message="Nothing in the library by that name" ondone={(text) => void titles.seek(text)} /></Cell>{/snippet}

<Stack onsend={send}>
  <Cells title="What you say" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    <Cell icon="uppercase" label="Title"><Field required length={160} autocomplete="off" bind:value={title} /></Cell>
    <Cell icon="chat" label="Message"><Field kind="lines" placeholder="Optional" length={2000} autocomplete="off" bind:value={body} /></Cell>
  </Cells>
  {#if mails}<Cells title="By email" disabled={sending.busy}>
    <Cell icon="mail" label="By email too" line={get ? `${people(get)} these` : 'Nobody else chose these yet'}><Switch label="By email too" bind:on={email} /></Cell>
    <Picker icon="film" label="Titles" empty="None" disabled={!email} options={titles.options(picks)} more={search} bind:value={() => picks, (to) => { picks = (to as string[]).slice(0, 9); }} />
  </Cells>{/if}
  <Button tinted submit wide label="Send to everyone" busy={sending.busy} disabled={!good} />
</Stack>
