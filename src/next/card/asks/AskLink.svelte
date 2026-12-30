<!-- A link that plays or opens it for anyone, without signing in, for as long as you say. For a browser, or for a screen in VRChat. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Dialog, Field, Picker, Switch } from 'coastal';
  import Again from '../../Again.svelte';
  import { publicSharePath } from '#lib/sharing/policy.js';
  import type { ShareTarget, VrchatVideoCodec } from '#lib/sharing/vrchat-profile.js';
  import { api, change, refreshAfterChange } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import type { Made } from '../badges';
  import { linkBody, paged, targetOf } from './words';
  let { id, name, kind, target = 'website', onsaid, onclose }: { id: string; name: string; kind: Made; target?: ShareTarget; onsaid?: (said: string) => void; onclose: () => void } = $props();
  const reads = $derived(paged(kind)), does = $derived(reads ? 'read' : 'play'), to = $derived(targetOf(kind, target)), vrchat = $derived(to === 'vrchat');
  const parties = $derived(!vrchat && (kind === 'film' || kind === 'episode') && !!page.data.experimentalParties);
  type Link = { id: string; token: string; target: ShareTarget };
  const sources = createResource<{ id: string; name: string }[]>([]), doing = createOperation();
  let open = $state(true), source = $state(''), hours = $state('6'), codec = $state<VrchatVideoCodec>('h264'), after = $state(false), track = $state(false), signed = $state(true), party = $state(false), at = $state('21:00'), made = $state.raw<Link>();
  const load = async () => { source = (await sources.load((signal) => api(`sharing/sources?workId=${id}`, undefined, 'GET', { signal })))?.[0]?.id ?? ''; };
  onMount(() => { untrack(() => void load()); return sources.dispose; });
  const link = $derived(made && `${location.origin}${publicSharePath(made.token, made.target)}`);
  const none = $derived(sources.ready && !sources.data.length);
  const wrong = $derived(doing.error || sources.error || (none ? 'Nothing you can reach has this to share right now.' : undefined));
  const create = () => doing.run(async () => {
    made = await api<Link>('sharing', linkBody(id, kind, to, { source, hours, codec, after: after && !party, track, signed, together: party ? at : undefined }));
    // The link is there, whatever becomes of the page round it.
    void refreshAfterChange('sharing').catch(() => onsaid?.('Link created. Reload the page to refresh your active links.'));
  });
  const revoke = async () => { if (made && await doing.run(() => change(`sharing/${made!.id}`, undefined, 'DELETE'))) open = false; };
</script>

<Dialog bind:open busy={doing.busy} title={vrchat ? `Share ${name} to VRChat` : `Share ${name}`} {onclose} onsend={() => { if (!made && source) void create(); }}
  message={made ? `Anyone with this link can ${does} it until it expires or you take it back.` : reads ? 'Anyone with the link can read it, without signing in. Their place stays apart from yours.' : party ? 'Everyone with the link watches at the same time, without signing in.' : 'Anyone with the link can play it, without signing in. Each of them has their own controls.'}>
  <Cells material="fill" disabled={doing.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
    {#if link}<Cell icon="link" label="Link"><Field readonly value={link} /></Cell>
    {:else}
      <Picker icon="server" label="From" bind:value={source} busy={sources.busy} disabled={!sources.data.length} empty={sources.busy ? 'Looking' : 'Nowhere'} options={sources.data.map(({ id, name }) => ({ value: id, label: name }))} />
      {#if sources.error}<Again onretry={() => void load()} />{/if}
      {#if parties}<Cell icon="party" label="Watch together" line="You have the controls"><Switch bind:on={party} /></Cell>{/if}
      {#if party}<Cell icon="calendar" label="Starts at"><Field kind="time" bind:value={at} required /></Cell>
      {:else}<Cell icon="clock" label="Expires in"><Field kind="number" bind:value={hours} min={1} max={24} required note="hours" /></Cell>{/if}
      {#if !vrchat}<Cell icon="user" label="Show my name" line="And your picture"><Switch bind:on={signed} /></Cell>{/if}
      {#if vrchat && page.data.allowVrchatHevc}<Picker icon="film" label="Video" bind:value={codec} options={[{ value: 'h264', label: 'H.264', line: 'Works in every world' }, { value: 'hevc', label: 'H.265', line: 'Experimental' }]} />{/if}
      {#if !reads}
        {#if !party}<Cell icon="closeCircle" label="Close after playback" line="Once everyone has left, or nobody came" long><Switch bind:on={after} /></Cell>{/if}
        {#if kind !== 'track'}<Cell icon="history" label="Count as watched by you" line={vrchat ? 'Estimated from what was sent' : undefined} long><Switch bind:on={track} /></Cell>{/if}
      {/if}
    {/if}
  </Cells>
  {#snippet actions()}{#if made}<Button danger label="Take it back" busy={doing.busy} onclick={() => void revoke()} /><Button tinted label="Done" disabled={doing.busy} onclick={() => (open = false)} />{:else}<Button label="Cancel" disabled={doing.busy} onclick={() => (open = false)} /><Button tinted submit label="Create" disabled={!source} busy={doing.busy} whenBusy={{ label: 'Creating' }} />{/if}{/snippet}
</Dialog>
