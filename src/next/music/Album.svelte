<!-- An album: its cover, every song with its number, and what goes well with it. A press on a song plays the album from there on. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Deck, Hero, Page, Section, clock } from 'coastal';
  import { discsOf, numbered, type AlbumAnswer } from '#lib/music/pages.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import WorkMarks from '../card/menu/WorkMarks.svelte';
  import Title from '../card/Title.svelte';
  import { plays } from '../plays.svelte';
  import { shownOf } from '../titles';
  import { albumHero, lined } from './words';
  let { album, known }: { album: AlbumAnswer; known: Known } = $props();
  const can = $derived(canOf(page.data)), discs = $derived(discsOf(album.songs)), all = $derived(discs.flatMap(({ songs }) => songs)), some = $derived(can.play && all.some(({ here }) => here));
  const thing = $derived(shownOf(album.item).thing), maker = $derived(album.by.find(({ id }) => id));
  $effect(() => known.show(album.more.map(({ id }) => id)));
</script>

{#snippet actions()}
  {#if some}
    <Button material="clear" icon="play" label="Play" onclick={() => void plays.songs(all, Math.max(0, all.findIndex(({ here }) => here)))} />
    <Button bare material="none" icon="shuffle" label="Shuffle" onclick={() => void plays.music({ kind: 'album', workId: album.id }, true)} />
  {/if}
  {#if thing}{#key thing.id}<WorkMarks {thing} keeps={false} />{/key}{/if}
{/snippet}
{#snippet hero()}<Hero titles={[albumHero(album)]} {actions} />{/snippet}

<Page {hero}>
  {#if all.length}
    <Section title="Songs" list>
      {#each discs as { disc, songs } (disc)}
        {@const numbers = numbered(songs)}
        <Cells title={discs.length > 1 ? `Disc ${disc}` : undefined} label={discs.length > 1 ? undefined : 'Songs'}>
          {#each songs as song, i (song.entry)}<Cell number={numbers[i]} label={song.name} line={song.by} value={song.seconds ? clock(song.seconds) : undefined} plays={plays.heard(song.id)} disabled={!can.play || !song.here} onclick={() => void plays.songs(all, all.indexOf(song))} />{/each}
        </Cells>
      {/each}
    </Section>
  {/if}
  {#if album.more.length}<Section title={`More from ${maker?.name ?? 'them'}`} href={maker && `/music/work/${maker.id}`} steps>{#each album.more as item (item.id)}<Title title={lined(item, item.year ? String(item.year) : undefined)} {known} />{/each}</Section>{/if}
  {#if album.after.length}<Section title="Goes well after it" foot steps>{#each album.after as item (item.id)}{@const one = shownOf(item)}<Deck as="record" name={one.name} line={one.line} arts={one.talls.slice(0, 1)} onclick={() => void goto(one.href)} />{/each}</Section>{/if}
</Page>
