<!-- The links you shared that still work, or that someone still watches through, as lines in "Links you shared". Whoever has one can play it until then. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell } from 'coastal';
  import { nextSharePage } from '#lib/sharing/policy.js';
  import type { listActiveShares } from '#lib/sharing/links.server.js';
  import { api, change } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { told } from '../../notes/told';
  import { whenOf } from '../../share/shown';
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
  const starts = (at: string) => { const when = whenOf(at); return `${when.day} at ${when.at}`; };
  const says = ({ expiresAt, startsAt, viewers, ended }: Link) => [ended ? 'Has run out' : startsAt && new Date(startsAt) > new Date() ? starts(startsAt) : until(expiresAt), viewers && `${viewers} watching`].filter(Boolean).join(', ');
</script>

{#each links.data as one (one.id)}
  {#snippet menu()}{#if one.startsAt && !one.ended}<Cell icon="party" label="Open it" line="You have the controls" href={`${nextSharePage}?id=${one.id}`} />{/if}<Cell icon="copy" label="Copy the link" line={one.copyUnavailable} disabled={disabled || !one.canCopy} onclick={() => void copy(one)} /><Cell icon="trash" label="Stop sharing" danger onclick={() => void stop(one)} />{/snippet}
  <Cell icon="link" art={one.card.poster ?? undefined} label={one.title} line={says(one)} busy={stopping === one.id} {menu} />
{/each}
{#if links.error}<Cell icon="retry" label="Try again" line="Your links did not load" busy={links.busy} onclick={() => void load()} />{/if}
