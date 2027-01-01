<!-- Picking a picture, for yourself or for someone in your home. It counts at once, and the face on top shows it. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Field, Section, Stack } from 'coastal';
  import { untrack } from 'svelte';
  import { api, message } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { pictureOf } from './picture';
  import { find, packs, setsOf, wornOne, type Picture } from './pictures';
  let { name, face, pack, own = true, linked = false, page = false, wear, onopen }: {
    name: string;
    face?: string;
    /** Only the pictures of this one. */
    pack?: string;
    /** One from their own device too. Not for a guest, whom nobody knows. */
    own?: boolean;
    /** The one they have on Jellyfin or Trakt too. Only for whoever is signed in: the accounts are theirs. */
    linked?: boolean;
    /** On a page of its own, not in the sidebar. */
    page?: boolean;
    /** Puts it on. Throws when Coast would not have it. */
    wear: (face: string) => Promise<unknown>;
    onopen: (id: string) => void;
  } = $props();
  /** Before someone looks for anything, only the titles with a row's worth of them. */
  const several = 5;
  let words = $state(''), busy = $state(false), wrong = $state<string>(), going = $state<string>();
  const only = $derived(packs.find(({ id }) => id === pack)), found = $derived(find(words)), sets = $derived(setsOf(found, words ? 1 : several)), now = $derived(going ?? face);
  const known = $derived(wornOne(now));
  /** The accounts that may have one, as the classic interface asks for them. Without an answer there are none. */
  const accounts = createResource<{ id: string; provider: string; name: string }[]>([]), services = { jellyfin: { name: 'Jellyfin', icon: 'server' }, trakt: { name: 'Trakt', icon: 'history' } } as const;
  $effect(() => { if (linked && own) untrack(() => void accounts.load((signal) => api('profile/avatars', undefined, 'GET', { signal }))); });
  $effect(() => accounts.dispose);
  const theirs = $derived(accounts.data.flatMap(({ id, provider, name }) => { const service = services[provider as keyof typeof services]; return service ? [{ id, ...service, line: name === service.name ? undefined : name }] : []; }));
  /** Coast fetches it, so the browser never talks to the service. */
  async function fetched(id: string) {
    const answer = await fetch(`/api/v1/profile/avatars/${id}`);
    if (!answer.ok) throw new Error(answer.status === 404 ? 'That account has no picture.' : 'That picture didn’t come. Try again.');
    return pictureOf(await answer.blob());
  }
  async function puts(what: () => string | Promise<string>) {
    if (busy) return;
    busy = true; wrong = undefined;
    try { const next = await what(); going = next; await wear(next); } catch (cause) { wrong = message(cause); } finally { busy = false; going = undefined; }
  }
</script>

{#snippet row(all: Picture[], captions: boolean)}{#each all as { id, name, art } (id)}<Card shape="circle" {name} {art} caption={captions} picked={art === now || undefined} onclick={() => void puts(() => art)} />{/each}{/snippet}

{#snippet everything()}<Cells title="Everything">{#each packs as { id, name, many } (id)}<Cell icon="layers" label={name} value={String(many)} opens onclick={() => onopen(id)} />{/each}</Cells>{/snippet}

{#snippet top()}
  <!-- As big as on the page that leads here, so it is the same picture everywhere someone picks one. -->
  <Card size="alone" shape="circle" caption {name} art={now} line={known ? known.from : now ? 'Your own picture' : 'No picture yet'} />
  {#if !only}
    {#if own}<Cells label="Your own" disabled={busy} state={wrong ? 'wrong' : undefined} message={wrong}>
      <Cell icon="upload" label="From this device" {busy}><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => { const file = files[0]; if (file) void puts(() => pictureOf(file)); }} /></Cell>
      {#each theirs as { id, name, icon, line } (id)}<Cell {icon} label={`From ${name}`} {line} onclick={() => void puts(() => fetched(id))} />{/each}
    </Cells>{/if}
    <Cells label="Look for one" state={!own && wrong ? 'wrong' : undefined} message={own ? undefined : wrong}><Cell icon="search" label="Find"><Field kind="search" placeholder="A name or a title" bind:value={words} /></Cell></Cells>
    {#if words && !found.length}<Empty icon="search" title="Nobody by that name" />{/if}
  {/if}
{/snippet}

{#if page}<Section title={name} list><Stack>{@render top()}</Stack>{#if !only && !words}<Stack>{@render everything()}</Stack>{/if}</Section>{:else}<Stack>{@render top()}{#if !only && !words}{@render everything()}{/if}</Stack>{/if}
{#if only}<Section title={`${only.many} pictures`} list="cards">{@render row(only.pictures, false)}</Section>
{:else}
  {#each sets as { title, all } (title)}<Section {title}>{@render row(all, true)}</Section>{/each}
{/if}
