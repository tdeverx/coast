<!-- Every friend who has something to do with a title: who saw it first, then who is on it, each with the way to their profile. Until Coast has told, it is who the card has a face of. -->
<script lang="ts">
  import { Cell, type Face } from 'coastal';
  import { profilePath } from '#lib/profile/url.js';
  import type { WorkFriend } from '#lib/social/friends-of-work.js';
  import { api } from '#lib/ui/client.js';
  import type { Made } from '../badges';
  import Opens from './Opens.svelte';
  import { didOf } from './seen';
  let { id, kind, faces = [] }: { id: string; kind?: Made; faces?: Face[] } = $props();
  let all = $state.raw<WorkFriend[]>(), asked: AbortController | undefined;
  async function look() {
    const { signal } = (asked = new AbortController());
    try { const found = await api<WorkFriend[]>(`social/works/${id}`, undefined, 'GET', { signal }); if (!signal.aborted) all = found; }
    catch { /* The ones it has a face of stay. */ }
  }
</script>

<Opens onopen={() => void look()} onclose={() => asked?.abort()} />
{#if all}
  {#each all as one (one.id)}<Cell icon="user" art={one.avatar ?? undefined} label={one.username} line={didOf(one, kind)} href={profilePath(one.username)} />{/each}
{:else}
  {#each faces as { name, art } (name)}<Cell icon="user" {art} label={name} href={profilePath(name)} />{/each}
{/if}
