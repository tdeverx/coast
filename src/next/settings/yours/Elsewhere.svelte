<!-- One of your accounts elsewhere: how it is connected, and what it then does. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Field, Stack } from 'coastal';
  import { api, change } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import Lines from '../Lines.svelte';
  import { group } from '../list';
  import { Does, type Accounts } from './accounts.svelte';
  import { back } from './back.svelte';
  import OnTrakt from './OnTrakt.svelte';
  import { collectionOf, goes, isOn, syncOf, type Entry, type Impact } from './service';
  let { entry, accounts }: { entry: Entry; accounts: Accounts } = $props();
  const login = $derived(entry.login), service = $derived(entry.service), on = $derived(isOn(login)), connection = $derived(login.connection);
  const does = new Does(() => accounts.read()), doing = createOperation();
  $effect.pre(() => { const now = login; untrack(() => does.take(now)); });

  const history = group('trakt').settings.find(({ id }) => id === 'trakt-history')!;

  let name = $state(''), password = $state('');
  /** Why it isn't connected: what went wrong here, or what it said on the way back. */
  const wrong = $derived(doing.error || (service.id === 'discord' ? back.said : ''));
  /** Signs in here, or goes to where someone signs in and comes back. */
  const connect = () => doing.run(async () => {
    back.said = '';
    const instanceId = login.id;
    if (service.id === 'jellyfin') {
      try { await (login.managedReconnect ? change('providers/jellyfin/reconnect', { instanceId }) : change('providers/jellyfin', { instanceId, username: name, password })); } finally { password = ''; }
      await accounts.read();
      told.say({ icon: 'check', tone: 'success', title: `${login.name} is connected` });
      return;
    }
    const { url } = await api<{ url: string }>(`providers/${service.id}/start`, { instanceId, ...(service.id === 'trakt' ? { traktSync: does.sync } : {}) });
    location.assign(url);
  });
  const drop = async (id: string, impact?: Impact) => { await change(`providers/${id}/disconnect`, { previewId: impact?.id }); await accounts.read(); };
  /** What goes with it is looked up first: a collection on Trakt can hold titles that are only there because of a server. */
  const disconnect = () => doing.run(async () => {
    const { id } = connection!, impact = service.id === 'jellyfin' ? await api<Impact>(`providers/${id}/source-preview`, undefined, 'GET') : undefined;
    asker.now = { title: `Disconnect ${login.name}?`, message: goes(impact, service.id), yes: 'Disconnect', danger: true, run: () => void doing.run(() => drop(id, impact)) };
  });

  /** Every server of yours, for a collection on Trakt that counts only some. */
  const servers = $derived(accounts.all.filter((one) => one.service.id === 'jellyfin' && isOn(one.login)).map(({ login }) => ({ value: login.connection!.id, label: login.name })));
  /** The accounts on Trakt that get more in their collection with this server. */
  const grows = $derived(accounts.all.filter((one) => {
    if (one.service.id !== 'trakt' || !isOn(one.login)) return false;
    const kept = one.login.connection!.settings, { enabled, scope, source, availableOnly } = collectionOf(kept);
    return syncOf(kept).export.collection && enabled && scope !== 'fixed' && (source === 'server' || availableOnly);
  }).map(({ login }) => login.name));

  // How far Coast is with bringing over what plays there. Looked at while it goes on, and now and then after that.
  type Scan = { state: string; processed: number; total: number | null; phase: string; error: string | null; attempts: number };
  let scan = $state.raw<Scan | null>(null);
  const going = $derived(scan?.state === 'pending' || scan?.state === 'running');
  const step = $derived(!scan ? '' : scan.state === 'pending' ? (scan.attempts ? 'Tries again soon' : 'Starts soon') : scan.state === 'running' ? (scan.phase === 'reconciling' ? 'Nearly there' : 'Bringing over what you played') : scan.state === 'succeeded' ? 'Everything you played is here' : scan.state === 'failed' ? 'Bringing it over failed' : 'Bringing it over was stopped');
  onMount(() => {
    let last = -Infinity, looks = false, left = false;
    const look = async () => {
      if (document.hidden || looks || service.id !== 'jellyfin' || !on || (!going && Date.now() - last < 15_000)) return;
      looks = true;
      try { const now = await api<Scan | null>(`providers/${connection!.id}/scan`, undefined, 'GET'); if (!left) scan = now; } catch { /* It says how far it was, and is asked again. */ }
      finally { looks = false; last = Date.now(); }
    };
    void look();
    const clock = setInterval(() => void look(), 2000);
    return () => { left = true; clearInterval(clock); };
  });
  const count = (value: number) => value.toLocaleString('en');
