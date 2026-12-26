<!-- The reader of the new interface with two books to open. -->
<script lang="ts">
  import { Card, Frame, Page, Section } from '../../coastal';
  import Whole from '../../src/next/player/Whole.svelte';
  import type { Playback } from '../../src/next/player/playback.svelte';
  import type { Talk } from '../../src/next/player/talk.svelte';
  import Book from '../../src/next/reading/Book.svelte';
  import { Reading } from '../../src/next/reading/reading.svelte';
  import { openBook } from './standin.svelte';
  import { books } from './books';

  const reading = new Reading(() => 'middle');
  // Nothing plays and nobody talks, so the pill is only that of the book.
  const playback = { hands: undefined, engine: { volume: 1, player: { muted: false }, editions: [] }, whole: false, controls: false, writes: false } as unknown as Playback;
  const talk = { lines: [], party: false, felt: [] } as unknown as Talk;
  const asked = books.find(({ id }) => id === new URLSearchParams(location.search).get('book'));
  if (asked) openBook(asked);
</script>

{#snippet content()}
  <Page>
    <Section title="Read">{#each books as book (book.id)}<Card art={book.art} name={book.title} onclick={() => openBook(book)} />{/each}</Section>
  </Page>
{/snippet}
{#snippet stage()}<Book {reading} />{/snippet}
{#snippet pill()}<Whole {playback} {reading} {talk} part="pill" />{/snippet}

<Frame {content} stage={reading.there ? stage : undefined} player={pill} />
