<!-- What the party you are in can be set to: whether you are ready, and under Advanced your own part in it and, for its host, how it goes for everyone. -->
<script lang="ts">
  import { Cell, Cells, Picker, Slider, Switch } from 'coastal';
  import { isSyncHost, joinSynced, syncPreferences, setSyncPreferences, syncedCommand, syncedPlayer, updatePartySettings } from '#lib/playback/synced/client.svelte.js';
  import type { PartySettings, RoomState } from '#lib/playback/synced/model.js';
  import { asker } from '../ask.svelte';
  import Rules from '../planning/Rules.svelte';
  import type { Going } from './going.svelte';
  import { aheadSays, aheadShort } from './party';
  import Together from './PartySync.svelte';
  let { room, going }: { room: RoomState; going: Going } = $props();
  const { settings } = $derived(room), reads = $derived(room.mediaType === 'reading'), host = $derived(isSyncHost());
  const me = $derived(room.participants.find(({ userId }) => userId === syncedPlayer.userId));
  const guests = $derived(room.participants.filter(({ userId, joined }) => joined && userId !== room.hostId));
  const either = [{ value: 'host', label: 'Only the host' }, { value: 'everyone', label: 'Everyone' }];
  /** It moves along while it is held, and the film follows once it is let go. */
  let held = $state<number>();
  const ahead = $derived(held ?? syncPreferences.offsetSeconds);
  /** One after the other, so that two in quick succession don't undo each other. */
  let last: Promise<unknown> = Promise.resolve();
  const set = (changed: Partial<PartySettings>) => { last = last.then(() => updatePartySettings(changed)).catch(() => {}); };
  const end = () => { asker.now = { title: 'End this party?', message: 'It ends for everyone in it.', yes: 'End', danger: true, run: () => void going.end() }; };
</script>

{#snippet advanced()}
  <Together {room} />
  {#if !reads}
    <Cell icon="clock" label="Timing" value={aheadShort(ahead)} onreset={ahead ? () => setSyncPreferences({ offsetSeconds: 0 }) : undefined}><Slider min={-5} max={5} step={0.1} says={aheadSays} value={ahead} onchange={(to) => (held = to)} ondone={(to) => { held = undefined; setSyncPreferences({ offsetSeconds: Math.round(to * 10) / 10 }); }} /></Cell>
  {/if}
  <Cell icon={reads ? 'book' : 'play'} label={reads ? 'Keep reading if I leave' : 'Keep playing if I leave'}><Switch label={reads ? 'Keep reading if I leave' : 'Keep playing if I leave'} bind:on={() => syncPreferences.keepPlaying, (keepPlaying) => setSyncPreferences({ keepPlaying })} /></Cell>
  {#if host}
    <Cell heading label="For everyone" />
    <Picker icon={reads ? 'book' : 'pause'} label={reads ? 'Who turns pages' : 'Who can pause'} options={[...either, { value: 'selected', label: 'People I pick' }]} bind:value={() => settings.playback, (to) => set({ playback: to as PartySettings['playback'] })} />
    {#if settings.playback === 'selected'}
      <Picker icon="userCheck" label="Who I pick" empty={guests.length ? 'Nobody' : 'Nobody is here yet'} disabled={!guests.length} options={guests.map(({ userId, username, avatar }) => ({ value: userId, label: username, art: avatar ?? undefined }))} bind:value={() => settings.controllers, (to) => set({ controllers: to as string[] })} />
    {/if}
    {#if room.mediaType === 'audio'}<Picker icon="list" label="Who can queue" options={either} bind:value={() => settings.queue, (to) => set({ queue: to as PartySettings['queue'] })} />{/if}
    <Cell icon="friends" label="New people can join"><Switch label="New people can join" bind:on={() => settings.acceptInvites, (acceptInvites) => set({ acceptInvites })} /></Cell>
    <Picker icon="mail" label="Who can invite" disabled={!settings.acceptInvites} options={either} bind:value={() => settings.invitations, (to) => set({ invitations: to as PartySettings['invitations'] })} />
    <Rules {reads} rules={{ ready: settings.readyCheck, waits: room.bufferingPolicy === 'together', drops: settings.hostDisconnect }}
      onchange={({ ready, waits, drops }) => { if (waits !== undefined) void syncedCommand('policy', { policy: waits ? 'together' : 'catch-up' }); else set({ ...(ready === undefined ? {} : { readyCheck: ready }), ...(drops ? { hostDisconnect: drops } : {}) }); }} />
    <Cell icon="close" label="End party" danger onclick={end} />
  {/if}
{/snippet}

<Cells label="Party options">
  {#if syncedPlayer.unavailableMediaId}<Cell icon="retry" label="Try again" line={reads ? 'It didn’t open here' : 'It didn’t play here'} busy={syncedPlayer.busy} onclick={() => void joinSynced(room).catch(() => {})} />{/if}
  {#if !reads && settings.readyCheck}<Cell icon="checkCircle" label="I’m ready"><Switch label="I’m ready" bind:on={() => me?.ready ?? false, (ready) => void syncedCommand('ready', { ready })} /></Cell>{/if}
  <Cell icon="settings" label="Advanced" details={advanced} />
</Cells>
