<!-- Picking a picture, for yourself or for someone in your home. It counts at once, and the face on top shows it. -->
<script lang="ts">
  import { Card, Cell, Cells, Empty, Field, Profile, Section, Stack } from '../../../coastal';
  import type { Mine } from '../mine.svelte';
  import { find, packs, pictures } from '../pictures';
  import type { Running } from '../running.svelte';
  let { who, pack, mine, running, onopen }: {
    who: string;
    /** Only the pictures of this one. */
    pack?: string;
    mine: Mine; running: Running; onopen: (id: string) => void;
  } = $props();
  const someone = $derived(running.people.one(who)), about = $derived(mine.about[who] ?? {}), now = $derived(about.face ?? someone?.face);
  let words = $state('');
  const only = $derived(packs.find(({ id }) => id === pack)), found = $derived(find(words));
  const titles = $derived([...new Set(found.map(({ from }) => from))]);
  const wear = (face: string) => mine.write(who, { face });
  /** From another account: Jellyfin and Trakt each have one picture of you. */
  const others = [['jellyfin', 'Jellyfin', 3], ['trakt', 'Trakt', 14]] as const;
</script>

{#snippet menu()}{#each others as [id, name, at] (id)}<Cell art={pictures[at]!.art} label={name} onclick={() => wear(pictures[at]!.art)} />{/each}{/snippet}

<Stack>
  <Profile name={about.name ?? someone?.name ?? ''} art={now} line={pictures.find(({ art }) => art === now)?.from ?? (now ? 'Your own picture' : 'No picture yet')} />
  {#if !only}
    <Cells label="Your own">
      <Cell icon="upload" label="From this device"><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => files[0] && wear(URL.createObjectURL(files[0]))} /></Cell>
      <Cell icon="link" label="From your accounts" {menu} />
    </Cells>
    <Cells label="Look for one"><Cell icon="search" label="Find"><Field kind="search" placeholder="A name or a title" bind:value={words} /></Cell></Cells>
  {/if}
  {#if !only && !found.length}<Empty icon="search" title="Nobody by that name" />{/if}
</Stack>
{#if only}<Section title={`${pictures.length} pictures`} list="cards">{#each pictures as { id, art }, i (id)}<Card shape="circle" name={`${only.name} ${i + 1}`} {art} picked={art === now || undefined} onclick={() => wear(art)} />{/each}</Section>
{:else}
  {#each titles as title (title)}<Section {title}>{#each found.filter(({ from }) => from === title) as { id, name, art } (id)}<Card shape="circle" {name} {art} caption picked={art === now || undefined} onclick={() => wear(art)} />{/each}</Section>{/each}
  {#if !words}<Stack>
    <Cells title="Only by number" message="These have no names yet, so looking for them finds nothing.">{#each packs as { id, name, many } (id)}<Cell icon="layers" label={name} value={String(many)} opens onclick={() => onopen(id)} />{/each}</Cells>
  </Stack>{/if}
{/if}
