<!-- Books. `shelf` is all of them, `book` the page of one. -->
<script lang="ts">
  import { Button, Card, Cell, Deck, Hero, Page, Section, Segmented, Spine, Text } from '../../coastal';
  import { book, books, chapterAt, heard, high, inSeries, read, reading, series, thick, type Book } from './data';
  import { friends } from '../friends/who';
  import type { Does } from './ideas';
  let { as, does, covered = false }: { as: 'shelf' | 'book'; does: Does; covered?: boolean } = $props();
  const none = () => {};
  const now = books.filter(reading), next = books.filter((one) => !one.page);
  let out = $state<Record<string, string>>({}), order = $state('name');
  const sorted = (by: string) => [...books].sort((one, other) => (by === 'name' ? one.name.localeCompare(other.name) : by === 'long' ? one.pages - other.pages : other.year - one.year));
  const opened = (row: string, list: Book[]) => out[row] ?? list[0]?.id;
  const left = (one: Book) => `${one.pages - one.page} pages to go`;
  const places = (one: Book) => (read(one) ? 'Read' : reading(one) ? left(one) : `${one.pages} pages`);
</script>

{#snippet spines(row: string, list: Book[], line: (one: Book) => string)}{#each list as one (one.id)}<Spine name={one.name} line={line(one)} art={one.art} thick={thick(one)} high={high(one)} open={opened(row, list) === one.id} onpoint={(is) => { if (is) out[row] = one.id; }} onclick={() => (opened(row, list) === one.id ? does.go(2) : (out[row] = one.id))} />{/each}{/snippet}

{#if as === 'shelf'}
  {#snippet actions()}<Button material="clear" icon="book" label="Read on" onclick={() => does.go(2)} /><Button bare material="none" icon="headphones" label="Listen on" onclick={() => does.hear('book', true)} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={now.slice(0, 4).map((one) => ({ id: one.id, name: one.name, cover: { art: one.art, thick: thick(one) }, tint: one.tint, path: one.series ? `${one.series}, book ${one.part}` : one.by, facts: [one.by, `Page ${one.page} of ${one.pages}`], note: left(one) }))} />{/snippet}
  {#snippet sorts()}<Segmented label="Order" options={[{ value: 'name', label: 'By name' }, { value: 'new', label: 'Newest' }, { value: 'long', label: 'Shortest' }]} bind:value={order} />{/snippet}
  <Page {hero}>
    <Section title="Next on your shelf" foot steps>{@render spines('next', next, ({ by }) => by)}</Section>
    <Section title="Series" foot steps>{#each series as { name, books } (name)}<Deck {name} line={`${books.filter(read).length} of ${books.length} read`} arts={books.map(({ art }) => art)} onclick={() => does.go(2)} />{/each}</Section>
    <Section title="You can listen to these" steps>{#each [...books].sort((one, other) => one.hours - other.hours).slice(0, 10) as one (one.id)}<Card name={one.name} caption line={`${one.hours} hours`} art={one.art} badges={[{ id: 'listen', label: 'Audiobook', icon: 'headphones', bare: true }]} corners={{ 'top-right': ['listen'] }} onclick={() => does.go(3)} />{/each}</Section>
    <Section title="All your books" end={sorts} foot steps shown={order}>{#snippet children(by)}{@render spines(`all ${by}`, sorted(by), places)}{/snippet}</Section>
  </Page>
{:else}
  {#snippet more()}<Cell icon="check" label="Mark as read" onclick={none} /><Cell icon="download" label="Download" onclick={none} /><Cell icon="image" label="Change the cover" onclick={none} />{/snippet}
  {#snippet actions()}
    <Button material="clear" icon="book" label="Read on" onclick={none} />
    <Button material="clear" icon="headphones" label="Listen on" onclick={() => does.hear('book', true)} />
    <Button bare material="none" icon="bookmark" label="Save" onclick={none} />
    <Button bare material="none" icon="more" label="More" menu={more} />
  {/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={[{ id: book.id, name: book.name, cover: { art: book.art, thick: thick(book) }, tint: book.tint, path: `${book.series}, book ${book.part}`, facts: [book.by, String(book.year), `${book.pages} pages`, `${book.hours} hours to hear`], note: `${chapterAt(book.page).title}, 7 hours to go` }]} />{/snippet}
  {#snippet says()}<Text role="title">In order</Text>{/snippet}
  <Page {hero}>
    <Section title="In order" {says} foot size="large" steps>{@render spines('series', [...inSeries.filter(({ id }) => id === book.id), ...inSeries.filter(({ id }) => id !== book.id)].sort((one, other) => one.part - other.part), places)}</Section>
    <Section title="Pages you marked" list>{#each [['Page 31', 'Chapter 2'], ['Page 94', 'Chapter 5'], ['Page 160', 'Chapter 8']] as [page, where] (page)}<Cell icon="bookmark" label={page!} line={where} onclick={none} />{/each}</Section>
    <Section title="Friends who read it" steps>{#each friends.slice(0, 5) as { name, art }, i (name)}<Card shape="circle" caption {name} {art} line={['On page 212', 'Finished it', 'Finished it', 'On page 40', 'Wants to read it'][i]} onclick={none} />{/each}</Section>
    <Section title="When this one is done" steps>{#each books.filter((one) => one.series !== book.series && !read(one)).slice(0, 8) as one (one.id)}<Card name={one.name} art={one.art} caption line={one.by} onclick={none} />{/each}</Section>
  </Page>
{/if}