</script>

<Stack>
  {#if on}
    <Cells title="Connection" state={doing.error ? 'wrong' : undefined} message={doing.error || undefined}>
      <Cell icon="checkCircle" tone="success" label="Connected" line={service.by ? `Through ${service.by}` : connection!.username ? `As ${connection!.username}` : undefined} />
      {#if scan}<Cell icon={scan.state === 'failed' ? 'warning' : 'download'} tone={scan.state === 'failed' ? 'danger' : undefined} label={step} line={scan.error ?? undefined} busy={going} value={going && scan.processed ? (scan.total ? `${count(scan.processed)} of ${count(scan.total)}` : count(scan.processed)) : undefined} />{/if}
      {#if does.waiting}<Cell icon="history" label="Send your history" line="It waits for your yes" opens disabled={!!does.asking} busy={!!does.asking} onclick={() => does.set(history, does.value(history))} />{/if}
      {#if !service.by}<Cell icon="close" label="Disconnect" danger disabled={doing.busy} busy={doing.busy} onclick={() => void disconnect()} />{/if}
    </Cells>
  {:else if service.by}
    <Cells title="Connect" message={accounts.all.some((one) => one.service.name === service.by && isOn(one.login)) ? `Comes with your ${service.by} account, by itself, the first time you need it.` : `Comes with your ${service.by} account, so connect that first.`}><Cell icon="link" label="Not connected" /></Cells>
  {:else if service.id === 'comicvine'}
    <Cells title="Connect" message="The server looks comics up for everyone. There is nothing of yours to connect."><Cell icon="server" label="Through the server" /></Cells>
  {:else if service.id === 'jellyfin' && !login.managedReconnect}
    <Stack onsend={() => void connect()}>
      <Cells title="Connect" disabled={doing.busy} state={doing.error ? 'wrong' : undefined} message={doing.error || (grows.length ? `Your collection on ${grows.join(' and ')} then counts this server too.` : undefined)}>
        <Cell icon="atSign" label="Username"><Field required autocomplete="off" bind:value={name} /></Cell>
        <Cell icon="key" label="Password"><Field kind="password" placeholder="If it has one" autocomplete="current-password" bind:value={password} /></Cell>
      </Cells>
      <Button tinted submit wide label={`Connect ${login.name}`} busy={doing.busy} whenBusy={{ label: 'Connecting' }} />
    </Stack>
  {:else}
    <Cells title="Connect" state={wrong ? 'wrong' : undefined} message={wrong || (!login.configured ? `The server is not set up for ${login.name} yet.` : login.managedReconnect ? 'Coast made this account for you, so you need no password.' : `You sign in at ${service.name} and come back here.`)}>
      <Cell icon="link" label={`Connect ${login.name}`} opens disabled={doing.busy || !login.configured} busy={doing.busy} onclick={() => void connect()} />
    </Cells>
  {/if}
</Stack>
{#if on || (service.id === 'trakt' && login.configured)}
  <Stack>
    {#each service.groups as { id } (id)}{#if id !== 'trakt-collection'}<Lines of={id} settings={does} disabled={doing.busy} />{:else if on}<OnTrakt {login} {does} {servers} {accounts} />{/if}{/each}
  </Stack>
{/if}
