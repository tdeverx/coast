<!-- One story, whatever it comes as: the page stays, and what is on top changes with how someone wants it. -->
<script lang="ts">
  import { Button, Card, Hero, Page, Section, Segmented, Spine, Text, type Featured } from '../../coastal';
  import { became, books, forms, song, thick } from './data';
  import type { Does } from './ideas';
  let { does, covered = false }: { does: Does; covered?: boolean } = $props();
  const { book, film, next } = forms, none = () => {};
  let how = $state('read');
  const wide = (one: typeof film) => one.large ?? one.wide;
  const top = $derived<Featured>({
    read: { id: 'read', name: book.name, cover: { art: book.art, thick: thick(book) }, tint: book.tint, facts: ['Book', book.by, String(book.year)], note: `Page ${book.page} of ${book.pages}` },
    watch: { id: 'watch', name: film.name, logo: film.logo ?? undefined, art: wide(film), tint: film.tint ?? undefined, facts: ['Movie', String(film.year)], note: 'You saw it in October' },
    listen: { id: 'listen', name: book.name, cover: { art: book.art, as: 'record' as const }, tint: book.tint, facts: ['Audiobook', `${book.hours} hours`], note: 'Goes on where you stopped reading' },
    next: { id: 'next', name: next.name, logo: next.logo ?? undefined, art: wide(next), tint: next.tint ?? undefined, facts: ['Movie', String(next.year)], note: 'After the first one' },
  }[how]!);
  const does_ = $derived({ read: ['book', 'Read on'], watch: ['play', 'Watch again'], listen: ['headphones', 'Listen on'], next: ['play', 'Watch'] }[how] as ['book' | 'play' | 'headphones', string]);
</script>

{#snippet actions()}<Button material="clear" icon={does_[0]} label={does_[1]} onclick={() => (how === 'listen' ? does.hear('book', true) : none())} /><Button bare material="none" icon="bookmark" label="Save" onclick={none} />{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[top]} />{/snippet}
{#snippet ways()}<Segmented label="How" options={[{ value: 'read', label: 'Read' }, { value: 'listen', label: 'Listen' }, { value: 'watch', label: 'Watch' }, { value: 'next', label: 'Watch the next' }]} bind:value={how} />{/snippet}

<Page {hero}>
  <Section title="The story so far" end={ways} foot steps>
    <Spine name={book.name} line={`Book, ${book.year}`} art={book.art} thick={thick(book)} open onclick={() => (how = 'read')} />
    <Card name={film.name} caption line={`Movie, ${film.year}`} art={film.tall} onclick={() => (how = 'watch')} />
    <Card name={next.name} caption line={`Movie, ${next.year}`} art={next.tall} onclick={() => (how = 'next')} />
    <Card shape="square" name={`Songs from ${film.name}`} caption line={`Soundtrack, ${film.year}`} art={song.art} onclick={() => does.go(10)} />
  </Section>
  <Section title="What the movie left out" list="whole"><Text role="read" long>You are on page {book.page} of the book, and have seen the movie. Everything after that page is hidden here until you have read it.</Text></Section>
  <Section title="Other books that became something" steps>{#each books.filter(({ id }) => became.includes(id)).slice(0, 8) as one (one.id)}<Card name={one.name} art={one.art} onclick={none} />{/each}</Section>
</Page>
