<!-- One service of the server: what it takes to connect it, or how it is connected and what it may do. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Field, Stack } from 'coastal';
  import { page } from '$app/state';
  import { message } from '#lib/ui/client.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import Lines from '../Lines.svelte';
  import type { Asks, Service } from '../services';
  import { ServiceSets, type Connections } from './connections.svelte';
  import Subtitles from './Subtitles.svelte';
  import { blank, checks, warns, type Changes, type Draft, type Instance, type Written } from './instance';
  let { service, one, connections, still, onopen, onback }: {
    service: Service;
    /** The one that is connected. Without it, this connects one. */
    one?: Instance;
    connections: Connections;
    /** Only to look at. */
    still: boolean;
    /** To one that was just connected. */
    onopen: (id: string) => void;
    onback: () => void;
  } = $props();

  let draft: Draft = $state.raw(untrack(() => blank(service))), written: Written = $state({}), busy = $state(''), wrong = $state(''), said = $state(''), silent = $state('');
  const secrets = $derived(service.asks.filter(({ kind }) => kind !== 'url')), places = $derived(service.asks.filter(({ kind }) => kind === 'url'));
  const locked = $derived(!!one && (one.provider === 'jellyfin' ? !!one.managementKeyConfigured : one.configured));
  const sets = new ServiceSets(() => one ?? draft, () => connections.all, (changes) => { if (one) return connections.save(one.id, changes); draft = { ...draft, ...changes }; });
  const ready = $derived(service.id !== 'seerr' || !!draft.linkedMediaInstanceId);

  /** Does one thing at a time, and says it when that did not work. */
  async function does(what: string, run: () => unknown, failed?: (text: string) => void) {
    if (busy) return;
    busy = what; wrong = said = silent = '';
    try { await run(); } catch (cause) { if (failed) failed(message(cause)); else told.say({ icon: 'warning', tone: 'danger', title: `That didn’t work for ${one?.name ?? service.name}`, line: message(cause) }); } finally { busy = ''; }
  }
  const connect = () => does('connect', async () => onopen(await connections.connect(draft, { written: $state.snapshot(written) })), (text) => { wrong = text; });
  /** A name or an address, saved once it is written. */
  function keep(label: string, changes: Changes) { const id = one?.id; if (!id) return; const save = () => connections.save(id, changes); save().catch((cause) => told.failed(label, cause, save)); }
  const relock = () => does('keys', async () => { await connections.save(one!.id, { written: $state.snapshot(written) }); written = {}; }, (text) => { wrong = text; });
  const check = () => does('check', async () => { await connections.save(one!.id); said = 'Works'; }, (text) => { silent = text; });
  const forget = () => { asker.now = { title: 'Take the key away?', message: 'Coast can then no longer make accounts in Jellyfin or look for subtitles by itself.', yes: 'Take it away', danger: true, run: () => void does('keys', () => connections.save(one!.id, { forget: true })) }; };
  const pause = (one: Instance) => does('pause', async () => {
    if (!one.enabled) return connections.run(one, true);
    const impact = await connections.impact(one), more = warns(one.provider, impact), stop = () => connections.run(one, false, impact);
    if (one.provider !== 'jellyfin' && !more) return stop();
    asker.now = { title: `Pause ${one.name}?`, message: ['What came from it stays in Coast. Nothing new comes in or goes out until it goes on.', more].filter(Boolean).join(' '), yes: 'Pause', run: () => void does('pause', stop) };
  });
  const disconnect = (one: Instance) => does('leave', async () => {
    const impact = await connections.impact(one);
    asker.now = { title: `Disconnect ${one.name}?`, message: ['What came from it stays in Coast. Nothing new comes in or goes out, and everyone who connected their own account has to do that again.', warns(one.provider, impact)].filter(Boolean).join(' '), yes: 'Disconnect', danger: true, run: () => void does('leave', async () => { await connections.disconnect(one, impact); onback(); }) };
  });
  const says = (label: string) => (service.id === 'igdb' ? `Twitch ${label.toLowerCase().replace(' id', ' ID')}` : label);
</script>

