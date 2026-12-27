<!-- Audiobooks before someone sleeps: how long they have, and what ends by then. -->
<script lang="ts">
  import { Button, Card, Deck, Hero, Page, Section, Segmented, Strip } from '../../coastal';
  import { books, heard, reading } from './data';
  import type { Does } from './ideas';
  let { does, covered = false }: { does: Does; covered?: boolean } = $props();
  const MOST = 60;
  let has = $state('30');
  const chapters = books.filter((one) => reading(one) || !one.page).flatMap((one, i) => [0, 1].map((at) => ({ id: `${one.id} ${at}`, name: one.name, art: one.art, chapter: `Chapter ${(one.page ? 4 : 1) + at}`, minutes: [14, 22, 9, 31, 18, 44, 12, 27, 38, 16][(i * 3 + at * 7) % 10]! })));
  const fits = (within: string) => chapters.filter(({ minutes }) => minutes <= Number(within) && minutes > Number(within) / 3).sort((one, other) => other.minutes - one.minutes).slice(0, 9);
</script>

{#snippet long()}<Segmented label="How long" options={[{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '45', label: '45 min' }]} bind:value={has} />{/snippet}
{#snippet actions()}<Button material="clear" icon="moon" label="Read to me" onclick={() => does.hear('book', true)} />{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[{ id: 'night', name: 'Lights off', sky: 'dark', story: `${heard.name} goes on where you fell asleep. It gets quieter, and stops at the end of the chapter.`, note: 'Back to 22:41, when you last pressed something' }]} />{/snippet}

<Page {hero}>
  <Section title="Done before you are asleep" end={long} foot steps shown={has}>{#snippet children(within)}{#each fits(within) as one (one.id)}<Strip as="bar" name={one.name} art={one.art} part={one.minutes / Number(within)} count={`${one.minutes} min`}>{#snippet children(picture)}<Card shape="wide" slim name={one.name} {picture} onclick={() => does.hear('book', true)} />{/snippet}</Strip>{/each}{/snippet}</Section>
  <Section title="Read by a voice you like" foot steps>{#each [['June Alder', 0], ['Tomas Vale', 5], ['Ines Calder', 9], ['Oskar Lind', 13]] as const as [name, from] (name)}<Deck {name} line={`${from % 4 + 3} books`} arts={books.slice(from, from + 3).map(({ art }) => art)} onclick={() => {}} />{/each}</Section>
  <Section title="You have heard these before" steps>{#each books.filter((one) => one.page >= one.pages) as one (one.id)}<Card name={one.name} art={one.art} caption line={`${Math.min(one.hours, MOST)} hours`} onclick={() => {}} />{/each}</Section>
</Page>
