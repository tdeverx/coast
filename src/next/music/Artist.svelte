<!-- Who made it: what you play most of theirs, every record they made, and who is like them. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Card, Hero, Page, Rank, Section } from 'coastal';
  import type { ArtistAnswer } from '#lib/music/pages.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import WorkMarks from '../card/menu/WorkMarks.svelte';
  import Title from '../card/Title.svelte';
  import { picturesOf } from '../pictures';
  import { plays } from '../plays.svelte';
  import { shownOf } from '../titles';
  import { many } from '../when';
  import { artistHero, lined, sizeOf } from './words';
  let { artist, known }: { artist: ArtistAnswer; known: Known } = $props();
  const can = $derived(canOf(page.data)), thing = $derived(shownOf(artist.item).thing);
  $effect(() => known.show(artist.records.map(({ item }) => item.id)));
</script>

{#snippet actions()}
  {#if can.play && artist.here}
    <Button material="clear" icon="play" label="Play" onclick={() => void plays.music({ kind: 'artist', workId: artist.id })} />
    <Button bare material="none" icon="shuffle" label="Shuffle" onclick={() => void plays.music({ kind: 'artist', workId: artist.id }, true)} />
  {/if}
  {#if thing}{#key thing.id}<WorkMarks {thing} keeps={false} />{/key}{/if}
{/snippet}
{#snippet hero()}<Hero titles={[artistHero(artist)]} {actions} />{/snippet}

<Page {hero}>
  {#if artist.songs.length}
    <Section title="What you play most" high={4} steps>
      {#each artist.songs as song, i (song.id)}{@const on = plays.heard(song.id)}<Rank as="line" place={i + 1}><Card place="side" shape="square" caption icon="music" name={song.name} line={on === 'now' ? 'Playing' : on ? 'On hold' : many(song.plays, 'play')} art={song.album && picturesOf(song.album, false)} onclick={can.play && song.here ? () => void plays.songs(artist.songs, i) : undefined} /></Rank>{/each}
    </Section>
  {/if}
  {#if artist.records.length}
    <Section title="Every record, newest first" steps>
      {#each artist.records as { item, year, songs }, i (item.id)}
        {#snippet card()}<Title title={lined(item, sizeOf(songs))} {known} />{/snippet}
        {#if year && artist.records[i - 1]?.year !== year}<Rank place={`’${String(year).slice(2)}`} art={picturesOf(item, false)[0]}>{@render card()}</Rank>{:else}{@render card()}{/if}
      {/each}
    </Section>
  {/if}
  {#if artist.alike.length}<Section title="If you like them" steps>{#each artist.alike as item (item.id)}{@const one = shownOf(item)}<Card shape="circle" caption icon="user" name={one.name} art={one.talls} href={one.href} />{/each}</Section>{/if}
</Page>