{#snippet asks({ id, label, icon, kind, optional, hint }: Asks)}
  <Cell {icon} label={says(label)}><Field {kind} required={!optional} placeholder={locked ? 'Kept, type a new one' : hint ?? (optional && 'Optional')} autocomplete="off" bind:value={() => written[id] ?? '', (value) => { written[id] = value; }} /></Cell>
{/snippet}
<!-- Trakt and Discord only send people back to an address they were told. -->
{#snippet returns()}{#if service.id === 'trakt' || service.id === 'discord'}<Cell icon="link" label="Redirect address" line={`Fill this in at ${service.name}`}><Field readonly value={`${page.url.origin}/connections/${service.id}/callback`} /></Cell>{/if}{/snippet}

{#if one}
  <Stack>
    <Cells title="Connection" message="Another address is another connection.">
      <Cell icon={!one.configured ? 'warning' : one.enabled ? 'checkCircle' : 'pause'} tone={!one.configured ? 'warning' : one.enabled ? 'success' : undefined} label={!one.configured ? 'Needs its key' : one.enabled ? 'Connected' : 'Paused'} />
      <Cell icon="uppercase" label="Name"><Field length={100} value={one.name} ondone={(name) => { if (name.trim() && name !== one.name) keep('The name', { name }); }} /></Cell>
      {#each places as { id, label, icon, optional, hint } (id)}
        {#if id === 'address'}<Cell {icon} {label}><Field readonly value={one.baseUrl} /></Cell>
        {:else}<Cell {icon} {label}><Field kind="url" placeholder={hint ?? (optional && 'Optional')} autocomplete="off" value={one.lanUrl ?? ''} ondone={(lanUrl) => { if (lanUrl !== (one.lanUrl ?? '')) keep('The address at home', { lanUrl }); }} /></Cell>{/if}
      {/each}
      {#if checks(one.provider)}<Cell icon="refresh" label="Check it now" tone={said ? 'success' : silent ? 'danger' : undefined} line={silent || undefined} long value={said} busy={busy === 'check'} disabled={!!busy} onclick={check} />{/if}
      <Cell icon={one.enabled ? 'pause' : 'play'} label={one.enabled ? 'Pause' : 'Go on'} busy={busy === 'pause'} disabled={!!busy} onclick={() => pause(one)} />
      <Cell icon="close" label="Disconnect" danger busy={busy === 'leave'} disabled={!!busy} onclick={() => disconnect(one)} />
    </Cells>
    {#if one.provider === 'jellyfin'}<Subtitles id={one.id} {still} />{/if}
  </Stack>
  <Stack>
    {#each service.groups as { id } (id)}<Lines of={id} settings={sets} />{/each}
    <Stack onsend={relock}>
      <Cells title={secrets.length > 1 ? 'Keys' : 'Key'} disabled={busy === 'keys'} message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
        {#each secrets as ask (ask.id)}{@render asks(ask)}{/each}
        {@render returns()}
        {#if one.managementKeyConfigured}<Cell icon="trash" label="Take the key away" danger disabled={!!busy} onclick={forget} />{/if}
      </Cells>
      <Button tinted submit wide label={secrets.length > 1 ? 'Use these keys' : 'Use this key'} busy={busy === 'keys'} disabled={!secrets.every(({ id }) => written[id]?.trim())} />
    </Stack>
  </Stack>
{:else}
  <Stack onsend={connect}>
    <Cells title="Connect" disabled={busy === 'connect'} message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
      <Cell icon="uppercase" label="Name"><Field required length={100} bind:value={() => draft.name, (name) => { draft = { ...draft, name }; }} /></Cell>
      {#each service.asks as ask (ask.id)}{#if ask.kind === 'url'}
        <Cell icon={ask.icon} label={ask.label}><Field kind="url" required={!ask.optional} placeholder={ask.hint ?? (ask.optional && 'Optional')} autocomplete="off" bind:value={() => (ask.id === 'home' ? draft.lanUrl : draft.baseUrl) ?? '', (value) => { draft = { ...draft, [ask.id === 'home' ? 'lanUrl' : 'baseUrl']: value }; }} /></Cell>
      {:else}{@render asks(ask)}{/if}{/each}
      {@render returns()}
    </Cells>
    {#each service.groups as { id } (id)}<Lines of={id} settings={sets} disabled={busy === 'connect'} />{/each}
    <Button tinted submit wide label={`Connect ${service.name}`} busy={busy === 'connect'} disabled={!ready} />
  </Stack>
{/if}
