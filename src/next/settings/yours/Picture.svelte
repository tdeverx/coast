<!-- Picking a picture, for yourself or for someone in your home. It counts at once, and the face on top shows it. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Field, Profile, Section, Stack } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import { pictureOf } from './picture';
  import { find, packs, pictures, setsOf } from './pictures';
  let { name, face, pack, own = true, page = false, wear, onopen }: {
    name: string;
    face?: string;
    /** Only the pictures of this one. */
    pack?: string;
    /** One from their own device too. Not for a guest, whom nobody knows. */
    own?: boolean;
    /** On a page of its own, not in the sidebar. */
    page?: boolean;
    /** Puts it on. Throws when Coast would not have it. */
    wear: (face: string | null) => Promise<unknown>;
    onopen: (id: string) => void;
  } = $props();
  /** Before someone looks for anything, only the titles with a row's worth of them. */
  const several = 5;
  let words = $state(''), busy = $state(false), wrong = $state<string>(), going = $state<string>();
  const only = $derived(packs.find(({ id }) => id === pack)), found = $derived(find(words)), sets = $derived(setsOf(found, words ? 1 : several)), now = $derived(going ?? face);
  const known = $derived(pictures.find(({ art }) => art === now));
  async function puts(what: () => string | null | Promise<string | null>) {
    if (busy) return;
    busy = true; wrong = undefined;
    try { const next = await what(); going = next ?? undefined; await wear(next); } catch (cause) { wrong = message(cause); } finally { busy = false; going = undefined; }
  }
</script>

{#snippet row(all: typeof pictures, captions: boolean)}{#each all as { id, name, art } (id)}<Card shape="circle" {name} {art} caption={captions} picked={art === now || undefined} onclick={() => void puts(() => art)} />{/each}{/snippet}

{#snippet everything()}<Cells title="Everything">{#each packs as { id, name, many } (id)}<Cell icon="layers" label={name} value={String(many)} opens onclick={() => onopen(id)} />{/each}</Cells>{/snippet}

{#snippet top()}
  <Profile {name} art={now} line={known ? known.from : now ? 'Your own picture' : 'No picture yet'} />
  {#if !only}
    {#if own}<Cells label="Your own" disabled={busy} state={wrong ? 'wrong' : undefined} message={wrong}>
      <Cell icon="upload" label="From this device" {busy}><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => { const file = files[0]; if (file) void puts(() => pictureOf(file)); }} /></Cell>
      {#if face}<Cell icon="trash" label="Take it off" onclick={() => void puts(() => null)} />{/if}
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
