<!-- The links you shared that still work, as lines in "Links you shared". Whoever has one can play it until then. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell } from 'coastal';
  import type { listActiveShares } from '#lib/sharing/links.server.js';
  import { api, change } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { told } from '../../notes/told';
  import { copied } from './copied';
  import { until } from './words';
  let { disabled }: {
    /** They cannot be given to anyone now. Stopping one always works. */
    disabled: boolean;
  } = $props();
  type Link = Awaited<ReturnType<typeof listActiveShares>>[number];
  const links = createResource<Link[]>([]);
  const load = () => links.load((signal) => api<Link[]>('sharing?active=true', undefined, 'GET', { signal }));
  onMount(() => { void load(); return links.dispose; });
  let stopping = $state('');
  const copy = async ({ id, title }: Link) => {
    try { await copied(api<{ path: string }>(`sharing/${id}/copy`, undefined, 'GET').then(({ path }) => `${location.origin}${path}`)); told.did('copied', { title }); }
    catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: 'The link was not copied', line: cause instanceof Error ? cause.message : undefined }); }
  };
  const stop = async ({ id, title }: Link) => {
    const send = async () => { await change(`sharing/${id}`, undefined, 'DELETE'); links.replace(links.data.filter((one) => one.id !== id)); };
    stopping = id;
    try { await send(); } catch (cause) { told.failed(`Your change to ${title}`, cause, send); } finally { stopping = ''; }
  };
  const says = ({ expiresAt, viewers }: Link) => [until(expiresAt), viewers && `${viewers} watching`].filter(Boolean).join(', ');
</script>

{#each links.data as one (one.id)}
  {#snippet menu()}<Cell icon="copy" label="Copy the link" line={one.copyUnavailable} disabled={disabled || !one.canCopy} onclick={() => void copy(one)} /><Cell icon="trash" label="Stop sharing" danger onclick={() => void stop(one)} />{/snippet}
  <Cell icon="link" art={one.card.poster ?? undefined} label={one.title} line={says(one)} busy={stopping === one.id} {menu} />
{/each}
{#if links.error}<Cell icon="refresh" label="Try again" line="Your links did not load" busy={links.busy} onclick={() => void load()} />{/if}
