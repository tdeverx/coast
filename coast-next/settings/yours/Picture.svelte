<!-- Picking a picture, for yourself or for someone in your home. It counts at once, and the face on top shows it. -->
<script lang="ts">
  import { Cell, Cells, Field, Profile, Stack, Tiles, type TileContent } from '../../../coastal';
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
  const only = $derived(packs.find(({ id }) => id === pack)), found = $derived(only ? pictures : find(words));
  type Shown = TileContent & { art: string };
  const tiles = $derived(found.map(({ id, name, from, art }, i): Shown => ({ id: `picture-${id}`, label: only ? String(i + 1) : name, says: only ? `${only.name} ${i + 1}` : `${name}, ${from}`, icon: 'user', fit: 'tile', art, person: { name }, here: art === now, above: !only && found[i - 1]?.from !== from ? from : undefined })));
  const wear = (face: string) => mine.write(who, { face });
  /** From another account: Jellyfin and Trakt each have one picture of you. */
  const others = [['jellyfin', 'Jellyfin', 3], ['trakt', 'Trakt', 14]] as const;
</script>

{#snippet menu()}{#each others as [id, name, at] (id)}<Cell art={pictures[at]!.art} label={name} onclick={() => wear(pictures[at]!.art)} />{/each}{/snippet}

<Stack>
  <Profile name={about.name ?? someone?.name ?? ''} art={now} line={pictures.find(({ art }) => art === now)?.from ?? 'Your own picture'} />
  {#if !only}
    <Cells label="Your own">
      <Cell icon="upload" label="From this device"><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => files[0] && wear(URL.createObjectURL(files[0]))} /></Cell>
      <Cell icon="link" label="From your accounts" {menu} />
    </Cells>
    <Cells label="Look for one"><Cell icon="search" label="Find"><Field kind="search" placeholder="A name or a title" bind:value={words} /></Cell></Cells>
  {/if}
  <Tiles label="Pictures" {tiles} empty="Nobody by that name" onpick={({ art }) => wear(art)} />
  {#if !only && !words}
    <Cells title="Only by number" message="These have no names yet, so looking for them finds nothing.">{#each packs as { id, name, many } (id)}<Cell icon="layers" label={name} value={String(many)} opens onclick={() => onopen(id)} />{/each}</Cells>
  {/if}
</Stack>
