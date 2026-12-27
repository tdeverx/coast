<!-- Picking a picture, for yourself or for someone in your home. It counts at once, and the face on top shows it. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Field, Profile, Section, Stack } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import { pictureOf } from './picture';
  import { find, packs, pictures, setsOf } from './pictures';
  let { name, face, pack, wear, onopen }: {
    name: string;
    face?: string;
    /** Only the pictures of this one. */
    pack?: string;
    /** Puts it on. Throws when Coast would not have it. */
    wear: (face: string | null) => Promise<unknown>;
    onopen: (id: string) => void;
  } = $props();
  let words = $state(''), busy = $state(false), wrong = $state<string>(), going = $state<string>();
  const only = $derived(packs.find(({ id }) => id === pack)), found = $derived(find(words)), now = $derived(going ?? face);
  const known = $derived(pictures.find(({ art }) => art === now));
  async function puts(what: () => string | null | Promise<string | null>) {
    if (busy) return;
    busy = true; wrong = undefined;
    try { const next = await what(); going = next ?? undefined; await wear(next); } catch (cause) { wrong = message(cause); } finally { busy = false; going = undefined; }
  }
</script>

{#snippet row(all: typeof pictures, captions: boolean)}{#each all as { id, name, art } (id)}<Card shape="circle" {name} {art} caption={captions} picked={art === now || undefined} onclick={() => void puts(() => art)} />{/each}{/snippet}

<Stack>
  <Profile {name} art={now} line={known ? known.from : now ? 'Your own picture' : 'No picture yet'} />
  {#if !only}
    <Cells label="Your own" disabled={busy} state={wrong ? 'wrong' : undefined} message={wrong}>
      <Cell icon="upload" label="From this device" {busy}><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => { const file = files[0]; if (file) void puts(() => pictureOf(file)); }} /></Cell>
      {#if face}<Cell icon="trash" label="Take it off" onclick={() => void puts(() => null)} />{/if}
    </Cells>
    <Cells label="Look for one"><Cell icon="search" label="Find"><Field kind="search" placeholder="A name or a title" bind:value={words} /></Cell></Cells>
    {#if words && !found.length}<Empty icon="search" title="Nobody by that name" />{/if}
  {/if}
</Stack>
{#if only}<Section title={`${only.many} pictures`} list="cards">{@render row(only.pictures, only.named)}</Section>
{:else}
  {#each setsOf(found) as { title, all } (title)}<Section {title}>{@render row(all, true)}</Section>{/each}
  {#if !words}<Stack>
    <Cells title={packs.some(({ named }) => named) ? 'Everything' : 'Pictures'}>{#each packs as { id, name, many } (id)}<Cell icon="layers" label={name} value={String(many)} opens onclick={() => onopen(id)} />{/each}</Cells>
  </Stack>{/if}
{/if}
