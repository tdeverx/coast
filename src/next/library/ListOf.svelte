<!-- One list of titles: all of it below each other, or a row. While it is empty it says why, or stands aside. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, Empty, Section, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { shownOf, type Shown } from '../titles';
  import type { List } from './lists';
  import { pagesOf } from './pages.svelte';
  let { list, whole = false, quiet = false, known, end, as = shownOf, says, steps = false, caption = false, none, one, onfilled }: {
    list: List;
    /** All of it in view, instead of a row. */
    whole?: boolean;
    /** Not there until it has something, since most of the time it has not. */
    quiet?: boolean;
    known?: Known;
    /** What chooses how it is sorted. */
    end?: Snippet;
    as?: (item: ShelfItem) => Shown;
    /** Its title drawn in another way, and arrows beside it, as with `Section`. */
    says?: Snippet;
    steps?: boolean;
    /** The line under each is always there, for a list that says something with it. */
    caption?: boolean;
    /** What it says when there is nothing in it. Without it the list is not there then. */
    none?: string;
    /** Draws one in another way, like with what stands before it. It hears the card, which it is and the one before. */
    one?: Snippet<[card: Snippet, item: ShelfItem, before: ShelfItem | undefined]>;
    /** Hears whether there is anything in it, once that is known, and what. */
    onfilled?: (filled: boolean, items: ShelfItem[]) => void;
  } = $props();
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const pages = $derived.by(() => { const which = list; return untrack(() => pagesOf(which, revision)); });
  $effect(() => { const mine = pages; if (!untrack(() => mine.known)) void mine.first(); return () => mine.stop(); });
  let seen = untrack(() => revision);
  $effect(() => { const now = revision; untrack(() => { if (now !== seen && pages.known && pages.short) void pages.first(); seen = now; }); });
  $effect(() => { if (pages.known) { const { items } = pages; untrack(() => onfilled?.(items.length > 0, items)); } });
  $effect(() => known?.show(pages.items.map(({ id }) => id)));
  /** An album is square, and so is what waits for one. */
  const shape = $derived(/^(?:later )?music/.test(list.id) ? 'square' as const : 'poster' as const);
</script>

{#snippet waiting()}<Waiting {shape} caption={caption || shape === 'square'} />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast or the server behind it did not answer."><Button material="clear" icon="retry" label="Try again" busy={pages.busy} onclick={pages.again} /></Empty>{/snippet}

{#snippet nothing()}<Empty sky="clear" title={none!} />{/snippet}

{#if pages.items.length || (!quiet && (pages.failed || !pages.known || none))}
  <Section title={list.name} list={whole ? 'cards' : false} {end} {says} {steps} shown={list.id} instead={pages.items.length ? undefined : pages.failed ? away : pages.known ? nothing : waiting} onend={pages.left ? pages.more : undefined}>
    {#each pages.items as item, i (item.id)}{#snippet card()}<Title title={as(item)} {caption} {known} />{/snippet}{#if one}{@render one(card, item, pages.items[i - 1])}{:else}{@render card()}{/if}{/each}
  </Section>
{/if}
