<!-- Someone who is in what you watch, or made it: who they are, what they are known for, and everything else by when it was. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Hero, Page, Rank, Section, Text } from 'coastal';
  import type { PersonDetails } from '#lib/media/details.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { Known } from '../card/known.svelte';
  import ListOf from '../library/ListOf.svelte';
  import { pagesOf } from '../library/pages.svelte';
  import { picturesOf } from '../pictures';
  import { useBar } from '../search/bar.svelte';
  import { Asked } from './asked.svelte';
  import Lost from './Lost.svelte';
  import { creditsOf, decadeOf, factsOf, inOf, linksOf, roleOf, said } from './makers';
  let { id, whole = false, onname }: { id: number; /** What of theirs is in the library on the grid, in place of the rows. */ whole?: boolean; /** Hears whose page it is, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const may = $derived(page.data.capabilities);
  const cards = new Known(() => ({ friends: !!may.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => cards.stop);
  const asked = $derived.by(() => { const path = `people/${id}`; return untrack(() => new Asked<Omit<PersonDetails, 'credits'>>(path)); });
  $effect(() => { const mine = asked; untrack(() => void mine.load()); return mine.stop; });
  const person = $derived(asked.answer), known = $derived(creditsOf(id, 'known')), played = $derived(creditsOf(id, 'played')), made = $derived(creditsOf(id, 'made'));
  const bar = useBar();
  $effect(() => { if (person) { const { name } = person; untrack(() => { onname?.(name); bar.person = name; }); } });
  // How many of them can be played stands at the top, so that is asked for even where no row shows it.
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const here = $derived.by(() => { const list = creditsOf(id, 'here'); return untrack(() => pagesOf(list, revision)); });
  $effect(() => { const mine = here; if (!untrack(() => mine.known)) void mine.first(); return mine.stop; });
  /** What they are known for, once its row has it: that is what stands behind their name. */
  let best = $state.raw<{ of: number; items: ShelfItem[] }>();
  const wall = $derived([...new Set((best?.of === id ? best.items : []).flatMap((item) => picturesOf(item, false).slice(0, 1)))]);
</script>

{#snippet more()}{#if person}{#each linksOf(person) as { label, href } (href)}<Cell icon="link" {label} {href} away />{/each}{/if}{/snippet}
{#snippet actions()}{#if person && linksOf(person).length}<Button material="clear" icon="more" label="More" menu={more} />{/if}{/snippet}
{#snippet hero()}
  {#if person}<Hero {actions} titles={[{ id: String(person.id), name: person.name, face: { name: person.name, art: person.portrait }, wall: wall.length ? wall : undefined, facts: factsOf(person), story: person.biography || undefined, note: here.known && here.total ? `${here.total} in your library` : undefined }]} />
  {:else}<Lost stage={asked.stage === 'ready' ? 'loading' : asked.stage} what="person" onretry={() => asked.load()} />{/if}
{/snippet}

{#if whole}<Page><ListOf list={creditsOf(id, 'here')} whole alone known={cards} as={inOf} none="Nothing of theirs is in your library" /></Page>
{:else}<Page {hero}>
  {#if person}
    <ListOf list={known} known={cards} steps as={roleOf} onfilled={(filled, items) => { if (filled && best?.of !== id) best = { of: id, items }; }} />
    <ListOf list={played} known={cards} quiet steps as={inOf}>
      {#snippet one(card, item, before)}{@const decade = decadeOf(item)}{#if decade && (!before || decadeOf(before) !== decade)}<Rank place={said(decade)} art={picturesOf(item, true)[0]}>{@render card()}</Rank>{:else}{@render card()}{/if}{/snippet}
    </ListOf>
    <ListOf list={made} known={cards} quiet steps as={inOf} />
    {#if person.biography}<Section title="About" list><Text as="p" role="read">{person.biography}</Text></Section>{/if}
  {/if}
</Page>{/if}
