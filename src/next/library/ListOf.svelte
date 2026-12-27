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
  let { list, whole = false, quiet = false, known, end, as = shownOf, onfilled }: {
    list: List;
    /** All of it in view, instead of a row. */
    whole?: boolean;
    /** Not there until it has something, since most of the time it has not. */
    quiet?: boolean;
    known?: Known;
    /** What chooses how it is sorted. */
    end?: Snippet;
    as?: (item: ShelfItem) => Shown;
    /** Hears whether there is anything in it, once that is known. */
    onfilled?: (filled: boolean) => void;
  } = $props();
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const pages = $derived.by(() => { const which = list; return untrack(() => pagesOf(which, revision)); });
  $effect(() => { const mine = pages; if (!untrack(() => mine.known)) void mine.first(); return () => mine.stop(); });
  let seen = untrack(() => revision);
  $effect(() => { const now = revision; untrack(() => { if (now !== seen && pages.known && pages.short) void pages.first(); seen = now; }); });
  $effect(() => { if (pages.known) { const filled = pages.items.length > 0; untrack(() => onfilled?.(filled)); } });
  $effect(() => known?.show(pages.items.map(({ id }) => id)));
  /** An album is square, and so is what waits for one. */
  const shape = $derived(/^(?:later )?music/.test(list.id) ? 'square' as const : 'poster' as const);
</script>

{#snippet waiting()}<Waiting {shape} caption={shape === 'square'} />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast or the server behind it did not answer."><Button material="clear" icon="retry" label="Try again" busy={pages.busy} onclick={pages.again} /></Empty>{/snippet}

{#if pages.items.length || (!quiet && (pages.failed || !pages.known))}
  <Section title={list.name} list={whole ? 'cards' : false} {end} shown={list.id} instead={pages.items.length ? undefined : pages.failed ? away : waiting} onend={pages.left ? pages.more : undefined}>
    {#each pages.items as item (item.id)}<Title title={as(item)} {known} />{/each}
  </Section>
{/if}
